const http = require('http');
const port = process.env.PORT || 3000;
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/stream')) {
    res.writeHead(200, {'Content-Type':'text/plain','Cache-Control':'no-cache','X-Accel-Buffering':'no'});
    let i = 0;
    const t = setInterval(() => {
      res.write('chunk ' + i + ' ' + Date.now() + '\n');
      if (++i >= 5) { clearInterval(t); res.end(); }
    }, 1000);
    req.on('close', () => clearInterval(t));
    return;
  }
  let body = '';
  req.on('data', c => body += c);
  req.on('end', () => {
    res.writeHead(200, {'Content-Type':'text/plain'});
    res.end('ok ' + req.method + ' ' + req.url + ' body=' + body.length + '\n');
  });
});
server.listen(port, () => console.log('listening', port));
