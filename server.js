const http = require('http');
const https = require('https');
const fs = require('fs');
const zlib = require('zlib');
const { spawn } = require('child_process');
const port = process.env.PORT || 3000;
const UUID = process.env.UUID || '';
const XPATH = process.env.XPATH || '/xhttp';
function download(url, dest) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'node' } }, (res) => {
      if ([301,302,303,307,308].includes(res.statusCode)) {
        res.resume();
        return download(res.headers.location, dest).then(resolve, reject);
      }
      if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
      const f = fs.createWriteStream(dest);
      res.pipe(f);
      f.on('finish', () => f.close(resolve));
      f.on('error', reject);
    }).on('error', reject);
  });
}
function extractEntry(zipPath, name, outPath) {
  const buf = fs.readFileSync(zipPath);
  let off = 0;
  while (off < buf.length - 30) {
    if (buf.readUInt32LE(off) !== 0x04034b50) break;
    const method = buf.readUInt16LE(off + 8);
    const compSize = buf.readUInt32LE(off + 18);
    const nameLen = buf.readUInt16LE(off + 26);
    const extraLen = buf.readUInt16LE(off + 28);
    const fname = buf.toString('utf8', off + 30, off + 30 + nameLen);
    const dataStart = off + 30 + nameLen + extraLen;
    if (fname === name) {
      const comp = buf.subarray(dataStart, dataStart + compSize);
      const data = method === 8 ? zlib.inflateRawSync(comp) : comp;
      fs.writeFileSync(outPath, data);
      return true;
    }
    off = dataStart + compSize;
  }
  return false;
}
async function main() {
  const placeholder = http.createServer((req, res) => { res.writeHead(200); res.end('ok\n'); });
  await new Promise(r => placeholder.listen(port, r));
  console.log('placeholder listening', port);
  if (!fs.existsSync('./xray')) {
    console.log('downloading xray...');
    await download('https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-64.zip', 'xray.zip');
    if (!extractEntry('xray.zip', 'xray', './xray')) throw new Error('xray entry not found in zip');
    fs.chmodSync('./xray', 0o755);
    console.log('xray ready');
  }
  const cfg = {
    log: { loglevel: 'warning' },
    inbounds: [{
      listen: '0.0.0.0', port: Number(port), protocol: 'vless',
      settings: { clients: [{ id: UUID }], decryption: 'none' },
      streamSettings: { network: 'grpc', grpcSettings: { serviceName: XPATH.replace(/^\//,'') } }
    }],
    outbounds: [{ protocol: 'freedom' }]
  };
  fs.writeFileSync('config.json', JSON.stringify(cfg));
  await new Promise(r => placeholder.close(r));
  const p = spawn('./xray', ['run','-c','config.json'], { stdio: 'inherit' });
  p.on('exit', (c) => { console.log('xray exited', c); process.exit(1); });
}
main().catch(e => { console.error(e); process.exit(1); });
