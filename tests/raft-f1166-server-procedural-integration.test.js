'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const IslandWorld = require('../game/raft/js/island-world-core.js');
IslandWorld.useSceneryTerrain(require('../game/raft/js/island-terrain-core.js'));
const ProceduralCaches = require('../game/raft/js/procedural-cache-core.js');
const FaunaPopulation = require('../game/raft/js/fauna-population-core.js');
const MPSEC = require('../game/raft/js/multiplayer-security-core.js');

let stage='setup', debugStdout='', debugStderr='';
function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer(); server.once('error', reject);
    server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); });
  });
}
function post(port, requestPath, body) {
  return new Promise((resolve, reject) => {
    const request = http.request({ host:'127.0.0.1', port, path:requestPath, method:'POST', headers:{'Content-Type':'application/json'} }, response => {
      const chunks=[]; response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({ status:response.statusCode, headers:response.headers, body:Buffer.concat(chunks).toString('utf8') }));
    }); request.on('error', reject); request.end(JSON.stringify(body));
  });
}
class Reader {
  constructor(socket) { this.socket=socket; this.buffer=Buffer.alloc(0); this.waiters=[]; this.error=null;
    socket.on('data', data => { this.buffer=Buffer.concat([this.buffer,data]); this.wake(); });
    socket.on('error', error => { this.error=error; this.wake(true); }); socket.on('close',()=>{this.error ||= new Error('socket closed');this.wake(true)});
  }
  wake(force=false) { for(let i=this.waiters.length-1;i>=0;i--){const w=this.waiters[i];if(this.buffer.length>=w.length||force){this.waiters.splice(i,1);clearTimeout(w.timer);if(this.buffer.length>=w.length)w.resolve();else w.reject(this.error||new Error('socket closed'));}} }
  async need(length,timeout=4500){if(this.buffer.length>=length)return;if(this.error)throw this.error;await new Promise((resolve,reject)=>{const w={length,resolve,reject,timer:setTimeout(()=>{this.waiters=this.waiters.filter(x=>x!==w);reject(new Error('frame timeout'))},timeout)};this.waiters.push(w)})}
  async read(length){await this.need(length);const out=this.buffer.subarray(0,length);this.buffer=this.buffer.subarray(length);return out;}
  async readUntil(marker=Buffer.from('\r\n\r\n')){for(;;){const at=this.buffer.indexOf(marker);if(at>=0){const out=this.buffer.subarray(0,at+marker.length);this.buffer=this.buffer.subarray(at+marker.length);return out.toString()}await this.need(this.buffer.length+1)}}
  async nextFrame(timeout=4500){await this.need(2,timeout);const head=await this.read(2);assert.equal(head[1]&0x80,0);let length=head[1]&127;if(length===126)length=(await this.read(2)).readUInt16BE(0);else if(length===127){const value=(await this.read(8)).readBigUInt64BE(0);assert.ok(value<2n**31n);length=Number(value)}const payload=await this.read(length);if((head[0]&15)===1)return JSON.parse(payload.toString('utf8'));return { op:head[0]&15 } }
  send(value){const data=Buffer.from(JSON.stringify(value)),mask=Buffer.from([0x12,0x34,0x56,0x78]);let header;if(data.length<126)header=Buffer.from([0x81,0x80|data.length]);else{header=Buffer.alloc(4);header[0]=0x81;header[1]=0x80|126;header.writeUInt16BE(data.length,2)}const copy=Buffer.from(data);for(let i=0;i<copy.length;i++)copy[i]^=mask[i&3];this.socket.write(Buffer.concat([header,mask,copy]));}
  close(){this.socket.destroy()}
}
async function connect(port, cookie) {
  const socket=net.createConnection({host:'127.0.0.1',port});await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('error',reject)});
  const reader=new Reader(socket),key=Buffer.from('1234567890abcdef').toString('base64');
  socket.write([`GET /game/raft/ HTTP/1.1`,`Host: 127.0.0.1:${port}`,'Upgrade: websocket','Connection: keep-alive, Upgrade',`Sec-WebSocket-Key: ${key}`,'Sec-WebSocket-Version: 13',`Cookie: ${cookie}`,'',''].join('\r\n'));
  assert.match(await reader.readUntil(),/101 Switching Protocols/);return reader;
}
async function next(reader, predicate, timeout=4500){const end=Date.now()+timeout;while(Date.now()<end){const m=await reader.nextFrame(end-Date.now());if(m&&predicate(m))return m;}throw new Error('server message timeout')}
async function stop(child){if(child.exitCode!==null)return;child.kill('SIGTERM');await Promise.race([new Promise(resolve=>child.once('exit',resolve)),delay(1800)]);if(child.exitCode===null)child.kill('SIGKILL')}

