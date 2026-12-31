// Local, read-only review server. Serve only prototype resources and the two test books.
import http from 'node:http';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const home = '/docs/ux/redesign/12-round-02/index.html';
const core = '/validation/technical/reader-core/';
const extra = ['public/books/moby-dick.epub', 'public/books/fixture.epub'].map((file) => core + file);
const mime = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  jpg: 'image/jpeg',
  wav: 'audio/wav',
  epub: 'application/epub+zip',
};
const port = Number(process.argv[2] || 49371);
const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/') {
    res.writeHead(302, { Location: home });
    return res.end();
  }
  const revision = path.startsWith('/docs/ux/redesign/12-round-02/');
  const requested = path.match(
    /^\/docs\/ux\/redesign\/(?:11-trial|12-round-02)\/(index\.html|(?:trial|revision)\.css|(?:engine|zip|trial|app|revision)\.js)$/,
  )?.[1];
  const asset = revision && requested === 'index.html' ? 'revision.html' : requested;
  if (
    !asset &&
    !extra.includes(path) &&
    !/^\/docs\/ux\/redesign\/(09-product|07-core-experience|06-visual-directions\/round-0[34])\/(speech\/)?[a-z-]+\.(html|css|js|wav)$|^\/prototypes\/reader-ui\/public\/user-center\/covers\/[a-z-]+\.jpg$/.test(
      path,
    )
  ) {
    res.writeHead(404);
    return res.end();
  }
  const file = fs.createReadStream(
    asset
      ? new URL((['engine.js', 'zip.js'].includes(asset) ? 'dist/' : '') + asset, import.meta.url)
      : new URL(path.slice(1), root),
  );
  file.on('error', () => {
    res.writeHead(404);
    res.end();
  });
  file.on('open', () => {
    res.writeHead(200, {
      'Content-Type': mime[path.split('.').pop()],
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'self'; frame-src 'self' blob:; connect-src 'self' blob:; font-src 'self' blob: data:; img-src 'self' blob: data:; style-src 'self' blob: 'unsafe-inline'; form-action 'none'; object-src 'none'; base-uri 'self'",
    });
    file.pipe(res);
  });
});
server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + home));
