// The ZIP and XML stay local. Rebuild prose only from character data and a
// small set of typographic cues. Never mount book markup or run book scripts.
const bookRoot = '../../../../validation/technical/reader-core/public/books/';
const wordExtras = [
  ['sail', 'v.', '乘船航行'],
  ['shore', 'n.', '岸，海滨'],
  ['purse', 'n.', '钱包，钱袋'],
  ['ocean', 'n.', '海洋'],
  ['precisely', 'adv.', '准确地，恰好'],
  ['call', 'v.', '称呼，叫作'],
  ['watery', 'adj.', '水的，充满水的'],
  ['ship', 'n.', '船，舰'],
  ['grim', 'adj.', '阴郁的，严峻的'],
  ['damp', 'adj.', '潮湿的'],
  ['drizzly', 'adj.', '下毛毛雨的'],
  ['toward', 'prep.', '朝，向'],
  ['running', 'v.', '跑，奔跑'],
  ['broken', 'adj.', '破碎的'],
  ['carefully', 'adv.', '仔细地'],
];
for (const [word, pos, meaning] of wordExtras)
  if (!wordMap.has(word)) {
    const w = { id: samples.length, word, pos, defs: [meaning], kind: 'new' };
    samples.push(w);
    wordMap.set(word, w);
  }
