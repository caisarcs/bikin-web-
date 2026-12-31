/* F10.2 world/survival layer. Loaded after raft.js; intentionally extends rather than replaces legacy saves. */
(()=>{
'use strict';
const Core=window.RAFT_DEATH_CORE,Hazard=window.RAFT_HAZARD_CORE;
if(!Core)throw new Error('RAFT_DEATH_CORE belum dimuat');
if(!Hazard)throw new Error('RAFT_HAZARD_CORE belum dimuat');
const KEY='rakit_survival_death_drops_v1',visuals=new Map();
let localDrops=[],deathHandled=false,deathToastTimer=0,nearId=null,lastPoisonAt=0,persistedSignature='';
const panel=document.createElement('button');
panel.id='raftDeathChestAction';panel.type='button';panel.textContent='📦 Ambil isi peti kematian';
panel.style.cssText='position:fixed;left:50%;bottom:calc(142px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100005;display:none;padding:12px 16px;border:1px solid #d6b36a;border-radius:12px;background:#243b32;color:#fff;font:700 14px system-ui;box-shadow:0 6px 24px #0008;max-width:90vw';
document.body.appendChild(panel);
function persistenceSignature(drops){return JSON.stringify(Core.expireDrops(drops).map(drop=>{if(!drop.attachment)return drop;const stable={...drop};delete stable.x;delete stable.y;delete stable.z;return stable}))}
function persist(){try{const clean=Core.expireDrops(localDrops),signature=persistenceSignature(clean);if(signature===persistedSignature)return;localStorage.setItem(KEY,JSON.stringify(clean));persistedSignature=signature}catch(e){console.warn('[F10.2] Gagal menyimpan peti lokal:',e)}}
function readLocal(){try{const d=JSON.parse(localStorage.getItem(KEY)||'[]');localDrops=Core.expireDrops(d);persistedSignature=persistenceSignature(localDrops)}catch(_){localDrops=[];persistedSignature='[]'}}
function currentIsland(){
  if(window.RAFT_EXPLORATION&&typeof window.RAFT_EXPLORATION.getIsland==='function'){
    const i=window.RAFT_EXPLORATION.getIsland();if(Number.isInteger(i)&&i>=0)return i;
  }
  const islands=window.ISX||[],story=window.STX||[],distance=window.SGX?.D||0;
  for(let i=0;i<islands.length;i++){const entry=story[i];if(!entry)continue;const z=distance-entry[1],x=entry[2]-(window.SGX?.X||0);if(Math.hypot(P.p.x-x,P.p.z-z)<islands[i].R*1.05)return i}
  return -1;
}
function dropPosition(drop){
  if(drop.attachment?.type==='vessel'&&window.RAFT_VESSEL_FRAME?.toWorld){const q=window.RAFT_VESSEL_FRAME.toWorld(drop.attachment);return {parent:S,x:q.x,y:Math.max(1.1,q.y||1.1),z:q.z,wx:q.x,wz:q.z}}
  if(drop.island>=0){const q=window.ISX?.[drop.island];if(!q?.g)return null;return {parent:q.g,x:drop.x,y:Math.max(1.68,drop.y||1.68),z:drop.z,wx:q.g.position.x+drop.x,wz:q.g.position.z+drop.z}}
  return {parent:S,x:drop.x,y:Math.max(1.1,drop.y||1.1),z:drop.z,wx:drop.x,wz:drop.z};
}
function destroyVisual(id){const g=visuals.get(id);if(!g)return;g.parent?.remove(g);g.traverse(o=>{o.geometry?.dispose?.();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose?.());else o.material?.dispose?.()});visuals.delete(id)}
function drawDrop(drop){
  if(!Core.validDrop(drop))return;const pos=dropPosition(drop);if(!pos)return;
  const existing=visuals.get(drop.id);if(existing){if(existing.parent!==pos.parent)pos.parent.add(existing);existing.position.set(pos.x,pos.y,pos.z);return;}
  const g=new T.Group(),wood=new T.MeshStandardMaterial({color:0x80522e,roughness:.9}),dark=new T.MeshStandardMaterial({color:0x3b281c,roughness:.9}),metal=new T.MeshStandardMaterial({color:0xb5a36c,metalness:.55,roughness:.45});
  const add=(geo,mat,x,y,z)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m)};
  add(new T.BoxGeometry(.88,.5,.7),wood,0,.28,0);add(new T.BoxGeometry(.94,.12,.76),dark,0,.58,0);add(new T.BoxGeometry(.08,.32,.08),metal,-.32,.28,.37);add(new T.BoxGeometry(.08,.32,.08),metal,.32,.28,.37);add(new T.BoxGeometry(.12,.12,.04),metal,0,.48,.39);
  g.position.set(pos.x,pos.y,pos.z);g.userData.deathDropId=drop.id;pos.parent.add(g);visuals.set(drop.id,g);
}
function allDrops(){return [...localDrops]}
function addLocal(drop){if(!Core.validDrop(drop))return false;localDrops=Core.expireDrops([...localDrops.filter(d=>d.id!==drop.id),drop]);drawDrop(drop);persist();return true}
function syncServerDrops(drops){
  localDrops=Core.expireDrops(Array.isArray(drops)?drops:[]);
  const keep=new Set(localDrops.map(drop=>drop.id));for(const id of [...visuals.keys()])if(!keep.has(id))destroyVisual(id);
  localDrops.forEach(drawDrop);persist();
}
function removeDrop(id){localDrops=localDrops.filter(d=>d.id!==id);destroyVisual(id);persist();if(nearId===id)nearId=null}
function nearDrop(){
  const island=currentIsland();let best=null,dist=3.35;
  for(const d of localDrops){if(!Core.validDrop(d))continue;if((d.island??-1)!==(island>=0?island:-1))continue;const p=dropPosition(d);if(!p)continue;const dd=Math.hypot(P.p.x-p.wx,P.p.z-p.wz);if(dd<dist){dist=dd;best=d}}
  return best;
}
function claim(id){
  const drop=localDrops.find(d=>d.id===id);if(!drop)return false;
  if(window.MP&&window.RAFT_EXPLORATION?.claimDrop){const sent=window.RAFT_EXPLORATION.claimDrop(id);if(!sent){toast('Server belum tersambung. Peti belum diambil.');return false}panel.disabled=true;panel.textContent='⏳ Memeriksa peti…';return true}
  const result=Core.takeDrop(localDrops,id,Date.now());if(!result.items)return false;
  for(const [key,count] of Object.entries(result.items))if(Object.prototype.hasOwnProperty.call(inv,key))inv[key]=Math.min(1000000,(inv[key]||0)+count);
  localDrops=result.drops;destroyVisual(id);persist();panel.disabled=false;panel.style.display='none';nearId=null;saveGame(true);ui();toast('🎒 Item dari peti berhasil dikembalikan.');return true;
}
panel.addEventListener('click',()=>{if(nearId)claim(nearId)});
addEventListener('keydown',e=>{if(e.code!=='KeyE'||e.repeat)return;const d=nearDrop();if(!d||!started||paused||menu)return;e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();claim(d.id)},true);
function playerDeath(){
  if(deathHandled||!started)return;deathHandled=true;
  const island=currentIsland(),contents={};for(const [key,count] of Object.entries(inv))if(Number.isSafeInteger(count)&&count>0)contents[key]=count;
  const sentToServer=!!(window.MP&&window.RAFT_EXPLORATION?.requestDeath&&window.RAFT_EXPLORATION.requestDeath(P.p.y));
  if(!sentToServer&&Object.keys(contents).length){
    const id='local_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,9);
    const pos=island>=0?{x:P.p.x-window.ISX[island].g.position.x,z:P.p.z-window.ISX[island].g.position.z}:{x:P.p.x,z:P.p.z};
    const frame=window.RAFT_VESSEL_FRAME,local= island<0&&frame?.isOnDeck?.(P.p)?frame.toLocal(P.p):null;
    const attachment=local?{type:'vessel',version:1,x:local.x,y:local.y,z:local.z}:undefined;
    const drop=Core.createDrop({id,owner:'Penyintas',items:contents,x:pos.x,y:P.p.y,z:pos.z,island,attachment,now:Date.now()});if(drop)addLocal(drop);
  }
  Object.keys(inv).forEach(k=>inv[k]=0);
  st.hp=0;saveGame(true);ui();
  // Respawn di rakit: perlengkapan terpasang tetap ada; barang bawaan menunggu di peti.
  P.p.set(0,3.2,0);P.v.set(0,0,0);P.vy=0;P.sy=3.2;P.gr=0;
  st.hp=70;st.f=60;st.w=60;st.s=100;st.venom=0;
  if(window.SGX&&Number.isFinite(window.SGX.D))window.CN=null;
  saveGame(true);ui();
  toast('⚓ Kamu tumbang. Item dibawa ke peti kematian selama 15 menit.');
  clearTimeout(deathToastTimer);deathToastTimer=setTimeout(()=>{deathHandled=false},1800);
}
function handleCreated(message){
  panel.disabled=false;panel.textContent='📦 Ambil isi peti kematian';
  if(message?.ok&&message.drop){localDrops=Core.expireDrops([...localDrops,message.drop]);drawDrop(message.drop);persist()}
  if(message?.inventory){Object.keys(inv).forEach(k=>inv[k]=0);for(const [k,v] of Object.entries(message.inventory))if(Object.prototype.hasOwnProperty.call(inv,k))inv[k]=v;saveGame(true);ui()}
  if(message?.m)toast(message.m);
}
function handleClaim(message){
  panel.disabled=false;panel.textContent='📦 Ambil isi peti kematian';
  if(message?.ok){if(message.inventory){Object.keys(inv).forEach(k=>inv[k]=0);for(const [k,v] of Object.entries(message.inventory))if(Object.prototype.hasOwnProperty.call(inv,k))inv[k]=v}removeDrop(message.id);saveGame(true);ui();toast(message.m||'Isi peti berhasil diambil.');}
  else toast(message?.m||'Peti tidak dapat diambil.');
}
function checkPoisonPlant(now){
  if(!started||paused||now<lastPoisonAt)return;
  const islandIndex=currentIsland(),island=window.ISX?.[islandIndex];
  if(!island?.g||!Array.isArray(window.RAFT_FLORA?.plants))return;
  const player={x:P.p.x-island.g.position.x,z:P.p.z-island.g.position.z};
  for(const plant of window.RAFT_FLORA.plants){
    if(plant.island!==islandIndex||plant.type!=='poison'||!plant.g?.visible)continue;
    if(Hazard.touchesPoisonPlant(player,{x:plant.g.position.x,z:plant.g.position.z,type:plant.type},1.2)){
      st.venom=Math.max(st.venom||0,4.5);lastPoisonAt=now+9000;
      toast('☠ Tanaman beracun! Menjauh dan gunakan Perban Herbal.');return;
    }
  }
}
function tick(){
  const now=Date.now();checkPoisonPlant(now);
  const valid=Core.expireDrops(localDrops,now),validIds=new Set(valid.map(d=>d.id));
  for(const id of [...visuals.keys()])if(!validIds.has(id))destroyVisual(id);
  if(valid.length!==localDrops.length){localDrops=valid;persist()}
  for(const d of localDrops){if(!visuals.has(d.id))drawDrop(d);else if(d.attachment?.type==='vessel'){const pos=dropPosition(d),g=visuals.get(d.id);if(pos&&g)g.position.set(pos.x,pos.y,pos.z)}}
  const d=started&&!menu&&!paused?nearDrop():null;
  if(d){nearId=d.id;const left=Math.max(0,Math.ceil((d.expiresAt-now)/60000));panel.textContent=`📦 Ambil isi peti (${Object.keys(d.items).length} jenis · ${left} menit)`;panel.style.display='block'}
  else{nearId=null;panel.style.display='none';panel.disabled=false;panel.textContent='📦 Ambil isi peti kematian'}
}
readLocal();localDrops.forEach(drawDrop);
const oldStep=step;step=function(dt){oldStep(dt);try{if(started&&!paused&&st.hp<=0)playerDeath();tick()}catch(e){if(!step.f102err){step.f102err=1;console.error('[F10.2] death/world layer:',e)}}};
window.RAFT_DEATH_UI=Object.freeze({syncServerDrops,addServerDrop:addLocal,removeDrop,handleCreated,handleClaim,getDrops:allDrops,expire:()=>{localDrops=Core.expireDrops(localDrops);persist()}});
})();
