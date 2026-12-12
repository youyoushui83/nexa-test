const http = require('http');
const fs = require('fs');
const { execSync, spawn } = require('child_process');
const port = process.env.PORT || 3000;
const UUID = process.env.UUID || '';
const XPATH = process.env.XPATH || '/xhttp';
async function main() {
  if (!fs.existsSync('./xray')) {
    console.log('downloading xray...');
    execSync('curl -sL -o xray.zip https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-64.zip', {stdio:'inherit'});
    try { execSync('unzip -o xray.zip xray', {stdio:'inherit'}); }
    catch(e) { execSync('python3 -m zipfile -e xray.zip .', {stdio:'inherit'}); }
    execSync('chmod +x ./xray');
  }
  const cfg = {
    log: { loglevel: 'warning' },
    inbounds: [{
      listen: '0.0.0.0', port: Number(port), protocol: 'vless',
      settings: { clients: [{ id: UUID }], decryption: 'none' },
      streamSettings: { network: 'xhttp', xhttpSettings: { path: XPATH, mode: 'auto' } }
    }],
    outbounds: [{ protocol: 'freedom' }]
  };
  fs.writeFileSync('config.json', JSON.stringify(cfg));
  const p = spawn('./xray', ['run','-c','config.json'], {stdio:'inherit'});
  p.on('exit', (c) => { console.log('xray exited', c); process.exit(1); });
}
main().catch(e => { console.error(e); process.exit(1); });