const seaGloss = [
  ['Call me Ishmael.', '叫我以实玛利吧。'],
  [
    'Some years ago',
    '若干年前，具体是哪一年就不必计较了。我口袋里几乎没有钱，岸上也没什么特别吸引我的事，便想出海走走，看看这个世界被水覆盖的部分。',
  ],
  ['It is a way I have', '我常以这种方式排遣郁闷，活络筋骨。'],
  ['There is nothing surprising', '这并不稀奇。'],
];
const textOf = (el) => el?.textContent.replace(/\s+/g, ' ').trim() || '';
function localPath(base, href) {
  const file = new URL(href, new URL(base, 'https://epub.invalid/'));
  if (file.origin !== 'https://epub.invalid') return '';
  return decodeURIComponent(file.pathname.slice(1));
}
function parseBookXml(text) {
  if (/<!ENTITY/i.test(text)) throw Error('不支持带自定义实体的电子书');
  const xml = new DOMParser().parseFromString(text.replace(/&nbsp;/g, ' '), 'application/xml');
  if (xml.querySelector('parsererror')) throw Error('书籍结构无法识别');
  return xml;
}
const segments = new Intl.Segmenter('en', { granularity: 'sentence' });
function paragraphs(node, rows, sea) {
  let raw = '',
    modes = [];
  const collect = (n) => {
    if (n.nodeType === 3) {
      const style = n.parentElement.closest('em,i,cite')
        ? 'em'
        : n.parentElement.closest('b,strong')
          ? 'strong'
          : '';
      for (let c of n.data) {
        if (/\s/.test(c)) {
          if (!raw || raw.endsWith(' ')) continue;
          c = ' ';
        }
        raw += c;
        for (let i = 0; i < c.length; i++) modes.push(style);
      }
    } else if (n.localName === 'br') {
      raw += ' ';
      modes.push('');
    } else for (const part of n.childNodes) collect(part);
  };
  collect(node);
  let first = true;
  for (const { segment, index } of segments.segment(raw)) {
    const sentence = segment.trim();
    if (!sentence) continue;
    const offset = index + segment.indexOf(sentence);
    const zh = sea ? seaGloss.find(([key]) => sentence.startsWith(key))?.[1] : '';
    rows.push([
      sentence,
      zh || '',
      first,
      { marks: modes.slice(offset, offset + sentence.length), quote: !!node.closest('blockquote') },
    ]);
    first = false;
  }
}
async function extractChapters(bytes, source) {
  if (!window.JSZip) throw Error('未找到本地 EPUB 解压组件，请按体验说明安装阅读实验依赖');
  const zip = await JSZip.loadAsync(bytes);
  let total = 0;
  async function read(path, binary = false) {
    const item = zip.file(path);
    if (!item) throw Error('未找到书籍内容文件');
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      const stream = item.internalStream('uint8array');
      stream.on('data', (chunk) => {
        size += chunk.length;
        total += chunk.length;
        if (size > 4e6 || total > 25e6) {
          stream.pause();
          reject(Error('超出本地试读容量，请换一本较小的书'));
          return;
        }
        chunks.push(chunk);
      });
      stream.on('error', reject);
      stream.on('end', () => {
        const data = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) {
          data.set(chunk, offset);
          offset += chunk.length;
        }
        resolve(binary ? data : new TextDecoder().decode(data));
      });
      stream.resume();
    });
  }
  const container = parseBookXml(await read('META-INF/container.xml'));
  const root = container.querySelector('rootfile').getAttribute('full-path');
  const opf = parseBookXml(await read(root));
  const title = escapeText(textOf(opf.querySelector('metadata > title')).slice(0, 180) || '无书名');
  const author = escapeText(textOf(opf.querySelector('metadata > creator')).slice(0, 120) || '作者未知');
  const manifest = new Map(
    [...opf.querySelectorAll('manifest item')].map((el) => [el.id, localPath(root, el.getAttribute('href'))]),
  );
  const refs = [...opf.querySelectorAll('spine itemref')].filter((el) => el.getAttribute('linear') !== 'no');
  const chapters = [];
  if (refs.length > 500) throw Error('超过试读章节上限');
  for (const ref of refs) {
    const path = manifest.get(ref.getAttribute('idref'));
    if (source === 'moby' && !/chapter_\d+\.xhtml$/.test(path)) continue;
    if (!path) continue;
    const doc = parseBookXml(await read(path));
    for (const tag of doc.querySelectorAll('script,style,iframe,object,form,svg,nav,aside,[hidden]'))
      tag.remove();
    const label = textOf(doc.querySelector('body h1,body h2,body h3')) || textOf(doc.querySelector('title'));
    const rows = [];
    for (const node of doc.querySelectorAll(
      'body p,body li,body blockquote,body h2,body h3,body img,body pre',
    )) {
      if (node.localName === 'img') {
        const src = localPath(path, node.getAttribute('src') || '');
        if (
          !zip.file(src) ||
          !(/\.(jpe?g|png|webp)$/i.test(src) || (source === 'fixture' && src === 'OEBPS/square.svg'))
        )
          continue;
        const data = await read(src, true);
        const ext = src.split('.').pop().toLowerCase();
        const type = ext === 'svg' ? 'svg+xml' : ext === 'jpg' ? 'jpeg' : ext;
        const pic = URL.createObjectURL(new Blob([data], { type: 'image/' + type }));
        rows.push(['', '', true, { pic }]);
      } else if (!node.querySelector('p,li,blockquote') && !(node.matches('h2,h3') && textOf(node) === label))
        paragraphs(node, rows, source === 'moby');
    }
    if (!rows.length) continue;
    const name = label.replace(/^chapter\s+[\divxlc]+[.:\s-]+/i, '').replace(/\.$/, '');
    chapters.push([escapeText(name.slice(0, 180) || 'Section ' + (chapters.length + 1)), rows]);
  }
  if (!chapters.length) throw Error('这本书没有可试读的流式文本章节');
  return { chapters, title, author };
}
let openSequence = 0;
async function importBook(source, file, readNow = true) {
  const seq = ++openSequence;
  const builtin = source !== 'local';
  const existing = builtin && books.find((b) => b.dataset === source);
  if (existing) {
    includeBook(existing.id);
    return readNow ? actions.read(existing.id) : go('shelf');
  }
  modal(
    '正在打开书籍',
    `<p role="status">正在读取 EPUB 目录与正文…</p><progress aria-label="正在读取"></progress><footer>${btn('abortBook', '取消', 'outline')}</footer>`,
  );
  try {
    if (file && (!/\.epub$/i.test(file.name) || file.size > 20 * 1024 * 1024))
      throw Error('请选择不超过 20 MB 的 EPUB 文件');
    if (builtin && location.protocol === 'file:')
      throw Error('从本地文件打开时，请选择仓库中的 moby-dick.epub，或使用本地预览服务');
    const bytes = file
      ? await file.arrayBuffer()
      : await fetch(bookRoot + (source === 'moby' ? 'moby-dick.epub' : 'fixture.epub')).then((r) =>
          r.arrayBuffer(),
        );
    const data = await extractChapters(bytes, source);
    if (seq !== openSequence || !panel.open || !panel.querySelector('[data-act=abortBook]')) return;
    const id = source === 'moby' ? 3 : books.length;
    if (id === 3) Object.assign(books[id], { chapters: data.chapters, dataset: source });
    else books.push({ ...data, id, dataset: source });
    state.positions[id] = source === 'fixture' ? 1 : 0;
    state.anchors[id] = 0;
    chapterBase[id] = 1;
    includeBook(id);
    if (readNow) actions.read(id);
    else {
      go('shelf');
      toast('已放入书架');
    }
  } catch (err) {
    if (seq === openSequence && panel.open && panel.querySelector('[data-act=abortBook]'))
      importProblem(err.message.length < 56 ? err.message : '请检查文件是否为完整、未加密的 EPUB。', source);
  }
}
function includeBook(id) {
  if (!state.volumes.includes(id)) state.volumes.unshift(id);
  state.positions[id] ??= 0;
}
function importProblem(reason, source = 'local') {
  modal(
    '无法打开这本书',
    `<p role="alert">${escapeText(reason)}</p><p>已在书架中的书籍不受影响。</p><footer>${btn('close', '返回', 'quiet')}${btn(source === 'local' ? 'browse' : 'openBook', source === 'local' ? '重新选取' : '重试', 'primary', source)}</footer>`,
  );
}
const chapterAt = (book, index) =>
  books[book].chapters?.[index] || pageFor(books[book].sample ?? book, index);
const chapterCount = (id) => books[id].chapters?.length ?? (id ? 1 : samplePages.length);
