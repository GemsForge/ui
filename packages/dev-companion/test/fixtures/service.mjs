// Synthetic service for tests: answers /health and a fake login on the port given as argv[2].
import { createServer } from 'node:http';
const port = Number(process.argv[2]);
createServer((request, response) => {
  if (request.url === '/health') { response.writeHead(200); response.end('ok'); return; }
  if (request.url === '/api/login' && request.method === 'POST') {
    let body = '';
    request.on('data', (c) => { body += c; });
    request.on('end', () => {
      const { email, password } = JSON.parse(body);
      const ok = email === 'a@example.test' && password === 'synthetic-pass-a';
      response.writeHead(ok ? 200 : 401, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(ok ? { token: 'session-for-a' } : { error: 'no' }));
    });
    return;
  }
  response.writeHead(404); response.end();
}).listen(port, '127.0.0.1', () => console.log(`listening ${port}`));
