'use strict';
const fs = require('node:fs');
const path = require('node:path');

function writeJsonAtomic(directory, filename, value, fsImpl = fs) {
  if (typeof filename !== 'string' || !filename || path.basename(filename) !== filename) {
    throw new TypeError('Nama file persistence tidak valid');
  }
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

module.exports = Object.freeze({ writeJsonAtomic });
