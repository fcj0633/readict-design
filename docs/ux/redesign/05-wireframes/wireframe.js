// All passages, glosses and translations are short, original interaction fixtures.
const books = [
  [
    'pride',
    'Pride and Prejudice',
    'Jane Austen',
    'A letter in the morning',
    'At daybreak a letter arrived for Elizabeth. The ink had faded at the edges, and a single line ran across the fold in a hand she knew well.',
  ],
  [
    'jane',
    'Jane Eyre',
    'Charlotte Brontë',
    'The upstairs room',
    'Jane left the upstairs room just as the first bell rang. She found a folded sheet of paper beneath the door and carried it into the light.',
  ],
  [
    'garden',
    'The Secret Garden',
    'Frances Hodgson Burnett',
    'A path through the ivy',
    'A narrow path led from the kitchen garden to a wall of ivy. Someone had tucked a note between two stones, just beside the little wooden gate.',
  ],
  [
    'moby',
    'Moby-Dick',
    'Herman Melville',
    'A distant sail',
    'Before the ship left the harbor, a boy came running down the pier with a message for the captain. Behind him a line of gulls wheeled in the wind.',
  ],
  [
    'little-women',
    'Little Women',
    'Louisa May Alcott',
    'At the writing desk',
    'Jo pushed the last page of her story across the desk. Her sisters had gathered around the lamp, waiting to hear how the adventure would end.',
  ],
  [
    'gatsby',
    'The Great Gatsby',
    'F. Scott Fitzgerald',
    'Across the bay',
    'The lights across the bay were already fading. On the terrace, someone had left an envelope beneath a glass, with a name written neatly on the front.',
  ],
].map(([image, title, author, chapter, opening], id) => ({ id, image, title, author, chapter, opening }));

const chapters = ['A quiet hour', 'The last page', 'Beyond the gate'];
const passages = [
  [
    'She was reluctant to turn the page, for she knew how quickly the little world of the letter would disappear once she reached the end.',
    'It was still early. The morning light lay across the floor in long, pale strips. Outside, a blackbird called twice and then fell silent. No one had yet thought of coming to look for her.',
    'There was a subtle change in the writing near the bottom of the sheet. The letters grew smaller, as if the writer had suddenly become aware of how little space remained.',
    'For a moment she tried to recall the sound of that voice. She could almost hear it in the pause between two sentences, in the unexpected turn of a phrase.',
    'She moved her chair a little closer to the window. The distant hills were turning blue, and a path that had been hidden all winter was visible again beneath the trees.',
  ],
  [
    'She laid a finger on the final line and began to contemplate the road ahead. A journey that had once seemed impossible now depended on a single word.',
    'The clock in the hall struck eight. Behind the door a tray rattled, and the smell of fresh bread drifted in from the kitchen.',
    'She turned the sheet over. There, in the narrow space beneath the seal, was a second message, written in a different hand.',
    'The note was brief. It asked her to meet an old friend at the gate before the carriage left for town.',
    'She took the stairs two at a time. On the landing she stopped to catch her breath, then put the letter carefully into her pocket.',
  ],
  [
    'By the gate stood a small carriage. The driver raised his hat and pointed towards the hill, where a figure was waiting under an old oak.',
    'She was reluctant to leave the familiar path. The distance looked greater than she remembered, and the sky threatened rain.',
    'A light breeze stirred the grass. She recognized the faded blue coat at once and waved, laughing at her own hesitation.',
    'They walked in silence for some time. The rain passed to the east, and the fields beyond the river caught the sun.',
    'Later she would recall the quiet of that morning more clearly than anything they had said to one another.',
  ],
];

