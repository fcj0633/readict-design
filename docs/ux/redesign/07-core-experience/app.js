const $ = (s) => document.querySelector(s);
const main = $('#main'),
  panel = $('#popup'),
  entry = $('#entry'),
  lookup = $('#lookup'),
  nav = $('#nav');
const storage = 'readict-07-08-v1';
let state = initialState();
try {
  state = JSON.parse(sessionStorage.getItem(storage)) || state;
} catch {}
function commit() {
  try {
    sessionStorage.setItem(storage, JSON.stringify(state));
  } catch {}
}
const escapeText = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
Object.assign(glyphs, {
  contents: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.3M3 12h.3M3 18h.3" stroke-width="2.2"/>',
  expand: '<path d="M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5"/>',
  reduce: '<path d="M8 3v5H3M21 8h-5V3M3 16h5v5M21 16h-5v5"/>',
  dock: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/>',
  float:
    '<rect x="2" y="4" width="14" height="12" rx="2"/><rect x="9" y="10" width="13" height="10" rx="2" fill="var(--paper)"/>',
  translate: '<path d="M3 6h12M9 3v3M13 6c-1 5-5 9-10 11M5 10c1 2 3 4 6 5M12 21l5-12 5 12M14 17h6"/>',
  text: '<path d="M2 19 8 4l6 15M4 14h8M15 19l3.5-9L22 19M16 16h5"/>',
});
const icon = (name, size = 19) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
const btn = (action, content, cls = '', value = '', label = '', extra = '') =>
  `<button type="button" class="${cls}" data-act="${action}" data-value="${value}" ${label ? 'aria-label="' + label + '" title="' + label + '"' : ''} ${extra}>${content}</button>`;
const small = (action, name, label, v = '', cls = '') => btn(action, icon(name), 'icon ' + cls, v, label);
const cover = (id) => `<img class="cover" src="${books[id].src}" alt="">`;
const sound = (w) => small('sound', 'Volume2', '播放 ' + w.word + ' 发音', w.id, 'listen');
const saved = (id) => state.saved.find((r) => r.id === id);

const chip = (text, action, value, active) =>
  btn(action, text, 'chip', value, '', `aria-pressed="${active}"`);
let view,
  bookId = 0,
  voice = null,
  timer,
  focusMode = false;
