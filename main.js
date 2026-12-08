// Loads index.html from http://localhost, prints the player's events and, for each
// googlevideo streaming response, YouTube's STREAM_PROTECTION_STATUS (UMP part 58):
// 1 = OK, 2 = attestation pending, 3 = attestation required (media stops).
const { app, BrowserWindow } = require('electron');
const http = require('http'), fs = require('fs'), path = require('path');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const SECONDS = Number(process.env.SECONDS || 90), VIDEO = process.env.VIDEO || '';

function umpParts(buf) {
  let i = 0; const parts = [];
  const varint = () => { const b = buf[i]; const n = b < 128 ? 1 : b < 192 ? 2 : b < 224 ? 3 : b < 240 ? 4 : 5; let v;
    if (n === 1) v = b; else if (n === 2) v = (b & 0x3f) + buf[i + 1] * 64;
    else if (n === 3) v = (b & 0x1f) + (buf[i + 1] + buf[i + 2] * 256) * 32;
    else if (n === 4) v = (b & 0x0f) + (buf[i + 1] + buf[i + 2] * 256 + buf[i + 3] * 65536) * 16;
    else v = buf.readUInt32LE(i + 1); i += n; return v; };
  while (i < buf.length) { const type = varint(), len = varint(); parts.push({ type, data: buf.subarray(i, i + len) }); i += len; }
  return parts;
}

app.whenReady().then(() => {
  const server = http.createServer((req, res) => { res.setHeader('content-type', 'text/html'); res.end(fs.readFileSync(path.join(__dirname, 'index.html'))); })
    .listen(0, '127.0.0.1', () => {
      const win = new BrowserWindow({ width: 1280, height: 720, show: true });
      win.webContents.setAudioMuted(true);
      console.log(`REPRO userAgent ${win.webContents.getUserAgent()}`);
      win.webContents.on('console-message', (e, level, msg) => { if (msg.startsWith('REPRO')) console.log(msg); });
      const dbg = win.webContents.debugger; dbg.attach('1.3'); const pending = {};
      dbg.on('message', async (e, method, p, sessionId) => {
        if (method === 'Target.attachedToTarget') dbg.sendCommand('Network.enable', {}, p.sessionId).catch(() => {});
        if (method === 'Network.responseReceived' && p.response.url.includes('/videoplayback')) pending[p.requestId] = new URL(p.response.url).searchParams;
        if (method === 'Network.loadingFinished' && pending[p.requestId]) {
          try {
            const r = await dbg.sendCommand('Network.getResponseBody', { requestId: p.requestId }, sessionId);
            const parts = umpParts(Buffer.from(r.body, r.base64Encoded ? 'base64' : 'utf8'));
            const status = parts.find((x) => x.type === 58);
            const media = parts.filter((x) => x.type === 21).length;
            console.log(`REPRO stream response rn=${pending[p.requestId].get('rn')} cpn=${pending[p.requestId].get('cpn')} protectionStatus=${status ? status.data[1] : '-'} mediaChunks=${media}`);
          } catch (_) { /* first responses can finish before the frame is attached */ }
        }
      });
      dbg.sendCommand('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
      console.log(`REPRO start ${new Date().toISOString()}`);
      win.loadURL(`http://localhost:${server.address().port}/${VIDEO ? '?v=' + VIDEO : ''}`);
      setTimeout(() => app.quit(), SECONDS * 1000);
    });
});