const dictionary = {
  reluctant: ['rɪˈlʌktənt', 'adj.', ['不情愿的，勉强的'], '她迟迟不愿翻页。'],
  light: [
    'laɪt',
    'n.',
    ['光，光线', '灯，光源', '浅色', '视角，看法', '启发，线索'],
    '这里的 light 指清晨照进来的光。',
  ],
  subtle: ['ˈsʌtəl', 'adj.', ['微妙的，细微的', '巧妙的'], '纸张下方的字迹有了微妙的变化。'],
  recall: ['rɪˈkɔːl', 'v.', ['回忆起', '召回'], '这里的 recall 表示回想起。'],
  narrow: ['ˈnærəʊ', 'adj.', ['狭窄的', '有限的'], '这里的 narrow 形容空间狭小。'],
  contemplate: ['ˈkɒntəmpleɪt', 'v.', ['考虑，思量', '凝视'], '她开始思量前方的路。'],
  letter: ['ˈletə', 'n.', ['信件', '字母'], '这里的 letter 可以表示一封信。'],
  quiet: ['ˈkwaɪət', 'adj.', ['安静的，平静的'], '这里描写的是宁静的气氛。'],
  distant: ['ˈdɪstənt', 'adj.', ['遥远的', '疏远的'], '远处的山渐渐泛蓝。'],
  page: ['peɪdʒ', 'n.', ['书页', '页面'], '这里的 page 指书页。'],
  familiar: ['fəˈmɪliə', 'adj.', ['熟悉的', '常见的'], '她不愿离开熟悉的小路。'],
  harbor: ['ˈhɑːbə', 'n.', ['港口，港湾'], '这里的 harbor 指港口。'],
};

const translations = new Map([
  [passages[0][0], '她迟迟不愿翻页，因为她知道，一读到结尾，信中那个小小的世界就会转瞬消失。'],
  [
    passages[0][1],
    '时间还早。晨光在地板上铺成一道道淡色的长条。外面，乌鸫叫了两声，便安静下来。还没有人想到来找她。',
  ],
  [
    passages[0][2],
    '纸张下方的字迹有了微妙的变化。字越写越小，仿佛写信的人突然意识到纸上所剩的地方已经不多了。',
  ],
  [passages[0][3], '她试着回想那个声音。她几乎能从两句话间的停顿、从出人意料的措辞里听见它。'],
  [passages[0][4], '她把椅子挪近窗边。远山渐渐泛蓝，藏了一整个冬天的小路又在树下露了出来。'],
  [passages[1][0], '她把手指放在最后一行，开始思量前方的路。曾经看似不可能的旅程，如今只取决于一个词。'],
  [passages[1][2], '她把纸翻过来。封印下狭窄的空隙里，还有一条由另一人写下的留言。'],
  [passages[2][1], '她不愿离开熟悉的小路。路途似乎比记忆中更远，天也像是要下雨了。'],
  [passages[2][4], '后来，比起彼此说过的话，她更清楚地记得那个早晨的宁静。'],
]);

function startingWords(count) {
  return [
    ['subtle', 0, passages[0][2], false],
    ['contemplate', 1, passages[1][0], false],
    ['light', 0, passages[0][1], false],
    ['narrow', 2, passages[1][2], false],
    ['recall', 0, passages[0][3], true],
    ['familiar', 1, passages[2][1], true],
    ['distant', 2, passages[0][4], false],
  ]
    .filter(([, book]) => book < count)
    .map(([word, book, context, due]) => ({
      word,
      book,
      context,
      due,
      stage: 0,
    }));
}

// Shared comparison controls and in-memory navigation.
const el = (id) => document.getElementById(id);
const app = el('app');
const panel = el('panel');
const phone = matchMedia('(max-width: 760px)');
const compact = matchMedia('(max-width: 980px)');
let plan = 'A';
let screen = 'shelf';
let count = books.length;
const originalOrder = books.slice();
let current = 0;
let pages = {};
let words = startingWords(count);
let query = '';
let source = 'all';
let order = 'recent';
let selected = '';
let detailMode = 'split';
let readingMode = 'pair';
let lookupMode = 'auto';
let size = 20;
let listY = 0;
let fromBook = false;
let timer;

function action(name, label, value = '', style = '') {
  return `<button data-act="${name}" data-value="${value}" class="${style}">${label}</button>`;
}

function select(id, title, choices, value) {
  return `<label>${title}<select id="${id}">${choices
    .map(
      ([key, label]) =>
        `<option value="${key}" ${String(key) === String(value) ? 'selected' : ''}>${label}</option>`,
    )
    .join('')}</select></label>`;
}

function dialog(title, body) {
  panel.innerHTML = `<div class="row"><h2 id="panel-title">${title}</h2>${action('close', '关闭')}</div>${body}`;
  if (!panel.open) panel.showModal();
}

