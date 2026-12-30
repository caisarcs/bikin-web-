import json, math, struct
from pathlib import Path
ROOT=Path(__file__).resolve().parent
ASSETS=ROOT/'game/raft/assets/islands'
OUT=ROOT/'game/raft/js/island-model-heightmaps.js'
N=257
SEA=.095
# Base models are CC0 GLB files from Mint. Per-biome deformation makes five authored shapes
# while retaining their embedded textures and the original resource/AI systems.
CONFIGS=[
 ('radio-rocky','crescent-shaped-island.glb'),
 ('vasagatan-wreck','crescent-shaped-island.glb'),
 ('balboa-lush','tropical-island-with-palm-trees.glb'),
 ('caravan-mangrove','tropical-island-with-palm-trees.glb'),
 ('tangaroa-urban','crescent-shaped-island.glb'),
]
def deform(kind,x,y,z):
    r=math.hypot(x,z); a=math.atan2(z,x); h=max(0.0,y-SEA)
    if kind=='radio-rocky':
        f=1.0+0.062*math.sin(5*a+0.24)+0.024*math.sin(9*a-0.7)
        x*=f; z*=f; y=SEA+h*(1.16+0.08*math.cos(4*a))
    elif kind=='vasagatan-wreck':
        f=1.0+0.025*math.sin(4*a+0.8)+0.012*math.sin(7*a)
        x*=1.075*f; z*=0.94*f; y=SEA+h*0.83
    elif kind=='balboa-lush':
        f=1.0+0.018*math.sin(6*a+0.3)+0.009*math.sin(11*a)
        x*=f; z*=f; y=SEA+h*1.06
    elif kind=='caravan-mangrove':
        f=1.0+0.035*math.sin(5*a-0.4)+0.012*math.sin(8*a+0.7)
        x*=1.055*f; z*=0.955*f; y=SEA+h*0.72
    elif kind=='tangaroa-urban':
        f=1.0+0.022*math.sin(4*a-0.5)+0.015*math.sin(8*a+0.3)
        x*=0.99*f; z*=1.035*f; y=SEA+h*0.76
    return (x,y,z)
def load_glb(path):
    b=path.read_bytes(); magic,ver,total=struct.unpack_from('<III',b,0)
    if magic!=0x46546c67 or ver!=2 or total!=len(b): raise ValueError(f'Invalid GLB {path}')
    off=12; doc=None; blob=None
    while off<len(b):
        n,t=struct.unpack_from('<II',b,off); off+=8; chunk=b[off:off+n]; off+=n
        if t==0x4e4f534a: doc=json.loads(chunk.decode('utf-8').rstrip(' \x00'))
        elif t==0x004e4942: blob=chunk
    return doc,blob
