(function(root){
  'use strict';
  const MIN_COURSE=-1450000260,MAX_COURSE=1450000260;
  function courseX(value){const n=Number(value);return Number.isFinite(n)?Math.max(MIN_COURSE,Math.min(MAX_COURSE,n)):0}
  function steer(value,direction,step=4){const dir=Number(direction)<0?-1:1;const amount=Number.isFinite(step)?Math.max(.5,Math.min(12,step)):4;return courseX(courseX(value)+dir*amount)}
  function courseForIsland(islandX,playerX){const a=Number(islandX),b=Number(playerX);return courseX((Number.isFinite(a)?a:0)-(Number.isFinite(b)?b:0))}
  function islandLocalX(islandX,course){return (Number(islandX)||0)-courseX(course)}
  function mapPosition(progress,playerZ,localX,course){const d=Number(progress),z=Number(playerZ),x=Number(localX);return {x:(Number.isFinite(x)?x:0)+courseX(course),d:(Number.isFinite(d)?d:0)-(Number.isFinite(z)?z:0)}}
  // Floating origin: the scene origin follows the raft while island world coordinates remain fixed.
  function worldOriginForRoute(progress,course){const d=Number(progress);return {x:courseX(course),y:0,z:-(Number.isFinite(d)?Math.max(-MAX_COURSE,Math.min(MAX_COURSE,d)):0)}}
  function islandLocalPosition(islandX,islandDistance,progress,course){const d=Number(islandDistance),p=Number(progress);return {x:islandLocalX(islandX,course),y:0,z:(Number.isFinite(p)?p:0)-(Number.isFinite(d)?d:0)}}
  function anchoredWorldPosition(localX,localZ,origin){return {x:(Number(localX)||0)+(Number(origin?.x)||0),z:(Number(localZ)||0)+(Number(origin?.z)||0)}}
  const api=Object.freeze({MIN_COURSE,MAX_COURSE,courseX,steer,courseForIsland,islandLocalX,mapPosition,worldOriginForRoute,islandLocalPosition,anchoredWorldPosition});
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.RAFT_NAV_CORE=api;
})(typeof window!=='undefined'?window:globalThis);