function notify(text) {
  clearTimeout(timer);
  el('notice').textContent = text;
  timer = setTimeout(() => {
    el('notice').textContent = '';
  }, 2700);
}

function cover(book) {
  return `<img class="cover" alt="" src="../../../../prototypes/reader-ui/public/user-center/covers/${book.image}.jpg">`;
}

function header(active) {
  const nav = [
    ['shelf', '书架'],
    ['favorites', '收藏'],
    ['learn', '学习'],
  ];
  return `<header class="mast"><div class="wrap bar">
    <button class="brand" data-act="home">Readict</button>
    <nav>${nav.map(([id, title]) => action(id, title, '', active === id ? 'active' : '')).join('')}</nav>
    ${active === 'shelf' ? action('import', '导入样书', '', 'outline') : ''}
  </div></header>`;
}

function options() {
  dialog(
    '线框对照设置',
    `<p>三个入口共享同一批样书和本次操作。刷新恢复初始数据。正文、释义、翻译与学习进度均为交互示例。</p>
    ${select(
      'sample',
      '样书数量',
      [
        [6, '六本'],
        [1, '一本'],
        [0, '空书架'],
      ],
      count,
    )}
    ${select(
      'layout',
      '桌面正文',
      [
        ['pair', '双栏'],
        ['single', '宽单栏'],
      ],
      readingMode,
    )}
    ${select(
      'dictionary',
      '查词形式',
      [
        ['auto', '桌面随词 · 手机底部'],
        ['float', '随词浮层'],
        ['side', '侧栏对照'],
        ['bottom', '底部面板'],
      ],
      lookupMode,
    )}
    ${select(
      'details',
      '收藏详情',
      [
        ['split', '宽屏双栏'],
        ['full', '整页详情'],
      ],
      detailMode,
    )}
    <p>切换样书数量会重置演示进度。试读时可点 reluctant 或 light，试试收藏、展开和返回。</p>
    ${action('apply', '应用设置', '', 'primary')}`,
  );
}

function changeCount(next) {
  books.splice(0, books.length, ...originalOrder);
  books.forEach((book, index) => {
    book.id = index;
  });
  count = next;
  current = 0;
  pages = {};
  words = startingWords(count);
  query = '';
  source = 'all';
  selected = '';
  resetStudy();
}

function go(next) {
  closeLookup(false);
  panel.close();
  screen = next;
  el('notice').textContent = '';
  document.querySelectorAll('[data-plan]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.plan === plan);
  });
  app.innerHTML = views[next]();
  if (el('search')) el('search').value = query;
  window.scrollTo(0, 0);
  const title = app.querySelector('h1');
  if (title) {
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
}

function home() {
  query = '';
  fromBook = false;
  go(plan === 'C' && count ? 'read' : 'shelf');
}

// Library, book overview and saved entries.
function shelf() {
  if (!count)
    return (
      header('shelf') +
      `<main class="wrap empty"><h1>从第一本书开始</h1>
    <p>导入一本样书，体验阅读、查词和收藏。</p>${action('import', '选择样书', '', 'primary')}</main>`
    );
  const book = books[current];
  const page = pages[current] || 0;
  const resume = plan === 'A';
  const passage = page ? passages[page][0] : book.opening;
  const splitAt = passage.indexOf('. ') + 1;
  const feature = resume
    ? `<section class="resume">
    ${cover(book)}
    <div class="book-info"><div class="eyebrow">正在读 · 第 ${page + 1} 章</div>
      <h1 lang="en">${book.title}</h1><p>${book.author}</p>
      ${action('read', '继续阅读', book.id, 'primary')}
    </div>
    <div class="excerpt" lang="en"><div>${chapterTitle(page)}</div><blockquote>“${splitAt ? passage.slice(0, splitAt) : passage}<span class="continuation">${splitAt ? passage.slice(splitAt) : ''}</span>”</blockquote></div>
  </section>`
    : '';
  return (
    header('shelf') +
    `<main class="wrap">${feature}
    <div class="row shelf-title"><h2>${resume ? '我的藏书' : '我的书架'} <small>${count} 本</small></h2>
    <input id="search" type="search" aria-label="搜索书名或作者" placeholder="搜索书名或作者"></div>
    <section class="grid" id="books">${grid()}</section>
  </main>`
  );
}

