let selection = null;
const inkBranch = `<svg class="engraving" viewBox="0 0 206 115" fill="none" aria-hidden="true">
<g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
<path d="M4 104Q75 80 115 85T202 63M33 95Q66 90 83 77M60 89Q42 85 23 67M163 80Q184 61 189 43M173 76Q189 77 201 87" stroke-width="1.4"/>
<path d="M21 65Q33 63 45 83Q28 82 21 65M35 87Q27 78 7 85Q18 94 35 87M52 94Q41 110 22 109Q34 93 52 94M55 84Q38 65 50 46Q63 67 55 84M58 86Q57 68 75 61Q70 80 58 86M76 88Q60 111 47 111Q51 92 76 88M167 73Q163 55 174 48Q179 56 167 73M182 59Q175 46 197 31Q196 48 182 59M180 70Q186 54 204 56Q194 68 180 70M172 79Q180 96 198 99Q192 84 172 79" fill="currentColor" fill-opacity=".13"/>
<path d="M24 68L44 82M50 49L55 80M61 82L71 67M11 86L33 87M25 108L49 96M51 108L70 93M169 68L173 52M185 54L194 37M183 68L201 57M177 82L195 97"/>
<g fill="currentColor"><circle cx="22" cy="59" r="2.6"/><circle cx="15" cy="66" r="2.1"/><circle cx="182" cy="89" r="2"/><circle cx="149" cy="89" r="2.4"/></g>
<path d="M100 71L99 84L91 85M107 72L111 84L103 86M97 83L102 86M109 84L114 85" stroke-width="1.6"/>
<path d="M82 30Q86 13 102 17Q115 18 119 32Q138 40 146 54L178 69L165 70L133 61Q120 79 100 73Q76 66 82 30Z" fill="var(--paper)" stroke-width="1.55"/>
<path d="M82 30L69 31L82 35ZM84 29Q94 9 111 21Q118 26 119 34Q134 37 148 55L173 68L146 61L124 53Q113 35 100 32L94 26Z" fill="currentColor"/>
<path d="M83 33Q93 22 101 34Q87 49 99 67Q78 57 83 33Z" fill="#bc7845" stroke="none" opacity=".85"/>
<path d="M99 38Q108 21 142 54L166 68Q129 64 110 56Q96 49 99 38Z" fill="var(--paper)"/>
<path d="M102 37Q114 25 139 54L153 63Q129 57 112 52Q98 46 102 37Z" fill="currentColor"/>
<path d="M108 40Q116 48 144 58M118 41L139 54M104 39Q111 33 120 39M106 46L121 52" stroke="var(--paper)" stroke-width=".8"/>
<circle cx="92" cy="26" r="2.6" fill="currentColor" stroke="var(--paper)"/><circle cx="91.5" cy="25.5" r=".7" stroke="none" fill="white"/>
<path d="M94 65L100 69M101 66L105 70M106 64L110 69M110 64L114 68M115 64L118 67M119 63L122 66M123 63L125 65"/>
</g></svg>`;
const pageIndex = () => state.positions[bookId];
const lines = () => chapterAt(bookId, pageIndex())[1];