(async()=>{
  const port=await freePort(),dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'raft-f1166-procedural-'));
  const island=IslandWorld.nearbyWorldIslands(0,0,16000,16000).map(index=>IslandWorld.getIsland(index)).find(row=>row?.worldLayer==='large-procedural'&&row.distance>1800);
  assert.ok(island,'seed pengujian harus memiliki pulau besar dengan jarak navigasi positif');
  const cacheSlot=0,cache=ProceduralCaches.position(island.index,cacheSlot);
  const tree=IslandWorld.treeLayout(island.index)[0],flora=IslandWorld.floraLayout(island.index)[0];
  assert.ok(cache&&tree&&flora);
  const route={D:island.distance,i:8,r:Array(16).fill(0),cut:[],X:island.x,rv:2};
  fs.writeFileSync(path.join(dataDir,'world.json'),JSON.stringify({v:2,rev:0,w:null,s:route,e:[],
    harvestedTrees:{[`${island.index}:0`]:{hits:2,cut:false}},harvestedFlora:{[`${island.index}:0`]:true}}));
  fs.writeFileSync(path.join(dataDir,'players.json'),'{}');
  const launch=()=>spawn(process.execPath,['index.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,NODE_ENV:'test',RAFT_ALLOW_DEFAULT_ADMIN:'1',PORT:String(port),RAFT_DATA_DIR:dataDir},stdio:['ignore','pipe','pipe']});
  let child=launch(),stdout='',stderr='',reader=null;
  child.stdout.on('data',data=>{stdout+=data;debugStdout=stdout});child.stderr.on('data',data=>{stderr+=data;debugStderr=stderr});
  try {
    stage='server startup'; const ready=Date.now()+5000;while(!stdout.includes('berjalan')&&Date.now()<ready)await delay(20);
    assert.match(stdout,/berjalan/,`server start gagal: ${stdout}\n${stderr}`);
    stage='register'; const reg=await post(port,'/api/raft/auth/register',{username:'F1166Dynamic',password:'IntegrationTestPass_2026'});
    assert.equal(reg.status,201,reg.body);
    stage='login'; const login=await post(port,'/api/raft/auth/login',{username:'F1166Dynamic',password:'IntegrationTestPass_2026'});
    assert.equal(login.status,200,login.body);
    const cookieRow=login.headers['set-cookie']?.find(value=>value.startsWith('raft_session='));
    const cookie=/^raft_session=([^;]+)/.exec(cookieRow||'');assert.ok(cookie);
    stage='websocket connect'; reader=await connect(port,`raft_session=${cookie[1]}`);reader.send({t:'j'});
    stage='join welcome'; const welcome=await next(reader,m=>m.t==='w');assert.equal(welcome.n,'F1166Dynamic');
    assert.deepEqual(welcome.proceduralCaches,{},'peta peti procedural awal harus kosong');
    stage='join hi'; await next(reader,m=>m.t==='hi');
    const reportPosition=()=>reader.send({t:'m',i:island.index,x:cache.x,z:cache.z,tod:.4});
    // A newly registered account must not crash the server by opening a cache before its first character snapshot.
    stage='reject cache before inventory initialisation'; reportPosition(); await delay(110);
    reader.send({t:'E',i:island.index,c:cacheSlot});
    const notReady=await next(reader,m=>m.t==='ED'&&m.i===island.index&&m.c===cacheSlot,2500);
    assert.match(notReady.m,/Inventaris belum siap/);
    // The authenticated client then imports a validated character snapshot before inventory rewards are granted.
    stage='initial character inventory sync';
    reader.send({t:'P',me:{inventory:{},gear:{},researched:{},status:{hp:100,f:100,w:100},hotbar:[null,null,null,null,null],selected:0,difficulty:'Normal'}});
    const inventoryReady=await next(reader,m=>m.t==='IS',3000);
    assert.ok(inventoryReady.inventoryState,'server must create an authoritative inventory ledger before chest rewards');
    stage='report dynamic island position'; reportPosition();
    await next(reader,m=>m.t==='M'&&m.i===island.index,3500);
    stage='village schedule sync'; const village=await next(reader,m=>m.t==='VI'&&m.i===island.index,4000);
    assert.ok(village.people.length>0,'server harus mengirim rutinitas penduduk desa');
    assert.ok(village.people.every(person=>['rest','social','work','market','return'].includes(person.action)));
    stage='cache claim'; reportPosition(); await delay(110); reader.send({t:'E',i:island.index,c:cacheSlot});
    const opened=await next(reader,m=>m.t==='E'&&m.i===island.index&&m.c===cacheSlot,3000);
    assert.equal(opened.dynamic,true,'server mengenali peti procedural');
    stage='cache reward'; const rewardMessage=await next(reader,m=>['L','ED','e','ITR'].includes(m.t),3000); assert.equal(rewardMessage.t,'L',`server gagal memberi hadiah peti: ${JSON.stringify(rewardMessage)}`);
    await delay(370); stage='duplicate cache claim'; reportPosition(); await delay(110); reader.send({t:'E',i:island.index,c:cacheSlot});
    const duplicate=await next(reader,m=>m.t==='ED'&&m.i===island.index&&m.c===cacheSlot,3000);
    assert.match(duplicate.m,/sudah dibuka/,'klaim ganda ditolak server');
    await stop(child);child=null;reader.close();reader=null;
    const saved=JSON.parse(fs.readFileSync(path.join(dataDir,'world.json'),'utf8'));
    assert.equal(saved.proceduralCaches[`${island.index}:${cacheSlot}`],1,'klaim peti tersimpan setelah shutdown');
    assert.ok(saved.proceduralFauna?.[String(island.index)]?.length>0,'fauna procedural tersimpan setelah shutdown');
    assert.ok(saved.harvestedTrees?.[`${island.index}:0`],'panen pohon ID 16 digit tetap utuh');
    assert.ok(saved.harvestedFlora?.[`${island.index}:0`],'panen flora ID 16 digit tetap utuh');
    // Restart from the exact persisted snapshot to exercise dynamic-ID and schema validators.
    stage='restart persistence'; stdout='';stderr='';child=launch();child.stdout.on('data',data=>{stdout+=data;debugStdout=stdout});child.stderr.on('data',data=>{stderr+=data;debugStderr=stderr});
    const restartReady=Date.now()+5000;while(!stdout.includes('berjalan')&&Date.now()<restartReady)await delay(20);
    assert.match(stdout,/berjalan/,`server gagal memulihkan save procedural: ${stdout}\n${stderr}`);
    console.log(`RAFT F11.66 SERVER PROCEDURAL INTEGRATION: PASS (${island.index}, ${saved.proceduralFauna[String(island.index)].length} fauna, cache persisted, 16-digit harvest saved, duplicate claim rejected, village schedule synced)`);
  } finally {
    if(reader)reader.close();if(child)await stop(child);
    fs.rmSync(dataDir,{recursive:true,force:true});
  }
})().catch(error=>{console.error('FAILED STAGE:',stage,'\nSTDOUT:',debugStdout,'\nSTDERR:',debugStderr,'\nERROR:',error);process.exitCode=1});