function grid() {
  const matches = books
    .slice(0, count)
    .filter((book) => (book.title + ' ' + book.author).toLowerCase().includes(query.trim().toLowerCase()));
  return (
    matches
      .map((book) =>
        action(
          plan === 'B' ? 'book' : 'read',
          `${cover(book)}<strong lang="en">${book.title}</strong>${book.id === current ? '<small>正在读</small>' : ''}`,
          book.id,
          'book',
        ),
      )
      .join('') || '<p>没有找到这本书。</p>'
  );
}

let openedBook = 0;
function hub() {
  const book = books[openedBook];
  const owned = words.filter((entry) => entry.book === openedBook);
  const page = pages[openedBook] || 0;
  return (
    header('shelf') +
    `<main class="wrap">
    ${action('shelf', '返回书架', '', 'back')}
    <section class="hub">${cover(book)}<div>
    <h1 lang="en">${book.title}</h1><p>${book.author}</p>
    <h3>第 ${page + 1} 章 · ${page ? chapters[page] : book.chapter}</h3>
    <blockquote>${page ? passages[page][0] : book.opening}</blockquote>
    <div class="bar">${action('read', '打开正文', book.id, 'primary')}
      ${action('bookWords', '本书收藏 · ' + owned.length, book.id, 'outline')}
      ${action('bookStudy', '学习本书新词', book.id, 'outline')}</div></div></section></main>`
  );
}

function importBook() {
  dialog(
    '模拟导入',
    `<p>选择样书即可打开正文。演示使用本地样书，不读取个人文件。</p>
    <div class="stack">${books
      .map((book) => action('add', book.title + (book.id < count ? ' · 已在书架' : ''), book.id, 'outline'))
      .join('')}</div>`,
  );
}

function filteredWords() {
  const filtered = words.filter((item) => source === 'all' || item.book === Number(source));
  return order === 'alpha' ? filtered.sort((a, b) => a.word.localeCompare(b.word)) : filtered;
}

function favorites() {
  const items = filteredWords();
  const item = items.find((value) => value.word === selected);
  const full = item && (compact.matches || detailMode === 'full');
  const list = items
    .map((entry) =>
      action(
        'detail',
        `<strong>${entry.word}</strong><span>${dictionary[entry.word][2][0]}</span>`,
        entry.word,
        entry === item ? 'word-row chosen' : 'word-row',
      ),
    )
    .join('');
  const controls =
    select(
      'source',
      '来源',
      [['all', '全部书籍'], ...books.slice(0, count).map((b) => [b.id, b.title])],
      source,
    ) +
    select(
      'order',
      '排序',
      [
        ['recent', '最近收藏'],
        ['alpha', '字母顺序'],
      ],
      order,
    );
  const body = !items.length
    ? `<div class="empty"><p>这里还没有收藏的词。</p>${action('shelf', '去书架', '', 'primary')}</div>`
    : `<div class="favorites ${full ? 'full' : item ? 'split' : ''}">
      ${full ? '' : `<div class="word-list">${list}</div>`}
      ${
        item
          ? `<section class="definition">
        ${action('closeDetail', full ? '返回词表' : '关闭详情')}
        <h2>${item.word}</h2>${meanings(item.word, true)}
        ${contextBlock(item.context, item.word, item.book)}</section>`
          : ''
      }
    </div>`;
  return (
    header('favorites') +
    `<main class="wrap">${fromBook && !full ? action('returnBook', '返回本书', '', 'back') : ''}
    <div class="row heading"><h1>${full ? '单词详情' : '我的收藏'}</h1>
    ${full ? '' : `<div class="filters">${controls}</div>`}</div>${body}</main>`
  );
}