// The two fixed legacy widths remain selectable in this prototype.
function measure(width) {
  return width === 'auto' ? 'clamp(720px, 600px + 15vw, 860px)' : width + 'px';
}
function reader() {
  const b = books[bookId],
    page = pageIndex(),
    p = state.prefs,
    chapter = chapterBase[bookId] + page;

  return `<header class="bookbar">
 <div class="book-id">${btn('go', icon('ArrowLeft', 18) + '书架', 'back', 'shelf')}<span class="separator"></span>${cover(bookId)}<h1 title="${b.title}" lang="en">${b.title}</h1></div>
 <div class="chapter" lang="en"><span class="chapter-index">Chapter ${bookId ? chapter : ['VII', 'VIII', 'IX'][page]}</span><span class="chapter-title" title="${chapterAt(bookId, page)[0]}">${chapterAt(bookId, page)[0]}</span></div>
 <div class="row book-tools">${btn('toc', icon('contents', 19) + '<span>目录</span>', '', '', '章节目录')}${btn('prefs', icon('text', 21) + '<span>阅读设置</span>', '', '', '阅读设置')}${scenarioButton(true)}</div>
 </header>
 <article class="paper" style="--type:'${p.font}';--size:${p.size}px;--leading:${p.leading};--paragraph:${p.paragraph}em;--measure:${measure(p.width)}">
 <div class="prose" lang="en" tabindex="0" aria-label="试读正文，Enter 开始查词"><div class="typeset"></div></div>
 <footer class="turnbar">
 ${btn('turn', icon('ChevronLeft', 19), '', -1, '上一页')}
 <div aria-live="polite" class="position"><span class="counter"></span><span class="ratio"></span></div>
 ${btn('turn', icon('ChevronRight', 19), '', 1, '下一页')}
 </footer>
 </article>`;
}
function setPrefs() {
  const p = state.prefs;
  const row = (label, key, values) =>
    `<fieldset><legend>${label}</legend><div class="row">${values.map(([v, t]) => chip(t, 'pref', key + ':' + v, p[key] === v)).join('')}</div></fieldset>`;
  modal(
    '阅读设置',
    row('字体', 'font', [
      ['Georgia', 'Georgia'],
      ['Palatino Linotype', 'Palatino'],
      ['Arial', 'Arial'],
    ]) +
      row('字号', 'size', [
        [18, '18'],
        [20, '20'],
        [22, '22'],
        [24, '24'],
      ]) +
      row('行距', 'leading', [
        [1.6, '紧凑'],
        [1.8, '标准'],
        [2, '宽松'],
      ]) +
      row('段距', 'paragraph', [
        [0.6, '紧凑'],
        [1, '标准'],
        [1.4, '宽松'],
      ]) +
      row('正文宽度', 'width', [
        [660, '紧凑'],
        [720, '标准'],
        ['auto', '自适应'],
        [940, '宽屏'],
      ]) +
      row('背景', 'theme', [
        ['white', '清白'],
        ['warm', '暖纸'],
        ['dark', '夜读'],
      ]) +
      `<div class="between"><small>本页自动保存阅读偏好</small>${btn('pref', '恢复默认排版', 'reset-type', 'default')}</div>`,
    'prefs',
  );
}
function hideLookup() {
  if (!selection) return;
  halt();
  lookup.hidden = true;
  lookup.replaceChildren();
  selection = null;
  document.querySelectorAll('.marked').forEach((el) => el.classList.remove('marked'));
}
function lineLookup(el) {
  const index = +el.dataset.sentence;
  const [sentence, zh] = lines()[index],
    surface = el.textContent,
    w = lookupWord(surface);
  const example = savedExample(bookId, sentence, surface, +el.dataset.at, zh);
  openLookup({ el, w, example, surface });
}
function normalizePhrase(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/^[“”.,!?\s]+|[“”.,!?\s]+$/g, '');
}
function selectRange() {
  const s = getSelection();
  if (
    !s.rangeCount ||
    s.isCollapsed ||
    !$('.prose')?.contains(s.anchorNode) ||
    !$('.prose').contains(s.focusNode)
  )
    return false;
  const range = s.getRangeAt(0),
    tokens = [...document.querySelectorAll('.token')].filter((el) => range.intersectsNode(el));
  if (!tokens.length) return false;
  const phrase = s.toString().trim().replace(/\s+/g, ' ');
  if (tokens.length === 1) {
    s.removeAllRanges();
    lineLookup(tokens[0]);
    return true;
  }
  const normalized = normalizePhrase(phrase);
  const matching = lines().filter(([t]) => normalized.includes(normalizePhrase(t)));
  const zh =
    phraseBook[normalized] ||
    (matching.length && normalizePhrase(matching.map((r) => r[0]).join(' ')) === normalized
      ? matching.map((r) => r[1]).join('')
      : '');
  s.removeAllRanges();
  openLookup({ el: tokens[0], tokens, phrase, zh });
  return true;
}
function openLookup(item) {
  hideLookup();
  selection = item;
  for (const token of item.tokens || [item.el]) token.classList.add('marked');
  const { w, surface, example, phrase, zh } = item;
  const unknown = surface === 'Wetherwick' && !books[bookId].chapters;
  const head = phrase ? '选区翻译' : w?.word || surface;
  const title = `<div class="lookup-top between"><div class="row"><h2 lang="${phrase ? 'zh' : 'en'}">${head}</h2>${w ? sound(w) : ''}</div><div class="row">${w ? saveButton(w.id) : ''}${small('dismiss', 'X', '关闭查词')}</div></div>`;
  const meta = w
    ? `<div class="phonetic">${w.ipa ? '/' + w.ipa + '/' : ''} ${w.word !== surface.toLowerCase() ? '<small>原文词形 ' + surface + '</small>' : ''}</div>`
    : '';
  const explain = unknown
    ? `<p>词典暂未收录这个词。</p>${btn('explain', 'AI 解释这个词', 'outline')}`
    : '<p>体验词库中暂无释义，可试试翻译原句。</p>';
  const candidates =
    surface?.toLowerCase() === 'leaves'
      ? '<div class="row candidates">' +
        ['leaf', 'leave'].map((key) => chip(key, 'candidate', key, key === w.word)).join('') +
        '</div>'
      : '';
  const body = phrase
    ? `<section class="context"><p class="passage" lang="en">${escapeText(phrase)}</p>${translationUI(zh, null, '翻译选区')}</section>`
    : meta + candidates + (w ? definitions(w) : explain) + exampleBlock(example, '原文语境');
  lookup.innerHTML = title + `<div class="lookup-scroll">${body}</div>`;
  lookup.hidden = false;
  positionLookup();
}
function saveButton(id) {
  return btn(
    'save',
    icon('Bookmark', 17) + (saved(id) ? '已收藏' : '收藏'),
    'save',
    id,
    '',
    `aria-pressed="${!!saved(id)}"`,
  );
}

