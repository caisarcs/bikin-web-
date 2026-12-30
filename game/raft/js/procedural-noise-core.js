/* F11.45 Advanced Procedural Noise System — deterministic CPU sampling for Three.js world data. */
(function(root){
  'use strict';
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const fade=t=>t*t*(3-2*t);
  function hash2(x,y,seed){
    let h=(Math.imul(x|0,0x1f1f1f1f)^Math.imul(y|0,0x5f356495)^(seed>>>0))>>>0;
    h=Math.imul(h^(h>>>16),0x7feb352d); h=Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967295;
  }
  function valueNoise(x,y,seed=1){
    const ix=Math.floor(x),iy=Math.floor(y),fx=fade(x-ix),fy=fade(y-iy);
    const a=hash2(ix,iy,seed),b=hash2(ix+1,iy,seed),c=hash2(ix,iy+1,seed),d=hash2(ix+1,iy+1,seed);
    return (a+(b-a)*fx)+((c+(d-c)*fx)-(a+(b-a)*fx))*fy;
  }
  function gradientNoise(x,y,seed=1){
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fade(fx),v=fade(fy);
    function grad(gx,gy,dx,dy){const a=hash2(gx,gy,seed)*Math.PI*2;return Math.cos(a)*dx+Math.sin(a)*dy;}
    const n00=grad(ix,iy,fx,fy),n10=grad(ix+1,iy,fx-1,fy),n01=grad(ix,iy+1,fx,fy-1),n11=grad(ix+1,iy+1,fx-1,fy-1);
    return clamp(.5+.5*((n00+(n10-n00)*u)+((n01+(n11-n01)*u)-(n00+(n10-n00)*u))*v),0,1);
  }
  function fbm(x,y,seed=1,octaves=5,lacunarity=2,gain=.5){
    let sum=0,amp=.5,norm=0;
    for(let i=0;i<Math.max(1,Math.min(8,octaves|0));i++){sum+=gradientNoise(x,y,(seed+i*1013)>>>0)*amp;norm+=amp;x*=lacunarity;y*=lacunarity;amp*=gain;}
    return norm?sum/norm:.5;
  }
  function ridged(x,y,seed=1,octaves=4){let sum=0,amp=.5,norm=0;for(let i=0;i<Math.max(1,Math.min(8,octaves|0));i++){const n=1-Math.abs(fbm(x,y,(seed+i*719)>>>0,2)-.5)*2;sum+=n*n*amp;norm+=amp;x*=2.03;y*=2.03;amp*=.52;}return norm?sum/norm:0;}
  function worley(x,y,seed=1){
    const ix=Math.floor(x),iy=Math.floor(y);let nearest=Infinity;
    for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const gx=ix+ox,gy=iy+oy,px=gx+hash2(gx,gy,seed),py=gy+hash2(gx+31,gy-17,seed^0x9e3779b9);const dx=x-px,dy=y-py;nearest=Math.min(nearest,dx*dx+dy*dy);}
    return clamp(Math.sqrt(nearest)/.70710678);
  }
  function domainWarp(x,y,seed=1,amount=.22){const wx=fbm(x+17.1,y-9.2,seed^0x68bc21eb,3)-.5,wy=fbm(x-4.7,y+23.8,seed^0x02e5be93,3)-.5;return Object.freeze({x:x+wx*amount,y:y+wy*amount});}
  const BIOMES=Object.freeze({
    tropical:{frequency:.032,warp:.34,relief:.85,roughness:.48,cell:.22},
    rocky:{frequency:.047,warp:.18,relief:1.55,roughness:.72,cell:.14},
    mangrove:{frequency:.025,warp:.42,relief:.48,roughness:.32,cell:.3},
    coral:{frequency:.038,warp:.28,relief:.35,roughness:.38,cell:.36},
    lush:{frequency:.029,warp:.38,relief:1.05,roughness:.58,cell:.2},
    cold:{frequency:.052,warp:.16,relief:1.7,roughness:.76,cell:.12},
    wreck:{frequency:.035,warp:.24,relief:.72,roughness:.5,cell:.24},
    urban:{frequency:.02,warp:.08,relief:.16,roughness:.18,cell:.1},
    oasis:{frequency:.027,warp:.3,relief:.58,roughness:.4,cell:.32}
  });
  function sample(x,z,seed=1,biome='tropical'){
    const p=BIOMES[biome]||BIOMES.tropical,f=p.frequency,w=domainWarp(x*f,z*f,seed,p.warp);
    const broad=fbm(w.x,w.y,seed,5),detail=fbm(w.x*2.7,w.y*2.7,seed^0x51ed270b,3),ridge=ridged(w.x*.72,w.y*.72,seed^0x7f4a7c15,4),cell=worley(w.x*.82,w.y*.82,seed^0x165667b1);
    return Object.freeze({height:(broad-.5)*p.relief*.72+(ridge-.5)*p.relief*.32+(detail-.5)*p.roughness*.12, broad,detail,ridge,cell,moisture:fbm(w.x*.55+11,w.y*.55-7,seed^0x27d4eb2d,4),density:clamp(.55+(broad-.5)*.45+(1-cell)*p.cell),slope:clamp(Math.abs(ridge-broad)*p.relief)});
  }
  const api=Object.freeze({hash2,valueNoise,gradientNoise,fbm,ridged,worley,domainWarp,sample,BIOMES,version:'1.0.0'});
  root.RAFT_PROCEDURAL_NOISE=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