const actions = {
  home,
  options,
  import: importBook,
  close: () => panel.close(),
  apply() {
    const next = Number(el('sample').value);
    readingMode = el('layout').value;
    lookupMode = el('dictionary').value;
    detailMode = el('details').value;
    if (next !== count) {
      changeCount(next);
      home();
    } else go(screen);
  },
  add(value) {
    const id = Number(value);
    if (id >= count) {
      [books[count], books[id]] = [books[id], books[count]];
      books.forEach((b, i) => {
        b.id = i;
      });
      current = count++;
    } else current = id;
    openedBook = current;
    go('read');
  },
  shelf() {
    query = '';
    fromBook = false;
    go('shelf');
  },
  book(value) {
    openedBook = Number(value);
    go('hub');
  },
  returnBook() {
    fromBook = false;
    go('hub');
  },
  bookWords(value) {
    fromBook = true;
    source = value;
    selected = '';
    go('favorites');
  },
  favorites() {
    if (fromBook) source = 'all';
    fromBook = false;
    selected = '';
    go('favorites');
  },
  detail(value) {
    listY = window.scrollY;
    selected = value;
    go('favorites');
    if (!compact.matches && detailMode === 'split') {
      window.scrollTo(0, listY);
      document.querySelector('.chosen').focus({ preventScroll: true });
    }
  },
  closeDetail() {
    const last = selected;
    selected = '';
    go('favorites');
    window.scrollTo(0, listY);
    document.querySelector('.word-row[data-value="' + last + '"]')?.focus({ preventScroll: true });
  },
  translate(value, button) {
    const result = button.nextElementSibling;
    result.hidden = !result.hidden;
    button.textContent = result.hidden ? '查看译文' : '收起译文';
    positionLookup();
  },
};

app.addEventListener('input', (event) => {
  if (event.target.id === 'search') {
    query = event.target.value;
    el('books').innerHTML = grid();
  }
});
app.addEventListener('change', (event) => {
  const field = event.target;
  if (field.id === 'source' || field.id === 'order') {
    if (field.id === 'source') source = field.value;
    else order = field.value;
    selected = '';
    go('favorites');
    el(field.id).focus();
  }
});
document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!event.target.closest('#lookup,.term')) closeLookup(false);
  if (!button) return;
  if (button.dataset.plan) {
    plan = button.dataset.plan;
    home();
  } else if (button.dataset.act) actions[button.dataset.act](button.dataset.value, button);
});
el('options').onclick = options;
compact.addEventListener('change', () => {
  if (screen === 'favorites') go(screen);
});

// Reader, inline dictionary and selection recovery.
const lookup = el('lookup');
let target = null;
let activeWord = '';
let sentence = '';
let expanded = false;
let beforeLookup = 0;

function chapterTitle(page) {
  return page ? chapters[page] : books[current].chapter;
}

function paragraph(text) {
  return (
    '<p>' +
    text.replace(/[A-Za-z]+/g, (token) => {
      const word = token.toLowerCase();
      if (!Object.hasOwn(dictionary, word) && word !== 'blackbird') return token;
      return action('lookup', token, word, 'term');
    }) +
    '</p>'
  );
}

function reader() {
  const page = pages[current] || 0;
  const book = books[current];
  const text = page ? passages[page] : [book.opening, ...passages[page]];
  return `<div class="reading">
    <header class="wrap row">
      ${action('leaveReader', plan === 'B' ? '返回本书' : '返回书架')}
      <strong>${book.title}</strong>
      <div class="bar">${action('toc', '目录')}${action('format', '排版')}</div>
    </header>
    <main class="page">
      <div class="eyebrow">第 ${page + 1} 章 · 试读片段</div>
      <h1 lang="en">${chapterTitle(page)}</h1>
      <article class="prose ${readingMode}" lang="en" style="--size:${size}px">${text.map(paragraph).join('')}</article>
      <footer class="row">
        <button data-act="turn" data-value="-1" ${page === 0 ? 'disabled' : ''}>上一页</button>
        <small>${page + 1} / 3　点下划线单词查词</small>
        <button data-act="turn" data-value="1" ${page === 2 ? 'disabled' : ''}>下一页</button>
      </footer>
    </main></div>`;
}

function meanings(word, all) {
  const [ipa, pos, senses] = dictionary[word];
  return `<p class="ipa">/${ipa}/　${pos}</p>
     <ol>${senses
       .slice(0, all ? senses.length : 3)
       .map((s) => `<li>${s}</li>`)
       .join('')}</ol>
     ${!all && senses.length > 3 ? action('expand', '更多释义（' + (senses.length - 3) + '）', '', 'link') : ''}`;
}

