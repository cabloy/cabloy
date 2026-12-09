import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';

let callbackUri: string | undefined;
const server = createServer((req, res) => {
  const url = new URL(req.url!, 'http://127.0.0.1');
  if (req.method === 'GET' && url.pathname === '/authorize') {
    const redirect = url.searchParams.get('redirect_uri');
    const state = url.searchParams.get('state');
    if (
      !redirect ||
      !state ||
      !/^http:\/\/127\.0\.0\.1:\d+\/api\/auth\/passport\/callback$/.test(redirect)
    ) {
      res.writeHead(400).end();
      return;
    }
    callbackUri = redirect;
    const callback = new URL(redirect);
    callback.searchParams.set('state', state);
    callback.searchParams.set('code', 'managed-oauth-code');
    // Keep the browser on the provider until the test releases the callback.
    res
      .writeHead(200, { 'Content-Type': 'text/html' })
      .end(`<a href="${callback.href.replaceAll('&', '&amp;')}">Return to Cabloy</a>`);
    return;
  }
  if (req.method === 'POST' && url.pathname === '/token') {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      const params = new URLSearchParams(body);
      const redirect = params.get('redirect_uri');
      if (!redirect || redirect !== callbackUri) {
        res.writeHead(400).end();
        return;
      }
      res
        .writeHead(200, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ access_token: 'managed-oauth-token', token_type: 'bearer' }));
    });
    return;
  }
  if (req.method === 'GET' && url.pathname === '/profile' && req.headers.authorization) {
    res
      .writeHead(200, { 'Content-Type': 'application/json' })
      .end(
        JSON.stringify({ id: 241, login: 'e2e-fixture-home-legal-oauth', name: 'OAuth fixture' }),
      );
    return;
  }
  res.writeHead(404).end();
});

server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Loopback listener unavailable');
  const child = spawn('npm', ['run', 'test:e2e', '--', 'home-legal-oauth-check'], {
    env: {
      ...process.env,
      CABLOY_HOME_LEGAL_E2E: '1',
      CABLOY_LOCAL_OAUTH_CHECK_PORT: String(address.port),
    },
    stdio: 'inherit',
  });
  const [code] = await once(child, 'close');
  process.exitCode = code ?? 1;
} finally {
  server.close();
}
