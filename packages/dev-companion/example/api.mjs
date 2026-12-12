// Synthetic API for the example app: /health and a fake login for the two example test clients.
import { createServer } from 'node:http';

const port = Number(process.env.EXAMPLE_API_PORT ?? 5198);
const accounts = { 'a@example.test': 'example-pass-a', 'b@example.test': 'example-pass-b' };
createServer((request, response) => {
  if (request.url === '/health') { response.writeHead(200); response.end('ok'); return; }
  if (request.url === '/api/login' && request.method === 'POST') {
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', () => {
      const { email, password } = JSON.parse(body || '{}');
      const ok = accounts[email] === password;
      response.writeHead(ok ? 200 : 401, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(ok ? { token: `example-session-${email.split('@')[0]}` } : { error: 'Invalid sign-in.' }));
    });
    return;
  }
  response.writeHead(404); response.end();
}).listen(port, '127.0.0.1', () => console.log(`example API on ${port}`));