function contextBlock(text, word, id) {
  const highlighted = text.replace(new RegExp('\\b' + word + '\\b', 'i'), '<mark>$&</mark>');
  return `<div class="context"><small>${books[id].title} · 演示原文</small>
    <p lang="en">${highlighted}</p>
    ${
      translations.has(text)
        ? action('translate', '查看译文', '', 'link') + `<p hidden>${translations.get(text)}</p>`
        : ''
    }</div>`;
}

function closeLookup(restore = true) {
  if (!target) return;
  target.classList.remove('picked');
  if (restore) target.focus({ preventScroll: true });
  target = null;
  lookup.hidden = true;
  lookup.replaceChildren();
  app.style.paddingBottom = '';
  if (restore) window.scrollTo(0, beforeLookup);
}

function positionLookup() {
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const mode = lookupMode === 'auto' ? (phone.matches ? 'bottom' : 'float') : lookupMode;
  const side = mode === 'side' && !phone.matches;
  lookup.className = side ? 'side' : mode === 'float' ? 'float' : 'bottom';
  lookup.style.cssText = '';
  if (side) {
    if (rect.right > innerWidth - lookup.offsetWidth - 12) lookup.classList.add('left');
    return;
  }
  const topSpace = rect.top - 20;
  const bottomSpace = innerHeight - rect.bottom - 20;
  if (lookup.classList.contains('bottom')) {
    if (rect.bottom > innerHeight - lookup.offsetHeight - 8) {
      const shift = rect.bottom - innerHeight + lookup.offsetHeight + 12;
      app.style.paddingBottom = lookup.offsetHeight + 'px';
      window.scrollBy(0, shift);
    }
    return;
  }
  const above = topSpace > bottomSpace && bottomSpace < lookup.offsetHeight;
  const available = above ? topSpace : bottomSpace;
  lookup.style.maxHeight = Math.max(120, available) + 'px';
  const left = rect.left + (rect.width - lookup.offsetWidth) / 2;
  lookup.style.left =
    Math.max(10, Math.min(left, document.documentElement.clientWidth - lookup.offsetWidth - 10)) + 'px';
  lookup.style.top = (above ? rect.top - lookup.offsetHeight - 9 : rect.bottom + 9) + 'px';
}

function showLookup() {
  const saved = words.some((item) => item.word === activeWord);
  const found = Object.hasOwn(dictionary, activeWord);
  lookup.innerHTML = `<div class="row"><h2>${activeWord}</h2>${action('dismiss', '关闭')}</div>
    ${found ? meanings(activeWord, expanded) : '<p>演示词典未收录</p>' + action('explain', 'AI 解释这个词', '', 'link')}
    ${contextBlock(sentence, activeWord, current)}
    ${found ? action('saveWord', saved ? '已收藏 · 回到正文' : '收藏单词', '', 'primary') : ''}`;
  lookup.hidden = false;
  lookup.scrollTop = 0;
  positionLookup();
}

Object.assign(actions, {
  read(value) {
    current = Number(value);
    openedBook = current;
    go('read');
  },
  leaveReader() {
    query = '';
    go(plan === 'B' ? 'hub' : 'shelf');
  },
  turn(value) {
    pages[current] = (pages[current] || 0) + Number(value);
    go('read');
  },
  toc() {
    dialog(
      '目录',
      `<div class="stack">${chapters
        .map((_, index) =>
          action(
            'chapter',
            `${index + 1}　${chapterTitle(index)}`,
            index,
            index === (pages[current] || 0) ? 'chosen' : '',
          ),
        )
        .join('')}</div>`,
    );
    panel.classList.add('toc');
  },
  chapter(value) {
    pages[current] = Number(value);
    go('read');
  },
  format() {
    dialog(
      '阅读排版',
      `${select(
        'columns',
        '宽屏布局',
        [
          ['pair', '双栏'],
          ['single', '宽单栏'],
        ],
        readingMode,
      )}
      ${select(
        'size',
        '正文字号',
        [18, 20, 22, 24].map((n) => [n, n + ' px']),
        size,
      )}
      <p>窄屏自动改为单栏。</p>${action('updateFormat', '应用', '', 'primary')}`,
    );
  },
  updateFormat() {
    readingMode = el('columns').value;
    size = Number(el('size').value);
    go('read');
  },
  lookup(value, button) {
    closeLookup(false);
    target = button;
    beforeLookup = window.scrollY;
    sentence = target.closest('p').textContent;
    target.classList.add('picked');
    activeWord = value;
    expanded = false;
    showLookup();
    lookup.querySelector('button').focus({ preventScroll: true });
  },
  expand() {
    expanded = true;
    showLookup();
    lookup.querySelector('button').focus({ preventScroll: true });
  },
  dismiss() {
    closeLookup();
  },
  saveWord() {
    if (!words.some((item) => item.word === activeWord)) {
      words.unshift({ word: activeWord, book: current, context: sentence, due: false, stage: 0 });
      notify('已收藏 ' + activeWord + ' 和原文');
    }
    closeLookup();
  },
  explain(value, button) {
    button.replaceWith('千问 AI 释义 · 仅供参考（演示）　这里指一只乌鸫。');
    positionLookup();
  },
});

