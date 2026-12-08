// Splits a YouTube UMP response body into { type, data } parts.
exports.umpParts = (buf) => {
  let i = 0; const parts = [];
  const varint = () => { const b = buf[i]; const n = b < 128 ? 1 : b < 192 ? 2 : b < 224 ? 3 : b < 240 ? 4 : 5; let v;
    if (n === 1) v = b; else if (n === 2) v = (b & 0x3f) + buf[i + 1] * 64;
    else if (n === 3) v = (b & 0x1f) + (buf[i + 1] + buf[i + 2] * 256) * 32;
    else if (n === 4) v = (b & 0x0f) + (buf[i + 1] + buf[i + 2] * 256 + buf[i + 3] * 65536) * 16;
    else v = buf.readUInt32LE(i + 1); i += n; return v; };
  while (i < buf.length) { const type = varint(), len = varint(); parts.push({ type, data: buf.subarray(i, i + len) }); i += len; }
  return parts;
};
