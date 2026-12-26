'use strict';
const fs = require('node:fs');
const path = require('node:path');

function assertSafeFilename(filename) {
  if (typeof filename !== 'string' || !filename || path.basename(filename) !== filename || filename === '.' || filename === '..') {
    throw new TypeError('Nama file persistence tidak valid');
  }
}

function readJsonFile(directory, filename, fallback, fsImpl = fs) {
  assertSafeFilename(filename);
  const target = path.join(directory, filename);
  let content;
  try {
    content = fsImpl.readFileSync(target, 'utf8');
  } catch (error) {
    // Only a genuinely missing file may use the default. Permission errors,
    // directories, I/O failures, and other problems must never look like an
    // empty save because that could later overwrite the user's data.
    if (error && error.code === 'ENOENT') return fallback;
    throw error;
  }
  try {
    return JSON.parse(content);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new SyntaxError(`JSON persistence rusak pada ${filename}; file asli dipertahankan: ${error.message}`, { cause: error });
    }
    throw error;
  }
}

function writeJsonAtomic(directory, filename, value, fsImpl = fs) {
  assertSafeFilename(filename);
  const target = path.join(directory, filename);
  const temp = `${target}.tmp`;
  const content = JSON.stringify(value);
  let written = false;
  try {
    fsImpl.writeFileSync(temp, content, { encoding: 'utf8', mode: 0o600, flush: true });
    written = true;
    fsImpl.renameSync(temp, target);
    return true;
  } catch (error) {
    if (written || fsImpl.existsSync(temp)) {
      try { fsImpl.unlinkSync(temp); } catch (_) { /* preserve the original persistence error */ }
    }
    throw error;
  }
}

module.exports = Object.freeze({ readJsonFile, writeJsonAtomic });