panel.onclose = () => panel.classList.remove('toc');
window.addEventListener('resize', positionLookup);
window.addEventListener('scroll', () => {
  if (!target) return;
  const rect = target.getBoundingClientRect();
  if (rect.top < 0 || rect.bottom > innerHeight) closeLookup(false);
  else if (lookup.classList.contains('float')) positionLookup();
});
document.addEventListener('keydown', (event) => {
  if (!target) return;
  if (event.key === 'Escape') closeLookup();
  if (event.key === 'Tab' && lookup.contains(document.activeElement)) {
    const buttons = lookup.querySelectorAll('button');
    const boundary = event.shiftKey ? buttons[0] : buttons[buttons.length - 1];
    if (document.activeElement === boundary) {
      event.preventDefault();
      closeLookup();
    }
  }
});

// Simulated study sessions. Only submitting advances a stage.
let scope = [];
let sessions = {};
let kind = 'new';
let finished = 0;

function resetStudy() {
  scope = [];
  sessions = {};
  finished = 0;
  kind = 'new';
}

function pending(type, ids = []) {
  return words.filter(
    (item) =>
      !item.done && (type === 'due' ? item.due : !item.due && (ids.length === 0 || ids.includes(item.book))),
  );
}

function scopeName() {
  if (!scope.length) return '全部书籍';
  return scope.length === 1 ? books[scope[0]].title : scope.length + ' 本书';
}

function learn() {
  const entries = [
    ['new', '新词学习'],
    ['due', '到期复习'],
  ];
  return (
    header('learn') +
    `<main class="wrap study-home">
    ${fromBook ? action('returnBook', '返回本书', '', 'back') : ''}<h1>单词学习</h1>
    ${entries
      .map(([type, title]) => {
        const total = pending(type, type === 'new' ? scope : []).length;
        const label = sessions[type] ? '继续练习' : type === 'new' ? '开始学习' : '开始复习';
        return `<section class="row task"><div><h2>${title} · ${total} 词</h2>
        ${type === 'new' ? action('pick', scopeName() + ' · 切换书籍', '', 'link') : '<p>全部书籍 · 已到期</p>'}</div>
        ${total ? action('start', label, type, 'primary') : '<span>暂无任务</span>'}</section>`;
      })
      .join('')}
    <small>练习使用模拟进度，刷新后恢复初始数据。</small></main>`
  );
}

function newSession(type, ids) {
  const queue = pending(type, ids).slice(0, 10);
  if (!queue.length) return null;
  return { queue, total: queue.length, answer: null };
}

function chooseScope(ids) {
  const next = newSession('new', ids);
  if (!next) {
    el('scopeError').textContent = '这个范围暂时没有新词，请选择其他书籍。';
    return;
  }
  scope = ids;
  if (sessions.new) sessions.new = next;
  go(screen);
}

function choices(item) {
  const right = dictionary[item.word][2][0];
  const options = [
    right,
    ...Object.values(dictionary)
      .map((entry) => entry[2][0])
      .filter((text) => text !== right)
      .slice(0, 3),
  ];
  const shift = item.word.length % 4;
  return options.slice(shift).concat(options.slice(0, shift));
}

