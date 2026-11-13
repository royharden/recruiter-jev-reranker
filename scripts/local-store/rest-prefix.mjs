import http from 'node:http';

const upstream = process.env.UPSTREAM ?? 'http://127.0.0.1:24401';
const port = Number(process.env.PORT ?? 24402);
const server = http.createServer((req, res) => {
  const incoming = new URL(req.url ?? '/', 'http://127.0.0.1');
  let path = incoming.pathname;
  if (path.startsWith('/rest/v1')) path = path.slice('/rest/v1'.length) || '/';
  const target = new URL(path + incoming.search, upstream);
  const headers = { ...req.headers, host: target.host };
  const forwarded = http.request(target, { method: req.method, headers }, (upstreamResponse) => {
    res.writeHead(upstreamResponse.statusCode ?? 502, upstreamResponse.headers);
    upstreamResponse.pipe(res);
  });
  forwarded.on('error', (error) => {
    res.writeHead(502, { 'content-type': 'text/plain' });
    res.end(error.message);
  });
  req.pipe(forwarded);
});
server.listen(port, '127.0.0.1', () => {
  console.log(`rest-prefix listening on 127.0.0.1:${port} -> ${upstream}`);
});