function toast(message) {
  const n = $('#notice');
  n.textContent = message;
  n.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (n.hidden = true), 2200);
}
function halt() {
  if (voice) {
    voice.pause?.();
    voice = null;
    window.speechSynthesis?.cancel();
  }
  document.querySelectorAll('[data-playing]').forEach((b) => {
    delete b.dataset.playing;
    b.innerHTML = icon('Volume2');
    b.setAttribute('aria-label', b.title);
  });
}
function speak(id) {
  const was = voice?.word === id;
  halt();
  if (was) return;
  const w = samples[id],
    local = id < seedCount || w.ipa;
  const english =
    !local && window.speechSynthesis?.getVoices().find((v) => v.localService && v.lang.startsWith('en'));
  if (!local && !english) {
    toast('浏览器未提供英文发音');
    return;
  }
  const audio = local
    ? new Audio((id < seedCount ? '../06-visual-directions/round-03/speech/' : 'speech/') + w.word + '.wav')
    : new SpeechSynthesisUtterance(w.word);
  voice = audio;
  audio.word = id;
  document.querySelectorAll(`[data-act=sound][data-value="${id}"]`).forEach((b) => {
    b.dataset.playing = '1';
    b.innerHTML = icon('Square', 14);
    b.setAttribute('aria-label', '停止发音');
  });
  audio.onend = audio.onended = () => {
    if (voice === audio) halt();
  };
  audio.onerror = () => {
    if (voice === audio) {
      halt();
      toast('发音暂不可用');
    }
  };
  if (local) audio.play().catch(audio.onerror);
  else {
    audio.voice = english;
    audio.lang = english.lang;
    speechSynthesis.speak(audio);
  }
}
function modal(title, html, cls = '') {
  panel.className = cls;
  panel.innerHTML = `<header class="between"><h2 id="dialogTitle">${title}</h2>${small('close', 'X', '关闭')}</header>${html}`;
  if (!panel.open) panel.showModal();
}
function menu() {
  const tabs = [
    ['shelf', 'LibraryBig', '书架'],
    ['favorites', 'Bookmark', '收藏'],
    ['learn', 'GraduationCap', '学习'],
  ];
  return `<div class="wrap bar"><div class="logo">${icon('BookOpen', 30)}Readict</div><nav>${tabs.map(([id, i, n]) => btn('go', icon(i, 20) + n + (id === 'learn' && pending('due').length ? '<i class="dot" aria-label="有待复习词"></i>' : ''), 'tab', id, '', view === id ? 'aria-current="page"' : '')).join('')}</nav><div class="tools">${small('help', 'CircleHelp', '体验说明')}${small('settings', 'SlidersHorizontal', '演示设置')}</div></div>`;
}
function shelf() {
  const [id, ...recent] = state.recent,
    b = books[id];
  return `<section class="reading-now"><div class="current-book">${btn('read', cover(id), 'current-cover', id, '继续阅读')}<div class="current-text">
<div class="now-label">${icon('BookOpen')}正在阅读</div><h2 lang="en">${b.title}</h2><p class="author">${b.author}</p>
<div class="book-progress"><span>第 ${chapterBase[id] + state.positions[id]} 章</span><progress max="100" value="${progressBase[id] + state.positions[id]}"></progress><b>${progressBase[id] + state.positions[id]}%</b></div>
${btn('read', '继续阅读' + icon('ArrowRight'), 'primary', id)}</div></div>
<div class="recents"><h3>最近读过</h3>${recent
    .slice(0, 2)
    .map((j) =>
      btn(
        'read',
        cover(j) +
          `<span><strong>${books[j].title}</strong><small>已读 ${progressBase[j] + state.positions[j]}%</small></span>` +
          icon('ChevronRight'),
        'recent-item',
        j,
      ),
    )
    .join('')}</div></section>
<div class="pagehead between shelf-heading"><h1>我的书架</h1><div class="row shelf-tools"><label class="find-book">${icon('Search')}<input id="find" type="search" aria-label="搜索书名或作者" placeholder="搜索书名或作者"></label></div></div>
<div class="shelf" id="volumes">${[...new Set([...state.recent, ...books.map((b) => b.id)])].map((j) => btn('read', cover(j) + `<span lang="en">${books[j].title}</span>`, 'volume', j)).join('')}<p id="no-book" hidden>没有找到这本书</p></div>`;
}
function render() {
  halt();
  panel.close();
  entry.close();
  hideLookup();
  $('#notice').hidden = true;
  document.body.dataset.theme = view === 'read' ? state.prefs.theme : '';
  document.body.className = view === 'read' ? 'reader ' + (focusMode ? 'zen' : '') : '';
  nav.hidden = !['shelf', 'favorites', 'learn'].includes(view);
  nav.innerHTML = nav.hidden ? '' : menu();
  main.className = nav.hidden ? (view === 'read' ? 'folio' : 'focus-page') : 'wrap';
  main.innerHTML = { shelf, read: reader, favorites: library, learn: studyHome, quiz, finish: summary }[
    view
  ]();
  window.scrollTo(0, 0);
  if (view === 'favorites') bindList();
  const h = main.querySelector('h1');
  if (h) {
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
  commit();
}
function loadRoute() {
  const hash = location.hash.slice(1);
  bookId = state.recent[0];
  view = ['shelf', 'learn', 'favorites'].includes(hash) ? hash : 'read';
  render();
  if (view === 'read') window.scrollTo(0, state.readOffset?.[bookId] || 0);
}
function go(page, replace = false) {
  if (view === 'read') {
    state.readOffset ??= {};
    state.readOffset[bookId] = scrollY;
  }
  if (view === 'favorites') listScroll = $('#list').scrollTop;
  if (page !== 'read') focusMode = false;
  if (location.hash !== '#' + page) history[replace ? 'replaceState' : 'pushState'](null, '', '#' + page);
  loadRoute();
}
function onPop() {
  if (location.hash === '#float' || location.hash === '#dock') {
    location.reload();
    return;
  }
  if (entry.open && location.hash === '#favorites') {
    closeDetail();
    return;
  }
  loadRoute();
  if (location.hash.startsWith('#word-')) {
    view = 'favorites';
    render();
    openDetail(+location.hash.slice(6), false);
  }
}
const actions = {
  ...readerActions,
  ...favoriteActions,
  ...studyActions,
  go(v) {
    go(v);
  },
  read(v) {
    state.recent = [+v, ...state.recent.filter((id) => id !== +v)];
    go('read');
  },
  sound(v) {
    speak(+v);
  },
  close() {
    panel.close();
  },
  help() {
    modal(
      '体验说明',
      `<p>《秘密花园》提供三段原创试读，点任意英文词查释义，拖选短语可试翻译。目录、阅读设置与专注模式在右上方。</p><p>查词试试 silence、light、Wetherwick。按 Esc 关闭浮层，左右键翻页或换词。学习可按 A–D 选择，Enter 提交，Esc 暂停。</p><p>数据仅用于设计体验。示例段落、词义和译文均为本地样本。其余五本书提供单页片段。</p>`,
    );
  },
  settings() {
    modal(
      '演示设置',
      `<label class="between setting">学习时自动发音<input id="auto" type="checkbox" ${state.auto ? 'checked' : ''}></label><label class="between setting">模拟下一次翻译失败<input id="fail" type="checkbox" ${state.fail ? 'checked' : ''}></label><label class="between setting">模拟学习统计待核对<input id="uncertain" type="checkbox" ${state.uncertain ? 'checked' : ''}></label><p>进度仅保存在当前标签页。恢复样本会清除本次练习与新增收藏。</p>${btn('reset', '恢复初始样本', 'outline')}`,
    );
  },
  reset() {
    state = initialState();
    resetList();
    go('read', true);
    toast('已恢复初始样本');
  },
};
window.addEventListener('popstate', onPop);
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (b && !b.disabled) actions[b.dataset.act](b.dataset.value, b);
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'find' || el.id === 'query') {
    const items = document.querySelectorAll(el.id === 'find' ? '.volume' : '.pick-row[data-book]');
    let count = 0;
    items.forEach((row) => {
      const b = books[row.dataset.book ?? row.dataset.value];
      row.hidden = !(b.title + ' ' + b.author).toLowerCase().includes(el.value.trim().toLowerCase());
      if (!row.hidden) count++;
    });
    $(el.id === 'find' ? '#no-book' : '#none').hidden = count !== 0;
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (['auto', 'fail', 'uncertain'].includes(el.id)) {
    state[el.id] = el.checked;
    commit();
  }
  if (el.closest('.pick-list')) updateDraft(el);
  if (el.id === 'source' || el.id === 'order') filterList(el);
});
panel.addEventListener('close', () => {
  if (!panel.open && view === 'learn' && panel.querySelector('#uncertain')) render();
});
document.addEventListener('keydown', (e) => {
  if (panel.open || e.ctrlKey || e.altKey || e.metaKey || e.target.matches('input,select,textarea')) return;
  if (entry.open) detailKeys(e);
  else if (view === 'read') readerKeys(e);
  else if (view === 'quiz') quizKeys(e);
});
history.scrollRestoration = 'manual';
if (['#float', '#dock'].includes(location.hash)) {
  state.prefs.mode = location.hash.slice(1);
  state.recent = [0, ...state.recent.filter((id) => id !== 0)];
  state.positions[0] = 1;
  state.readOffset = { ...state.readOffset, 0: 0 };
  history.replaceState(null, '', '#read');
  loadRoute();
  lineLookup([...document.querySelectorAll('.token')].find((el) => el.textContent === 'silence'));
} else {
  if (!location.hash) history.replaceState(null, '', '#read');
  if (location.hash.startsWith('#word-')) {
    const id = +location.hash.slice(6);
    history.replaceState(null, '', '#favorites');
    loadRoute();
    openDetail(id);
  } else loadRoute();
}
