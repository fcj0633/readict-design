import { build } from 'esbuild';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
await mkdir('dist', { recursive: true });
await copyFile('node_modules/jszip/dist/jszip.min.js', 'dist/zip.js');
// Index only the packaged book's headings. Avoid decoding every paragraph
// in 136 chapters before the first page can be displayed.
const { default: JSZip } = await import('jszip');
const archive = await JSZip.loadAsync(
  await readFile('../../validation/technical/reader-core/public/books/moby-dick.epub'),
);
const titles = await Promise.all(
  Object.keys(archive.files)
    .filter((path) => /^OPS\/chapter_\d+\.xhtml$/.test(path))
    .sort()
    .map(async (path) => {
      const markup = await archive.file(path).async('string');
      const heading = markup.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
      if (!heading) throw Error('样书目录缺失 ' + path);
      return heading
        .replace(/<[^>]+>/g, '')
        .trim()
        .replace(/^chapter\s+[\divxlc]+[.:\s-]+/i, '')
        .replace(/\.$/, '');
    }),
);
if (titles.length !== 136) throw Error('请核对《白鲸》样书章节');
await build({
  entryPoints: ['engine.jsx'],
  bundle: true,
  format: 'iife',
  globalName: 'BookTrial',
  outfile: 'dist/engine.js',
  minify: true,
  define: { MOBY_TITLES: JSON.stringify(titles), 'process.env.NODE_ENV': '"production"' },
});