def read_accessor(doc,blob,index):
    a=doc['accessors'][index]; v=doc['bufferViews'][a['bufferView']]
    comp={5120:('b',1),5121:('B',1),5122:('h',2),5123:('H',2),5125:('I',4),5126:('f',4)}[a['componentType']]
    typ={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    stride=v.get('byteStride',comp[1]*typ); start=v.get('byteOffset',0)+a.get('byteOffset',0)
    fmt='<'+comp[0]*typ; result=[]
    for i in range(a['count']): result.append(struct.unpack_from(fmt,blob,start+i*stride))
    return result


def mat_mul(a,b):
    out=[0.0]*16
    for c in range(4):
        for r in range(4):
            out[c*4+r]=sum(a[k*4+r]*b[c*4+k] for k in range(4))
    return out
def node_matrix(node):
    if 'matrix' in node:
        return [float(v) for v in node['matrix']]
    t=node.get('translation',[0,0,0]); q=node.get('rotation',[0,0,0,1]); s=node.get('scale',[1,1,1])
    x,y,z,w=q
    r=[
      1-2*(y*y+z*z), 2*(x*y+w*z), 2*(x*z-w*y), 0,
      2*(x*y-w*z), 1-2*(x*x+z*z), 2*(y*z+w*x), 0,
      2*(x*z+w*y), 2*(y*z-w*x), 1-2*(x*x+y*y), 0,
      float(t[0]),float(t[1]),float(t[2]),1
    ]
    # T * R * S: scale the rotation basis columns.
    for c in range(3):
        for row in range(3):
            r[c*4+row] *= float(s[c])
    return r
def transform_point(p,m):
    x,y,z=p
    w=m[3]*x+m[7]*y+m[11]*z+m[15]
    if abs(w)<1e-12: w=1.0
    return ((m[0]*x+m[4]*y+m[8]*z+m[12])/w,
            (m[1]*x+m[5]*y+m[9]*z+m[13])/w,
            (m[2]*x+m[6]*y+m[10]*z+m[14])/w)
def find_terrain_nodes(doc):
    scenes=doc.get('scenes') or []
    scene_index=doc.get('scene',0)
    nodes=doc.get('nodes',[])
    if scenes and 0 <= scene_index < len(scenes):
        roots=scenes[scene_index].get('nodes',[])
    else:
        parented={child for node in nodes for child in node.get('children',[])}
        roots=[index for index in range(len(nodes)) if index not in parented]
    found=[]
    def visit(index,parent,stack):
        if index in stack: raise ValueError(f'GLB node cycle at {index}')
        node=nodes[index]; world=mat_mul(parent,node_matrix(node))
        if isinstance(node.get('mesh'),int):
            mesh=doc['meshes'][node['mesh']]
            if str(mesh.get('name',node.get('name',''))).lower()=='terrain':
                found.append((node,mesh,world,index))
        for child in node.get('children',[]): visit(child,world,stack|{index})
    identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
    for root in roots: visit(root,identity,set())
    if not found:
        for mi,mesh in enumerate(doc.get('meshes',[])):
            if mesh.get('name')=='Terrain':
                found.append(({'mesh':mi},mesh,identity,-1))
    return found

def rasterize(points,indices,maxr):
    grid=[None]*(N*N); step=2*maxr/(N-1)
    for q in range(0,len(indices),3):
        A,B,C=(points[indices[q+k]] for k in range(3))
        x1,z1=A[0],A[2]; x2,z2=B[0],B[2]; x3,z3=C[0],C[2]
        den=(z2-z3)*(x1-x3)+(x3-x2)*(z1-z3)
        if abs(den)<1e-12: continue
        ix0=max(0,int(math.floor((min(x1,x2,x3)+maxr)/step))); ix1=min(N-1,int(math.ceil((max(x1,x2,x3)+maxr)/step)))
        iz0=max(0,int(math.floor((min(z1,z2,z3)+maxr)/step))); iz1=min(N-1,int(math.ceil((max(z1,z2,z3)+maxr)/step)))
        for iz in range(iz0,iz1+1):
            z=-maxr+iz*step
            for ix in range(ix0,ix1+1):
                x=-maxr+ix*step
                u=((z2-z3)*(x-x3)+(x3-x2)*(z-z3))/den
                v=((z3-z1)*(x-x3)+(x1-x3)*(z-z3))/den
                w=1-u-v
                if u>=-1e-7 and v>=-1e-7 and w>=-1e-7:
                    y=u*A[1]+v*B[1]+w*C[1]; idx=iz*N+ix
                    if grid[idx] is None or y>grid[idx]: grid[idx]=y
    # Fill only tiny rasterization cracks from a local 7x7 neighborhood.
    # The previous all-cells nearest scan became quadratic at higher map resolution.
    # Local filling keeps 257x257 maps practical while preserving open-water gaps.
    for idx,value in enumerate(grid):
        if value is not None: continue
        z=idx//N; x=idx%N; nx=-maxr+x*step; nz=-maxr+z*step
        if math.hypot(nx,nz)>maxr*1.02: continue
        best=None; bd=1e9
        for dz in range(-3,4):
            for dx in range(-3,4):
                jx=x+dx; jy=z+dz
                if jx<0 or jy<0 or jx>=N or jy>=N: continue
                candidate=grid[jy*N+jx]
                if candidate is None: continue
                d=dx*dx+dz*dz
                if d<bd: bd=d; best=candidate
        if best is not None and bd<=9: grid[idx]=best
    return grid
maps=[]
for kind,filename in CONFIGS:
    doc,blob=load_glb(ASSETS/filename)
    terrains=find_terrain_nodes(doc)
    if not terrains: raise ValueError(f'No Terrain node found in {filename}')
    all_points=[]; all_indices=[]; base_values=[]
    for node,mesh,node_world,node_index in terrains:
        # Runtime loader deforms each source POSITION first, then applies the same accumulated
        # glTF node matrix. Rasterize this final local-to-island space, not raw accessor space.
        datum_origin=transform_point(deform(kind,0,SEA,0),node_world)
        datum_x=transform_point(deform(kind,1,SEA,0),node_world)
        datum_z=transform_point(deform(kind,0,SEA,1),node_world)
        # Gameplay/ocean uses one horizontal water plane. Reject tilted GLB terrain roots
        # instead of creating a heightmap whose shoreline cannot match the flat ocean.
        if abs(datum_x[1]-datum_origin[1])>1e-4 or abs(datum_z[1]-datum_origin[1])>1e-4:
            raise ValueError(f'Terrain node {node_index} in {filename} tilts the sea-level plane; apply tilt to mesh vertices before export or keep the terrain node upright')
        base_values.append(datum_origin[1])
        for prim in mesh.get('primitives',[]):
            if prim.get('mode',4)!=4: continue
            attrs=prim.get('attributes',{})
            if 'POSITION' not in attrs: continue
            source=read_accessor(doc,blob,attrs['POSITION'])
            pts=[transform_point(deform(kind,*p),node_world) for p in source]
            offset=len(all_points)
            all_points.extend(pts)
            if 'indices' in prim:
                raw=read_accessor(doc,blob,prim['indices'])
                all_indices.extend(offset+int(i[0]) for i in raw)
            else:
                all_indices.extend(range(offset,offset+len(pts)))
    if not all_points or len(all_indices)<3: raise ValueError(f'Empty terrain mesh in {filename}')
    # All terrain parts must share a horizontal datum: tilted terrain nodes cannot share a flat sea plane.
    if max(base_values)-min(base_values)>1e-4:
        raise ValueError(f'Terrain node transforms in {filename} use incompatible sea-level heights: {base_values}')
    maxr=max(max(math.hypot(p[0],p[2]) for p in all_points),
             max(abs(p[0]) for p in all_points),max(abs(p[2]) for p in all_points))
    grid=rasterize(all_points,all_indices,maxr)
    missing=sum(v is None for v in grid)
    sea_level=sum(base_values)/len(base_values)
    maps.append({'id':kind,'source':filename,'grid':N,'maxRadius':round(maxr,8),
                 'seaLevel':round(sea_level,8),'sourceSeaLevel':SEA,
                 'transformSpace':'deformed-glTF-world','height':[None if v is None else round(float(v),7) for v in grid]})
    valid=[v for v in grid if v is not None]
    print(kind,filename,'maxRadius',round(maxr,5),'seaLevel',round(sea_level,6),
          'height range',round(min(valid),4),round(max(valid),4),'missing',missing,'terrainNodes',len(terrains))
js='''/* CC0-derived Mint island model height maps. Generated offline from the matching GLB Terrain meshes. */\n(function(root){'use strict';\n const data='''+json.dumps(maps,separators=(',',':'))+''';\n root.RAFT_ISLAND_MODEL_HEIGHTMAPS=data;\n if(typeof module==='object'&&module.exports)module.exports=data;\n})(typeof window!=='undefined'?window:globalThis);\n'''
OUT.write_text(js,encoding='utf-8')
print('wrote',OUT,'bytes',OUT.stat().st_size)
