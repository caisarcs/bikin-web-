/* F11.98: lightweight, cosmetic ambient event director. No gameplay/save state. */
(function(root){
 'use strict';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function hash(n){let x=(Number(n)||1)>>>0;x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;return (x>>>0)/4294967295}
 function create(THREE,scene,options={}){
  if(!THREE||!scene||!THREE.BufferGeometry||!THREE.Points)return null;
  const coarse=!!options.coarse,count=coarse?18:42,positions=new Float32Array(count*3),colors=new Float32Array(count*3),sizes=new Float32Array(count),velocities=[];
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const material=new THREE.PointsMaterial({size:coarse?.12:.17,vertexColors:true,transparent:true,opacity:.68,depthWrite:false,sizeAttenuation:true});
  const points=new THREE.Points(geometry,material);points.name='raft-ambient-event-particles';points.frustumCulled=false;points.renderOrder=4;scene.add(points);
  let elapsed=0,nextEvent=8,mode='idle',eventTime=0,seed=options.seed||1198,enabled=true;
  function reset(i,cam){const h=hash(seed+i*7919+Math.floor(elapsed*7));const a=h*Math.PI*2,r=3+hash(seed+i*3571)*13;positions[i*3]=cam.x+Math.cos(a)*r;positions[i*3+1]=cam.y-1+hash(seed+i*97)*8;positions[i*3+2]=cam.z+Math.sin(a)*r;velocities[i]={x:(hash(seed+i*11)-.5)*.22,y:.08+hash(seed+i*31)*.18,z:(hash(seed+i*43)-.5)*.22,life:2+hash(seed+i*53)*7};}
  const palettes={leaf:[.42,.58,.28],dust:[.72,.68,.53],firefly:[.72,.95,.42],spray:[.58,.78,.88]};
  function setMode(next){mode=next;const c=palettes[next]||palettes.dust;for(let i=0;i<count;i++){const k=i*3,variation=.82+hash(seed+i*19)*.3;colors[k]=c[0]*variation;colors[k+1]=c[1]*variation;colors[k+2]=c[2]*variation;sizes[i]=next==='firefly'?.7:1}geometry.attributes.color.needsUpdate=true;}
  setMode('dust');
  function update(camera,dt,state={}){
   if(!enabled||!camera||!Number.isFinite(dt))return null;const delta=clamp(dt,0,.05);elapsed+=delta;eventTime+=delta;
   if(elapsed>=nextEvent){const night=!!state.night,weather=String(state.weather||'clear');mode=night?'firefly':weather==='rain'?'spray':(hash(seed+Math.floor(elapsed))>.5?'leaf':'dust');setMode(mode);eventTime=0;nextEvent=elapsed+12+hash(seed+Math.floor(elapsed*3))*18;}
   if(eventTime>7&&mode!=='idle'){setMode('dust');mode='idle'}
   for(let i=0;i<count;i++){let v=velocities[i];if(!v||v.life<=0)reset(i,camera.position),v=velocities[i];const k=i*3;positions[k]+=v.x*delta;positions[k+1]+=v.y*delta;positions[k+2]+=v.z*delta;v.life-=delta;if(positions[k+1]>camera.position.y+8||Math.hypot(positions[k]-camera.position.x,positions[k+2]-camera.position.z)>19)reset(i,camera.position);}
   geometry.attributes.position.needsUpdate=true;points.position.set(0,0,0);points.visible=!!state.enabled;material.opacity=mode==='firefly'?.82:.48;return Object.freeze({mode,active:points.visible,count,elapsed});
  }
  function dispose(){scene.remove(points);geometry.dispose();material.dispose();enabled=false}
  return Object.freeze({update,dispose,state:()=>Object.freeze({mode,elapsed,count})});
 }
 root.RAFT_ENVIRONMENTAL_EVENTS=Object.freeze({create,hash});
 if(typeof module==='object'&&module.exports)module.exports=root.RAFT_ENVIRONMENTAL_EVENTS;
})(typeof window!=='undefined'?window:globalThis);