function positionLookup() {
  lookup.className = 'near-lookup';
  lookup.style.cssText = '';
  // Keep the selected word clear of the card. Let long entries scroll inside it.
  const first = selection.el.getBoundingClientRect();
  const last = selection.tokens?.at(-1)?.getBoundingClientRect() || first;
  const gap = 12,
    edge = 9;
  const below = innerHeight - last.bottom - gap - edge,
    above = first.top - gap - edge;
  const up = below < Math.min(400, lookup.scrollHeight + 44) && above > below;
  const anchor = up ? first : last;
  const room = up ? above : below;
  const width = lookup.offsetWidth;
  const center = anchor.left + anchor.width / 2;
  const left = Math.max(edge, Math.min(innerWidth - width - edge, center - width * 0.4));
  lookup.style.left = left + 'px';
  lookup.style.maxHeight = Math.max(128, Math.min(520, room)) + 'px';
  const height = lookup.offsetHeight;
  const y = up ? anchor.top - gap - height : anchor.bottom + gap;
  lookup.style.top = Math.max(edge, Math.min(y, innerHeight - edge - height)) + 'px';
  lookup.style.setProperty('--pointer', Math.max(20, Math.min(width - 20, center - left)) + 'px');
  lookup.classList.toggle('above', up);
  if (up) lookup.style.maxHeight = height + 'px';
}
const readerActions = {
  turn(v) {
    turnSheet(+v);
  },
  candidate(v) {
    const w = wordMap.get(v);
    if (!w || !selection) return;
    halt();
    selection.w = w;
    const head = lookup.querySelector('h2');
    head.textContent = w.word;
    lookup.querySelector('.listen').outerHTML = sound(w);
    lookup.querySelector('.save').outerHTML = saveButton(w.id);
    lookup.querySelector('.phonetic').innerHTML =
      (w.ipa ? '/' + w.ipa + '/' : '') + ' <small>原文词形 ' + selection.surface + '</small>';
    lookup
      .querySelectorAll('.chip')
      .forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.value === v)));
    lookup.querySelector('.defs').outerHTML = definitions(w);
  },
  page(v) {
    showChapter(+v);
  },
  toc() {
    modal(
      '章节目录',
      `<div class="toc-book" lang="en"><div><strong>${books[bookId].title}</strong><p>${books[bookId].author}</p></div>${bookId === 0 ? inkBranch : ''}</div><small>${books[bookId].chapters ? 'EPUB 正文 · ' + chapterCount(bookId) + ' 章' : '试读章节'}</small><div class="toc">${Array.from(
        { length: chapterCount(bookId) },
        (_, i) => i,
      )
        .map((i) =>
          btn(
            'page',
            `<span>第 ${chapterBase[bookId] + i} 章</span><strong>${chapterAt(bookId, i)[0]}</strong>` +
              (pageIndex() === i ? icon('BookOpen') : ''),
            '',
            i,
            '',
            pageIndex() === i ? 'aria-current="page"' : '',
          ),
        )
        .join('')}</div>`,
    );
  },
  prefs: setPrefs,
  pref(v) {
    if (v === 'default') {
      state.prefs = { ...readingDefaults(), theme: state.prefs.theme };
    } else {
      const [key, value] = v.split(':');
      state.prefs[key] = Number(value) || value;
    }
    commit();
    const paper = $('.paper'),
      p = state.prefs;
    document.body.dataset.theme = p.theme;
    for (const [key, v] of Object.entries({
      type: "'" + p.font + "'",
      size: p.size + 'px',
      leading: p.leading,
      paragraph: p.paragraph + 'em',
      measure: measure(p.width),
    }))
      paper.style.setProperty('--' + key, v);
    paginate();
    setPrefs();
    panel.querySelector(`[data-value="${v}"]`).focus({ preventScroll: true });
  },
  dismiss: hideLookup,
  save(v, b) {
    const id = +v;
    if (saved(id)) removeSaved(id);
    else {
      const ex = { ...selection.example };
      if (ex.zh && lookup.querySelector('.translated[data-ready]'))
        ex.translation = { text: ex.zh, provider: 'sample' };
      state.saved.unshift({ id, examples: [ex] });
      resetList();
    }
    commit();
    b.outerHTML = saveButton(id);
    lookup.querySelector('.save').focus({ preventScroll: true });
  },
  explain(v, b) {
    b.outerHTML =
      '<div class="ai"><strong>千问 AI 释义 · 仅供参考（模拟）</strong><p>这里像是刻在石头上的专有名称，可能指一处地名。仅凭这一句无法确定。</p></div>';
  },
};
function readerKeys(e) {
  if (e.key === 'Escape') {
    if (selection) {
      hideLookup();
      $('.prose')?.focus({ preventScroll: true });
    }
    return;
  }
  if (
    e.target.closest('.prose') &&
    (e.key === 'Enter' || (selection && ['ArrowLeft', 'ArrowRight'].includes(e.key)))
  ) {
    e.preventDefault();
    const tokens = [...document.querySelectorAll('.token')],
      i = tokens.indexOf(selection?.el);
    lineLookup(tokens[Math.max(0, i + (e.key === 'ArrowLeft' ? -1 : 1))] || tokens[0]);
    return;
  }
  if (!selection && ['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.key)) {
    e.preventDefault();
    turnSheet(['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 1);
  }
}
document.addEventListener(
  'click',
  (e) => {
    if (view !== 'read' || e.target.closest('#lookup,dialog') || gallery.open) return;
    if (e.target.closest('.prose') && selectRange()) {
      e.stopImmediatePropagation();
      return;
    }
    if (e.target.matches('.token')) lineLookup(e.target);
    else if (!selection && e.target.matches('.paper')) {
      const area = $('.prose').getBoundingClientRect();
      if (e.clientY >= area.top && e.clientY <= area.bottom) {
        if (e.clientX < area.left) turnSheet(-1);
        if (e.clientX > area.right) turnSheet(1);
      }
    } else hideLookup();
  },
  true,
);
document.addEventListener(
  'touchend',
  () => {
    if (view === 'read')
      setTimeout(() => {
        if (view === 'read') selectRange();
      }, 120);
  },
  { passive: true },
);
document.addEventListener('pointerup', (e) => {
  if (view === 'read' && e.pointerType === 'mouse' && e.target.closest('.prose'))
    setTimeout(() => {
      if (view === 'read') selectRange();
    }, 30);
});
