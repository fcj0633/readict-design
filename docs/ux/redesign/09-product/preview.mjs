// Local, read-only review server. Serve only prototype resources and the two test books.
import http from 'node:http';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../../../../', import.meta.url);
const home = '/docs/ux/redesign/09-product/index.html';
const core = '/validation/technical/reader-core/';
const extra = [
  'public/books/moby-dick.epub',
  'public/books/fixture.epub',
  'node_modules/jszip/dist/jszip.min.js',
].map((file) => core + file);
const mime = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  jpg: 'image/jpeg',
  wav: 'audio/wav',
  epub: 'application/epub+zip',
};
const port = Number(process.argv[2] || 49369);
const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/') {
    res.writeHead(302, { Location: home });
    return res.end();
  }
  if (
    !extra.includes(path) &&
    !/^\/docs\/ux\/redesign\/(09-product|07-core-experience|06-visual-directions\/round-0[34])\/(speech\/)?[a-z-]+\.(html|css|js|wav)$|^\/prototypes\/reader-ui\/public\/user-center\/covers\/[a-z-]+\.jpg$/.test(
      path,
    )
  ) {
    res.writeHead(404);
    return res.end();
  }
  const file = fs.createReadStream(new URL(path.slice(1), root));
  file.on('error', () => {
    res.writeHead(404);
    res.end();
  });
  file.on('open', () => {
    res.writeHead(200, {
      'Content-Type': mime[path.split('.').pop()],
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; form-action 'none'; object-src 'none'; base-uri 'none'",
    });
    file.pipe(res);
  });
});
if (!fs.existsSync(fileURLToPath(new URL(extra[2].slice(1), root))))
  console.warn('EPUB 试读需要先在 validation/technical/reader-core 执行 npm ci');
server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + home));
