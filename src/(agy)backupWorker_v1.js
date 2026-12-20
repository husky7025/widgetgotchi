// (agy) backup worker v1 — keep image conversion, serialization and disk writes off the UI thread.
const fs = require('node:fs');
const path = require('node:path');
const { workerData } = require('node:worker_threads');
const { writeJson } = require('./jsonStore');
const { data, dir, names, filePath, limit } = workerData;
let total = 0;
for (const name of names) {
  const file = path.join(dir, name);
  const size = fs.statSync(file).size;
  total += size;
  if (!size || size > 10 * 1024 * 1024 || total > limit * 0.75) throw Error('Image size limit');
  data.images[name] = fs.readFileSync(file, 'base64');
}
if (Buffer.byteLength(JSON.stringify(data, null, 2)) > limit || !writeJson(filePath, data, false)) {
  throw Error('Backup failed');
}
