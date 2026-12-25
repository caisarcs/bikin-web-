'use strict';
const assert = require('node:assert/strict');
const WS = require('../game/raft/js/websocket-frame-core.js');

function clientFrame(opcode, payload, options = {}) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload || '');
  const fin = options.fin !== false;
  const masked = options.masked !== false;
  const rsv = options.rsv || 0;
  let header;
  if (options.lengthCode === 127) {
    header = Buffer.alloc(10); header[0] = (fin ? 0x80 : 0) | rsv | opcode; header[1] = (masked ? 0x80 : 0) | 127; header.writeBigUInt64BE(options.declaredLength ?? BigInt(data.length), 2);
  } else if (options.lengthCode === 126 || data.length >= 126) {
    header = Buffer.alloc(4); header[0] = (fin ? 0x80 : 0) | rsv | opcode; header[1] = (masked ? 0x80 : 0) | 126; header.writeUInt16BE(data.length, 2);
  } else {
    header = Buffer.from([(fin ? 0x80 : 0) | rsv | opcode, (masked ? 0x80 : 0) | data.length]);
  }
  if (!masked) return Buffer.concat([header, data]);
  const key = Buffer.from([0x12, 0x34, 0x56, 0x78]);
  const maskedData = Buffer.from(data); for (let i = 0; i < maskedData.length; i++) maskedData[i] ^= key[i & 3];
  return Buffer.concat([header, key, maskedData]);
}
const state = () => ({ chunks: null, bytes: 0, fragments: 0 });
function parse(frame, s = state(), max = 1024) { return WS.consume(frame, s, max); }

let r = parse(clientFrame(1, 'hello'));
assert.equal(r.error, null); assert.equal(r.frames[0].type, 'text'); assert.equal(r.frames[0].data, 'hello');
const longText = 'x'.repeat(130);
r = parse(clientFrame(1, longText));
assert.equal(r.frames[0].data, longText, 'extended 16-bit frame length parsed');

const fragmentedState = state();
r = parse(clientFrame(1, 'frag-', { fin: false }), fragmentedState);
assert.equal(r.frames.length, 0); assert.ok(fragmentedState.chunks);
r = parse(clientFrame(9, 'ping'), fragmentedState);
assert.equal(r.frames[0].type, 'ping'); assert.deepEqual(r.frames[0].data, Buffer.from('ping'));
r = parse(clientFrame(0, 'ment', { fin: true }), fragmentedState);
assert.equal(r.frames[0].type, 'text'); assert.equal(r.frames[0].data, 'frag-ment'); assert.equal(fragmentedState.chunks, null);
r = parse(clientFrame(10, 'pong'));
assert.equal(r.frames[0].type, 'pong');
r = parse(clientFrame(8, Buffer.from([0x03, 0xe8])));
assert.equal(r.frames[0].type, 'close');

const partial = clientFrame(1, 'split');
const partialState = state();
r = parse(partial.subarray(0, 4), partialState);
assert.equal(r.frames.length, 0); assert.ok(r.rest.length > 0);
r = parse(Buffer.concat([r.rest, partial.subarray(4)]), partialState);
assert.equal(r.frames[0].data, 'split'); assert.equal(r.rest.length, 0);

assert.ok(parse(clientFrame(1, 'not-masked', { masked: false })).error, 'frame client wajib masked');
assert.ok(parse(clientFrame(1, 'rsv', { rsv: 0x40 })).error, 'RSV bits ditolak');
assert.ok(parse(clientFrame(2, 'binary')).error, 'binary frame tidak didukung oleh protokol text');
assert.ok(parse(clientFrame(0, 'orphan')).error, 'continuation tanpa fragment awal ditolak');
assert.ok(parse(clientFrame(1, 'first', { fin: false }).subarray(0, 0), state()).error === null);
const waiting = state(); parse(clientFrame(1, 'first', { fin: false }), waiting);
assert.ok(parse(clientFrame(1, 'second'), waiting).error, 'data frame baru saat fragment belum selesai ditolak');
assert.ok(parse(clientFrame(9, 'x', { fin: false })).error, 'control frame wajib FIN');
assert.ok(parse(clientFrame(9, 'x'.repeat(126))).error, 'control frame tidak boleh lebih dari 125 byte');
assert.ok(parse(clientFrame(1, 'x'.repeat(130)), state(), 64).error, 'payload di atas MAXF ditolak');
assert.ok(parse(clientFrame(1, 'x', { lengthCode: 127, declaredLength: (1n << 63n) })).error, 'length 64-bit dengan bit tertinggi ditolak');
assert.ok(parse(clientFrame(1, 'x', { lengthCode: 126 })).error, 'encoding panjang non-kanonis ditolak');
assert.ok(parse(clientFrame(8, Buffer.from([0x03]))).error, 'close payload satu byte ditolak');
assert.ok(parse(clientFrame(1, Buffer.from([0xff]))).error, 'UTF-8 invalid ditolak');

console.log('websocket-frame-core: 24 pemeriksaan lulus');