function exercise() {
  const session = sessions[kind];
  const item = session.queue[0];
  const stage = item.due ? 2 : item.stage;
  const revealed = session.answer !== null;
  const title = ['选择释义', '语境回忆', '自主回忆'][stage];
  const name = kind === 'new' ? '新词学习' : '到期复习';
  let body;
  if (revealed) {
    body = `<strong role="status">${session.answer ? (stage ? '认识 · 核对释义' : '回答正确') : '再记一次'}</strong>
      ${meanings(item.word, true)}${contextBlock(item.context, item.word, item.book)}
      <div class="bar">${stage && session.answer ? action('correct', '改为不认识') : ''}
      ${action('submit', '提交并继续', '', 'primary')}</div>`;
  } else if (stage === 0) {
    body = `<div class="stack">${choices(item)
      .map((text, index) => action('answer', text, index, 'outline'))
      .join('')}</div>`;
  } else {
    body = `${stage === 1 ? `<blockquote>${item.context.replace(new RegExp('\\b' + item.word + '\\b', 'i'), '<mark>$&</mark>')}</blockquote>` : '<p>回忆这个词的含义</p>'}
      <div class="bar">${action('recall', '不认识', 'no', 'outline')}${action('recall', '认识', 'yes', 'primary')}</div>`;
  }
  return `<main class="exercise">
    <div class="row">${action('learn', '暂停并返回')}<span>${name} · ${session.total - session.queue.length} / ${session.total} 词完成</span></div>
    ${kind === 'new' ? action('pick', scopeName() + ' · 切换书籍', '', 'link') : '<p>全部书籍</p>'}
    <div class="eyebrow">${title}</div>
    <h1 lang="en">${stage === 1 && !revealed ? 'In context' : item.word}</h1>
    ${body}</main>`;
}

function submit() {
  const session = sessions[kind];
  if (!session || session.answer === null) return;
  const item = session.queue.shift();
  if (!session.answer) item.stage = 0;
  else if (item.due || item.stage === 2) item.done = true;
  else item.stage++;
  if (!item.done) session.queue.push(item);
  session.answer = null;
  if (session.queue.length) go('exercise');
  else {
    finished = session.total;
    delete sessions[kind];
    go('summary');
  }
}

Object.assign(actions, {
  learn() {
    go('learn');
  },
  bookStudy(value) {
    fromBook = true;
    const id = Number(value);
    if (sessions.new) {
      go('learn');
      actions.pick(value);
    } else {
      scope = [id];
      go('learn');
    }
  },
  pick(value) {
    const initial = value === '' ? scope : [Number(value)];
    const items = books.slice(0, count);
    dialog(
      '选择新词来源',
      `<p>勾选一本或多本。全部取消表示全部书籍。</p>
      ${sessions.new ? '<p>切换后保留已提交进度，当前未提交作答会清除。</p>' : ''}
      ${items
        .map(
          (book) => `<label class="check"><input type="checkbox" value="${book.id}"
        ${initial.includes(book.id) ? 'checked' : ''}>${book.title} · ${pending('new', [book.id]).length} 词</label>`,
        )
        .join('')}
      <p id="scopeError" role="alert"></p>${action('scope', '确认范围', '', 'primary')}`,
    );
  },
  scope() {
    const ids = [...panel.querySelectorAll(':checked')].map((input) => Number(input.value));
    if (ids.join() === scope.join()) panel.close();
    else chooseScope(ids);
  },
  start(type) {
    kind = type;
    sessions[type] ??= newSession(type, type === 'new' ? scope : []);
    if (sessions[type]) go('exercise');
  },
  answer(value) {
    const item = sessions.new.queue[0];
    sessions.new.answer = choices(item)[Number(value)] === dictionary[item.word][2][0];
    go('exercise');
  },
  recall(value) {
    sessions[kind].answer = value === 'yes';
    go('exercise');
  },
  correct() {
    sessions[kind].answer = false;
    go('exercise');
  },
  submit,
});

const views = {
  shelf,
  hub,
  read: reader,
  favorites,
  learn,
  exercise,
  summary:
    () => `<main class="wrap empty"><h1>本组已完成</h1><p>${kind === 'new' ? '已学新词' : '已复习'} ${finished} 个</p>
    ${action('learn', '返回学习', '', 'primary')} ${action('shelf', '去书架', '', 'outline')}</main>`,
};
home();
