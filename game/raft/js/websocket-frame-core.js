'use strict';
const { TextDecoder } = require('node:util');
const utf8 = new TextDecoder('utf-8', { fatal: true });
const VALID_OPCODES = new Set([0, 1, 8, 9, 10]);
const RESERVED_CLOSE_CODES = new Set([1004, 1005, 1006, 1015]);

function resetFragments(state) {
  state.chunks = null;
  state.bytes = 0;
  state.fragments = 0;
}

function closePayloadValid(payload) {
  if (payload.length === 0) return true;
  if (payload.length === 1) return false;
  const code = payload.readUInt16BE(0);
  if (code < 1000 || code >= 5000 || RESERVED_CLOSE_CODES.has(code) || (code >= 1016 && code < 3000)) return false;
  try { utf8.decode(payload.subarray(2)); return true; } catch (_) { return false; }
}

function consume(input, state = {}, maxBytes = 1.5e6) {
  if (!Buffer.isBuffer(input)) throw new TypeError('input harus Buffer');
  if (!state || typeof state !== 'object') throw new TypeError('state parser tidak valid');
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new TypeError('batas frame tidak valid');
  if (!Array.isArray(state.chunks) && state.chunks !== null && state.chunks !== undefined) resetFragments(state);
  if (!Number.isInteger(state.bytes) || state.bytes < 0) state.bytes = 0;
  if (!Number.isInteger(state.fragments) || state.fragments < 0) state.fragments = 0;
  const frames = [];
  let offset = 0;
  while (input.length - offset >= 2) {
    const first = input[offset], second = input[offset + 1];
    const fin = (first & 0x80) !== 0;
    const rsv = first & 0x70;
    const opcode = first & 0x0f;
    if (rsv !== 0) return { frames, rest: Buffer.alloc(0), error: 'reserved bits must be zero' };
    if (!VALID_OPCODES.has(opcode)) return { frames, rest: Buffer.alloc(0), error: 'unsupported WebSocket opcode' };
    const masked = (second & 0x80) !== 0;
    if (!masked) return { frames, rest: Buffer.alloc(0), error: 'client frames must be masked' };
    const marker = second & 0x7f;
    let length = marker, headerLength = 2;
    if (marker === 126) {
      if (input.length - offset < 4) break;
      length = input.readUInt16BE(offset + 2);
      if (length < 126) return { frames, rest: Buffer.alloc(0), error: 'non-canonical 16-bit payload length' };
      headerLength = 4;
    } else if (marker === 127) {
      if (input.length - offset < 10) break;
      const bigLength = input.readBigUInt64BE(offset + 2);
      if ((bigLength & (1n << 63n)) !== 0n) return { frames, rest: Buffer.alloc(0), error: 'invalid 64-bit payload length' };
      if (bigLength < 65536n) return { frames, rest: Buffer.alloc(0), error: 'non-canonical 64-bit payload length' };
      if (bigLength > BigInt(maxBytes)) return { frames, rest: Buffer.alloc(0), error: 'payload exceeds configured limit' };
      length = Number(bigLength);
      headerLength = 10;
    }
    const control = opcode >= 8;
    if (control && (!fin || length > 125)) return { frames, rest: Buffer.alloc(0), error: 'invalid control frame' };
    if (length > maxBytes) return { frames, rest: Buffer.alloc(0), error: 'payload exceeds configured limit' };
    const frameLength = headerLength + 4 + length;
    if (input.length - offset < frameLength) break;
    const maskOffset = offset + headerLength;
    const mask = input.subarray(maskOffset, maskOffset + 4);
    const payload = Buffer.from(input.subarray(maskOffset + 4, maskOffset + 4 + length));
    for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
    offset += frameLength;

    if (opcode === 8) {
      if (!closePayloadValid(payload)) return { frames, rest: Buffer.alloc(0), error: 'invalid close payload' };
      frames.push({ type: 'close', data: payload });
      resetFragments(state);
      continue;
    }
    if (opcode === 9) { frames.push({ type: 'ping', data: payload }); continue; }
    if (opcode === 10) { frames.push({ type: 'pong', data: payload }); continue; }

    if (opcode === 1) {
      if (state.chunks) return { frames, rest: Buffer.alloc(0), error: 'new data frame during fragmented message' };
      if (fin) {
        let data;
        try { data = utf8.decode(payload); } catch (_) { return { frames, rest: Buffer.alloc(0), error: 'invalid UTF-8 text payload' }; }
        frames.push({ type: 'text', data });
      } else {
        state.chunks = [payload]; state.bytes = payload.length; state.fragments = 1;
        if (state.bytes > maxBytes) return { frames, rest: Buffer.alloc(0), error: 'fragmented message exceeds configured limit' };
      }
      continue;
    }

    if (opcode === 0) {
      if (!state.chunks) return { frames, rest: Buffer.alloc(0), error: 'continuation frame without an initial fragment' };
      state.fragments++;
      state.bytes += payload.length;
      if (state.fragments > 8 || state.bytes > maxBytes) return { frames, rest: Buffer.alloc(0), error: 'fragmented message exceeds configured limit' };
      state.chunks.push(payload);
      if (fin) {
        let data;
        try { data = utf8.decode(Buffer.concat(state.chunks, state.bytes)); }
        catch (_) { return { frames, rest: Buffer.alloc(0), error: 'invalid UTF-8 fragmented text payload' }; }
        frames.push({ type: 'text', data });
        resetFragments(state);
      }
    }
  }
  return { frames, rest: input.subarray(offset), error: null };
}

module.exports = Object.freeze({ consume });
