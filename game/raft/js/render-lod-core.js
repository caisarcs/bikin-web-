/* Camera-aware visual LOD helpers for Three.js r128. Gameplay state remains untouched. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else{root.RAFT=root.RAFT||{};root.RAFT.renderLodCore=api;}
})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function distanceTier(distance,maxDistance){
    const d=Number.isFinite(distance)?Math.max(0,distance):Infinity;
    const max=Number.isFinite(maxDistance)&&maxDistance>0?maxDistance:360;
    if(d<=max*.22)return 'near';
    if(d<=max*.55)return 'mid';
    if(d<=max*.82)return 'far';
    return 'distant';
  }
  function animationInterval(distance,maxDistance,baseMs){
    const base=Number.isFinite(baseMs)?clamp(baseMs,8,250):16;
    const tier=distanceTier(distance,maxDistance);
    return Math.round(base*({near:1,mid:1.5,far:2.8,distant:5.5}[tier]));
  }
  function create(options){
    const cfg=options||{},T=cfg.THREE,camera=cfg.camera;
    if(!T||!camera)throw new TypeError('THREE dan camera wajib disediakan');
    const frustum=new T.Frustum(),projection=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),1),center=new T.Vector3(),worldScale=new T.Vector3();
    let lastUpdate=-Infinity,ready=false,checks=0,visible=0,culled=0,matrixPasses=0;
    const refreshMs=Number.isFinite(cfg.refreshMs)?clamp(cfg.refreshMs,16,250):80;
    function update(now){
      const t=Number.isFinite(now)?now:0;
      if(ready&&t-lastUpdate<refreshMs)return false;
      if(typeof camera.updateWorldMatrix==='function')camera.updateWorldMatrix(true,false);
      else camera.updateMatrixWorld(true);
      matrixPasses++;
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
      lastUpdate=t;ready=true;return true;
    }
    function pointVisible(x,y,z,radius,now){
      update(now);checks++;
      sphere.center.set(Number(x)||0,Number(y)||0,Number(z)||0);
      sphere.radius=Number.isFinite(radius)?Math.max(0,radius):1;
      const result=frustum.intersectsSphere(sphere);
      if(result)visible++;else culled++;
      return result;
    }
    function objectVisible(object,radius,now){
      if(!object||object.visible===false)return false;
      update(now);
      // Three.js r128 getWorldPosition() updates this object's ancestor chain.
      // Avoid a full-scene matrix traversal here; the renderer owns the normal per-frame scene update.
      if(typeof object.getWorldPosition==='function')object.getWorldPosition(center);
      else if(object.position)center.copy(object.position);else return false;
      let r=Number.isFinite(radius)?radius:1.5;
      const geometry=object.geometry;
      if(geometry){
        if(!geometry.boundingSphere&&typeof geometry.computeBoundingSphere==='function')geometry.computeBoundingSphere();
        if(geometry.boundingSphere){
          r=geometry.boundingSphere.radius;
          const scale=object.getWorldScale?object.getWorldScale(worldScale):object.scale;
          if(scale)r*=Math.max(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z));
        }
      }
      return pointVisible(center.x,center.y,center.z,r,now);
    }
    function state(){return{checks,visible,culled,refreshMs,ready,matrixPasses,cameraMatrixRefresh:true};}
    return Object.freeze({update,pointVisible,objectVisible,distanceTier,animationInterval,state});
  }
  return Object.freeze({create,distanceTier,animationInterval});
});
