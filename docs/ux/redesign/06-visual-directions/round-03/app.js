/* global books, samples, glyphs */
// This preview runs without an account or a network connection.
const $ = (s) => document.querySelector(s);
const panel = $('#popup'),
  main = $('#main'),
  navbar = $('#nav');
const narrow = matchMedia('(max-width: 960px)');
// Later review pages can supply their own screens while keeping this version available.
const edition = window.readictPreview;
const key = edition?.storageKey ?? 'readict-rd06-03';
const speechRoot = new URL('speech/', document.currentScript.src);
const icon = (name, size = 19) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>`;
const btn = (act, content, cls = '', value = '', label = '', extra = '') =>
  `<button type="button" data-act="${act}" data-value="${value}" class="${cls}" ${label ? `aria-label="${label}" title="${label}"` : ''} ${extra}>${content}</button>`;
const small = (act, name, label, v = '', cls = '') => btn(act, icon(name), 'icon ' + cls, v, label);
const cover = (id) => `<img class="cover" src="${books[id].src}" alt="">`;
const title = (ids) =>
  !ids.length ? '全部书籍' : ids.length === 1 ? books[ids[0]].title : `已选 ${ids.length} 本书`;
const wordAt = (id) => samples[id];
const init = () => ({
  scope: [0],
  sessions: { new: { queue: [0, 3, 6, 9, 10, 11], finished: 4, total: 10, answer: null } },
  today: { new: 4, due: 0 },
  stages: {},
  done: [],
  removed: [],
  auto: false,
});
function loadState() {
  try {
    return JSON.parse(sessionStorage.getItem(key)) || init();
  } catch {
    return init();
  }
}
let state = loadState(),
  screen = 'learn',
  kind = 'new',
  selected = null,
  filter = -1,
  sort = 'recent',
  draft = [],
  listY = 0,
  noticeTimer,
  voice = null;
function persist() {
  try {
    sessionStorage.setItem(key, JSON.stringify(state));
  } catch {
    /* A local file can be used without storage. */
  }
}
const live = () => samples.filter((w) => !state.removed.includes(w.id));
const pending = (type, scope = state.scope) =>
  live().filter(
    (w) =>
      w.kind === type && !state.done.includes(w.id) && (type === 'due' || !scope.length || scope.includes(w.book)),
  );
const navNames = {
  shelf: ['LibraryBig', '书架'],
  favorites: ['Bookmark', '收藏'],
  learn: ['GraduationCap', '学习'],
};
const nav = () =>
  `<div class="wrap bar"><div class="logo">${icon('BookOpen', 27)}Readict</div><nav>${Object.entries(navNames)
    .map(([to, [i, label]]) =>
      btn(
        'nav',
        icon(i, 20) +
          label +
          (to === 'learn' && pending('due').length ? `<i class="dot" aria-label="有到期旧词"></i>` : ''),
        'tab',
        to,
        '',
        screen === to ? 'aria-current="page"' : '',
      ),
    )
    .join(
      '',
    )}</nav><div class="tools">${small('help', 'CircleHelp', '体验说明与快捷键')}${small('settings', 'SlidersHorizontal', '发音与演示设置')}</div></div>`;
function toast(s) {
  const n = $('#notice');
  n.textContent = s;
  n.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (n.hidden = true), 2600);
}
function showModal(heading, html, cls = '') {
  panel.className = cls;
  panel.innerHTML = `<header class="between"><h2 id="dialogTitle">${heading}</h2>${small('close', 'X', '关闭')}</header>${html}`;
  if (!panel.open) panel.showModal();
}
function halt() {
  if (voice) {
    const previous = voice;
    voice = null;
    previous.pause();
  }
  document.querySelectorAll('[data-playing]').forEach((b) => {
    b.innerHTML = icon('Volume2');
    delete b.dataset.playing;
    b.setAttribute('aria-label', b.title);
  });
}
function speak(id) {
  const was = voice?.dataset.word === wordAt(id).word;
  halt();
  if (was) return;
  const word = wordAt(id).word;
  const u = new Audio(new URL(word + '.wav', speechRoot).href);
  u.dataset.word = word;
  voice = u;
  document.querySelectorAll(`[data-act="sound"][data-value="${id}"]`).forEach((b) => {
    b.innerHTML = icon('Square', 15);
    b.dataset.playing = '1';
    b.setAttribute('aria-label', '停止发音');
  });
  u.onended = () => {
    if (voice === u) halt();
  };
  u.play().catch(() => {
    if (voice === u) {
      halt();
      toast('发音未播放，请再点一次或检查浏览器音频设置');
    }
  });
}

const sound = (w) => small('sound', 'Volume2', '播放 ' + w.word + ' 发音', w.id, 'listen');
function show(next = screen) {
  halt();
  if (panel.open) panel.close();
  panel.replaceChildren();
  screen = next;
  persist();
  $('#notice').hidden = true;
  navbar.hidden = !navNames[next];
  navbar.innerHTML = navbar.hidden ? '' : nav();
  main.className = navbar.hidden ? 'focus-page' : 'wrap';
  const pages = { learn: home, favorites: library, shelf, quiz, finish: summary, read: reader, ...edition?.pages };
  main.innerHTML = pages[next]();
  window.scrollTo(0, 0);
  const h = main.querySelector('h1');
  if (h) {
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
  if (next === 'favorites') restoreList();
}
function meter(s) {
  return `<div class="meter" aria-label="本组完成 ${s.finished} / ${s.total} 词">${Array.from({ length: s.total }, (_, i) => `<i class="${i < s.finished ? 'on' : ''}"></i>`).join('')}</div>`;
}
function home() {
  const left = pending('new'),
    due = pending('due'),
    s = state.sessions.new,
    d = state.sessions.due;
  const ready = left.length > 0,
    ids = state.scope.length ? state.scope : [...new Set(left.map((x) => x.book))];
  const stack = ids
    .slice(0, 3)
    .reverse()
    .map((id) => cover(id))
    .join('');
  const rows = books.map((b) => ({ id: b.id, n: pending('new', [b.id]).length })).sort((a, b) => b.n - a.n);
  return `<div class="pagehead between"><div class="row"><h1>今日学习</h1>${small('day', 'Info', '了解今日统计')}</div>
 <div class="stats">${icon('CheckCheck', 18)}已学新词 <b>${state.today.new}</b><span></span>已复习 <b>${state.today.due}</b></div></div>
 <section class="now">
 <div class="feature"><div class="bookart" aria-hidden="true">${stack || icon('CheckCheck', 70)}</div>
 <div class="resume">
 <div class="row kicker">${icon('BookOpen', 18)} 新词学习 ${s ? '<span>进行中</span>' : ''}</div>
 <h2 class="booktitle">${title(state.scope)}</h2>
 ${s ? `<div class="row track">${meter(s)} <span>本组已完成 <b>${s.finished}</b> / ${s.total} 词</span></div>` : `<p class="status">${ready ? '还有 ' + left.length + ' 个新词待学，本组 ' + Math.min(10, left.length) + ' 词' : '当前范围已学完，可以切换书籍'}</p>`}
 <div class="actions">${ready ? btn('start', icon('Play', 16) + (s ? '继续学习' : '开始学习'), 'primary', 'new') : ''}${btn('pick', icon('ArrowLeftRight', 17) + '切换书籍', 'quiet')}</div>
 </div></div>
 <div class="due between">
 <div class="row"><span class="due-icon">${icon('History', 24)}</span>
 <div><h3>到期复习</h3><p>全部书籍${d ? '，本组完成 ' + d.finished + ' / ' + d.total + ' 词' : ''}</p></div></div>
 <div class="row due-go">${due.length ? `<span><b>${due.length}</b> 词待复习</span>${btn('start', d ? '继续复习' : '开始复习', 'outline', 'due')}` : `<span>${icon('Check', 16)} 暂无到期词</span>`}</div></div></section>
 <section class="sources"><div class="between"><div class="row"><h2>按书学新词</h2><small>共 ${pending('new', []).length} 词待学</small></div>${btn('pick', icon('ListChecks', 18) + '多选书籍', 'quiet')}</div>
 <div class="source-grid">${rows.map(({ id, n }) => btn('source', `${cover(id)}<span><strong lang="en">${books[id].title}</strong><small>${n ? n + ' 词待学' : '暂无新词'}${state.scope.length === 1 && state.scope[0] === id ? ' · 当前' : ''}</small></span>${icon('ChevronRight', 17)}`, 'source', id, '', n ? '' : 'disabled')).join('')}</div></section>`;
}
function picker(ids = state.scope) {
  draft = ids.slice();
  showModal(
    '选择新词来源',
    `<p>可以多选，旧词复习始终包含全部书籍。</p>
 <label class="search">${icon('Search', 18)}<input type="search" id="query" aria-label="搜索书名" placeholder="搜索书名"></label>
 <div class="pick-list">${[-1, ...books.map((b) => b.id)].map((id) => `<label class="pick-row"><input type="checkbox" value="${id}">${id < 0 ? icon('LibraryBig', 23) : cover(id)}<span>${id < 0 ? '全部书籍' : books[id].title}</span><small>${pending('new', id < 0 ? [] : [id]).length} 词待学</small></label>`).join('')}<p id="none" hidden>没有匹配的书籍</p></div>
 <p id="switch-note" aria-live="polite"></p><footer class="between">${btn('close', '取消', 'quiet')}${btn('apply', '确认', 'primary')}</footer>`,
  );
  syncPicker();
}
const unchanged = () => draft.join() === state.scope.join();
function syncPicker() {
  panel
    .querySelectorAll('input[type=checkbox]')
    .forEach((c) => (c.checked = c.value === '-1' ? !draft.length : draft.includes(+c.value)));
  const n = pending('new', draft).length,
    reset = !unchanged() && state.sessions.new;
  $('#switch-note').textContent = !n
    ? '所选范围没有新词，原练习会保留。'
    : reset
      ? '切换后将保留已提交的进度，清除未提交的答案。'
      : '';
  const ok = panel.querySelector('[data-act="apply"]');
  ok.disabled = !n;
  ok.textContent = unchanged() ? '保持当前范围' : reset ? '切换并学习' : `开始学习（${Math.min(10, n)} 词）`;
}
function start(type) {
  kind = type;
  if (!state.sessions[type]) {
    const queue = pending(type)
      .slice(0, 10)
      .map((w) => w.id);
    if (!queue.length) return show('learn');
    state.sessions[type] = { queue, total: queue.length, finished: 0, answer: null };
  }
  enterQuiz();
}
function changeScope() {
  if (!pending('new', draft).length) return;
  if (unchanged()) return panel.close();
  state.scope = draft.slice();
  delete state.sessions.new;
  start('new');
}
function example(w) {
  const [start, end] = w.text.split(w.word);
  return `<p lang="en" class="passage">${start}<mark>${w.word}</mark>${end}</p>`;
}
function definitions(w) {
  return `<div class="defs">${w.defs.map((d, i) => `<div ${i > 2 ? 'hidden' : ''}><i>${w.pos}</i> <span>${d}</span></div>`).join('')}${w.defs.length > 3 ? btn('more', '更多释义（' + (w.defs.length - 3) + '）', 'quiet', '', '', 'aria-expanded="false"') : ''}</div>`;
}
function context(w) {
  return `<section class="context"><div class="between"><span class="row">${icon('BookOpen', 17)}${books[w.book].title}</span>${btn('translate', '翻译原句', 'quiet', '', '', 'aria-expanded="false"')}</div>
 ${example(w)}<p hidden class="translated">${w.translation}</p></section>`;
}
const group = () => state.sessions[kind];
const current = () => wordAt(group().queue[0]);
const step = (w) => state.stages[w.id] ?? (w.kind === 'due' ? 2 : 0);
function options(w) {
  const pool = samples.filter((x) => x.pos === w.pos && x.id !== w.id).map((x) => x.defs[0]);
  const options = pool.slice(0, 3);
  options.splice((w.id + 1) % 4, 0, w.defs[0]);
  return options;
}
function enterQuiz() {
  show('quiz');
  if (!group().answer && state.auto && !group().heard) speak(current().id);
  group().heard = true;
  persist();
}
function result(w, a) {
  const status = a.correct
    ? step(w) === 0
      ? '回答正确'
      : '认识，核对释义'
    : a.skip
      ? '已查看释义，本题未通过'
      : a.corrected
        ? '已改为不认识'
        : '未通过，核对释义';
  return `<section class="feedback"><div role="status" class="judgment ${a.correct ? 'good' : 'bad'}">${icon(a.correct ? 'CircleCheck' : 'X')} ${status}</div>
 ${!a.correct && a.guess ? `<p class="wrong">你的选择　${a.guess}</p>` : ''}
 ${definitions(w)}${context(w)}</section>`;
}
function quiz() {
  const s = group(),
    w = current(),
    a = s.answer,
    phase = step(w);
  const prompt =
    phase === 0
      ? `<div class="choices">${options(w)
          .map((text, i) => btn('answer', `<kbd>${'ABCD'[i]}</kbd>${text}`, 'choice', i))
          .join('')}</div>`
      : phase === 1
        ? example(w)
        : '<p class="recall">回忆单词含义</p>';
  const actions = a
    ? btn('redo', '重新作答', 'quiet') +
      (a.correct && phase !== 0 ? btn('correct', '记错了', 'outline') : '') +
      btn('next', '下一词' + icon('ArrowRight', 18), 'primary')
    : phase === 0
      ? btn('answer', '查看释义', 'quiet', 'skip')
      : btn('answer', '不认识', 'outline', 'no') + btn('answer', '认识', 'primary', 'yes');
  return `<div class="study"><div class="between study-top">${btn('exit', icon('ArrowLeft', 17) + '退出学习', 'quiet')}<strong>${kind === 'new' ? '新词学习' : '旧词复习'}</strong>${small('settings', 'SlidersHorizontal', '发音设置')}</div>
 <div class="row completion"><progress aria-label="本组已完成词数" value="${s.finished}" max="${s.total}"></progress>${s.finished} / ${s.total}</div>
 <div class="word">${kind === 'new' ? btn('pick', icon('BookOpen', 16) + title(state.scope) + icon('ChevronDown', 14), 'quiet') : '<small>全部书籍</small>'}<h1 lang="en">${w.word}</h1><div class="row ipa">/${w.ipa}/ ${sound(w)}</div></div>
 <div class="question">${a ? result(w, a) : prompt}${a ? `<p class="phase">${a.correct ? (phase === 2 ? '点击「下一词」计入完成' : phase === 1 || kind === 'due' ? '下次将独立回忆这个词' : '下次将结合原句回忆这个词') : '本组稍后再练这个词'}</p>` : ''}</div><footer class="actions">${actions}</footer></div>`;
}
function answer(v) {
  if (group().answer) return;
  const w = current(),
    guess = options(w)[v];
  group().answer = { correct: v === 'yes' || guess === w.defs[0], guess, skip: v === 'skip' };
  show();
}
function nextWord() {
  const s = group(),
    w = current(),
    a = s.answer;
  if (!a) return;
  s.queue.shift();
  if (a.correct && step(w) === 2) {
    s.finished++;
    state.done.push(w.id);
    state.today[kind]++;
  } else {
    state.stages[w.id] = a.correct ? (kind === 'due' ? 2 : step(w) + 1) : 0;
    s.queue.push(w.id);
  }
  s.answer = null;
  s.heard = false;
  if (s.queue.length) enterQuiz();
  else {
    completed = s.finished;
    delete state.sessions[kind];
    show('finish');
  }
}
let completed = 0;
function summary() {
  const n = pending(kind).length;
  return `<section class="summary">${icon('CircleCheck', 48)}<h1>本组完成</h1><p>${kind === 'new' ? '新学' : '复习'} ${completed} 词，${n ? '还有 ' + n + ' 词待完成' : '当前任务已完成'}。</p><div class="actions">${btn('exit', '返回学习首页', 'outline')}${n ? btn('start', '再来一组', 'primary', kind) : ''}</div></section>`;
}
function filtered() {
  const list = live().filter((w) => filter < 0 || w.book === filter);
  return sort === 'recent' ? list : list.reverse();
}
function detail(w) {
  return `<div class="detail-body"><div class="between"><h2 lang="en">${w.word}</h2>${sound(w)}</div><p class="ipa">/${w.ipa}/</p>${definitions(w)}${context(w)}</div>
 <footer>${btn('remove', icon('Bookmark', 15) + '取消收藏', 'quiet remove', w.id)}<div class="row">${small('prev', 'ChevronLeft', '上一个词')}${small('nextDetail', 'ChevronRight', '下一个词')}</div></footer>`;
}
function library() {
  return `<div class="pagehead between"><div class="row"><h1>我的收藏</h1><small>共 ${live().length} 词</small></div>
 <div class="row filters"><label>${icon('BookOpen', 17)}<select id="source" aria-label="来源书籍">${[-1, ...books.map((b) => b.id)].map((id) => `<option value="${id}" ${id === filter ? 'selected' : ''}>${id === -1 ? '全部书籍' : books[id].title}</option>`).join('')}</select></label>
 <label>${icon('ArrowDownUp', 16)}<select id="order" aria-label="收藏顺序"><option value="recent">最近收藏</option><option value="old" ${sort === 'old' ? 'selected' : ''}>最早收藏</option></select></label>
 ${small('mask', state.mask ? 'Eye' : 'EyeOff', state.mask ? '显示释义' : '遮住释义，自测回忆')}</div></div>
 <div class="library ${selected !== null ? 'opened' : ''}"><div id="list" aria-label="收藏词表">${
   filtered()
     .map(
       (w) =>
         `<div class="wordrow ${selected === w.id ? 'active' : ''}">${btn('detail', `<strong lang="en">${w.word}</strong><span>${state.mask ? '查看释义' : w.pos + ' ' + w.defs.slice(0, 2).join(' / ')}</span>`, 'openword', w.id, '', `aria-expanded="${selected === w.id}"`)}${sound(w)}</div>`,
     )
     .join('') || `<p>暂无收藏 ${filter >= 0 ? btn('clear', '查看全部来源', 'quiet') : ''}</p>`
 }</div>
 ${selected !== null && !narrow.matches ? `<aside class="detail"><div class="between"><small>单词详情</small>${small('closeDetail', 'X', '关闭详情')}</div>${detail(wordAt(selected))}</aside>` : ''}</div>`;
}
const wordButton = (id) => $(`.openword[data-value="${id}"]`);
function restoreList() {
  $('#list').scrollTop = listY;
  if (selected === null) return;
  wordButton(selected)?.scrollIntoView({ block: 'nearest' });
  if (narrow.matches) showModal('单词详情', detail(wordAt(selected)), 'detail mobile');
  else wordButton(selected)?.focus({ preventScroll: true });
  const rows = filtered();
  $('[data-act=prev]').disabled = selected === rows[0].id;
  $('[data-act=nextDetail]').disabled = selected === rows[rows.length - 1].id;
}
function openWord(id) {
  if (!wordButton(id)) return;
  listY = $('#list').scrollTop;
  selected = id;
  show('favorites');
}
function changeWord(delta) {
  const rows = filtered(),
    i = rows.findIndex((w) => w.id === selected);
  if (rows[i + delta]) openWord(rows[i + delta].id);
}
function dismiss() {
  const last = selected;
  listY = $('#list').scrollTop;
  selected = null;
  show('favorites');
  wordButton(last)?.focus({ preventScroll: true });
}
function removeWord(id) {
  const pos = filtered().findIndex((w) => w.id === id);
  state.removed.push(id);
  for (const type of ['new', 'due']) {
    const s = state.sessions[type];
    if (!s?.queue.includes(id)) continue;
    if (s.queue[0] === id) {
      s.answer = null;
      s.heard = false;
    }
    s.queue = s.queue.filter((x) => x !== id);
    s.total--;
    if (!s.queue.length) delete state.sessions[type];
  }
  dismiss();
  const list = filtered();
  const focus = list[Math.min(pos, list.length - 1)];
  if (focus) wordButton(focus.id).focus();
  toast('已从演示收藏中移除 ' + wordAt(id).word);
}
let reading = 0;
function shelf() {
  return `<div class="pagehead between"><div class="row"><h1>我的书架</h1><small>${books.length} 本</small></div></div><div class="shelf">${books.map((b) => btn('read', cover(b.id) + `<span lang="en">${b.title}</span>`, 'volume', b.id)).join('')}</div>`;
}
function reader() {
  return `<div class="study"><div class="between study-top">${btn('nav', icon('ArrowLeft', 18) + '书架', 'quiet', 'shelf')}<small>试读片段</small></div><article class="reading"><h1 lang="en">${books[reading].title}</h1>${samples
    .filter((w) => w.book === reading)
    .map((w) => `<p lang="en">${w.text}</p>`)
    .join('')}</article></div>`;
}
function settings() {
  showModal(
    '发音与演示设置',
    `<label class="between setting">新题自动发音<input type="checkbox" id="audio" ${state.auto ? 'checked' : ''}></label><p>使用离线合成语音（美式），当前标签页内保存练习状态。所有数据均为示例。</p>
 ${btn('reset', '恢复初始样本', 'outline')}`,
  );
}
function help() {
  showModal(
    '体验说明',
    `<p>这是独立样稿，阅读片段和单词均为模拟内容。关闭标签页后清空本次进度。</p>
 <p>学习　按 A–D 或 1–4 选择答案，核对后按 Enter 提交。按 Esc 暂停。</p>
 <p>收藏　打开详情后用 ↑ ↓ 换词，按空格发音，按 Esc 回到词表。右上角眼睛按钮可以遮住释义。</p>
 <p>书架　点封面直接打开试读片段。</p>`,
  );
}
const actions = {
  nav(v) {
    if (screen === 'favorites') listY = $('#list').scrollTop;
    selected = null;
    show(v);
  },
  read(v) {
    reading = +v;
    show('read');
  },
  day() {
    showModal(
      '今日统计',
      '<p>已学新词和已复习数统计所有书籍。以北京时间凌晨 04:00 为学习日分界。此处演示同一个学习日。</p>',
    );
  },
  settings,
  help,
  reset() {
    state = init();
    selected = null;
    filter = -1;
    sort = 'recent';
    listY = 0;
    show('learn');
    toast('已恢复样本');
  },
  close() {
    if (panel.classList.contains('mobile')) dismiss();
    else panel.close();
  },
  start,
  pick() {
    picker();
  },
  apply: changeScope,
  source(v) {
    if (state.scope.length === 1 && state.scope[0] === +v) return start('new');
    if (state.sessions.new) picker([+v]);
    else {
      state.scope = [+v];
      start('new');
    }
  },
  exit() {
    show('learn');
  },
  sound(v) {
    speak(+v);
  },
  answer,
  next: nextWord,
  correct() {
    group().answer = { correct: false, corrected: true };
    show();
  },
  redo() {
    group().answer = null;
    show();
  },
  more(v, b) {
    const open = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', String(!open));
    b.parentNode.querySelectorAll('div').forEach((n, i) => (n.hidden = open && i > 2));
    b.textContent = open ? '更多释义' : '收起释义';
  },
  translate(v, b) {
    const p = b.closest('.context').querySelector('.translated');
    p.hidden = !p.hidden;
    b.textContent = p.hidden ? '翻译原句' : '收起译文';
    b.setAttribute('aria-expanded', String(!p.hidden));
    if (!p.hidden) p.scrollIntoView({ block: 'nearest' });
  },
  detail(v) {
    if (selected === +v) dismiss();
    else openWord(+v);
  },
  closeDetail: dismiss,
  remove(v) {
    removeWord(+v);
  },
  prev() {
    changeWord(-1);
  },
  nextDetail() {
    changeWord(1);
  },
  clear() {
    filter = -1;
    listY = 0;
    show();
  },
  mask() {
    listY = $('#list').scrollTop;
    state.mask = !state.mask;
    selected = null;
    show();
    $('[data-act=mask]').focus();
  },
};
document.addEventListener('click', (event) => {
  const b = event.target.closest('button');
  if (!b || b.disabled) return;
  actions[b.dataset.act](b.dataset.value, b);
});
panel.addEventListener('cancel', (e) => {
  e.preventDefault();
  actions.close();
});
panel.addEventListener('click', (e) => {
  if (e.target === panel) {
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) actions.close();
  }
});
document.addEventListener('change', (e) => {
  const c = e.target;
  if (c.id === 'audio') {
    state.auto = c.checked;
    persist();
    return;
  }
  if (c.closest('.pick-row')) {
    const id = +c.value;
    if (id === -1) draft = [];
    else if (c.checked) draft = [...draft, id].sort((a, b) => a - b);
    else draft = draft.filter((x) => x !== id);
    syncPicker();
  }
  if (c.id === 'order' || c.id === 'source') {
    if (c.id === 'order') sort = c.value;
    else filter = +c.value;
    listY = 0;
    selected = null;
    show();
    $('#' + c.id).focus();
  }
});
panel.addEventListener('input', (e) => {
  if (e.target.id !== 'query') return;
  let count = 0;
  panel.querySelectorAll('.pick-row').forEach((row, i) => {
    if (!i) return;
    row.hidden = !books[i - 1].title.toLowerCase().includes(e.target.value.toLowerCase().trim());
    if (!row.hidden) count++;
  });
  $('#none').hidden = count > 0;
});
document.addEventListener('keydown', (e) => {
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.target.matches('input,select,textarea') ||
    (panel.open && !panel.classList.contains('mobile'))
  )
    return;
  if (screen === 'favorites' && selected !== null) {
    if (e.key === 'Escape' && !panel.open) {
      e.preventDefault();
      dismiss();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      changeWord(e.key === 'ArrowDown' ? 1 : -1);
    }
    if (e.code === 'Space' && e.target.matches('.openword')) {
      e.preventDefault();
      if (!e.repeat) speak(selected);
    }
  }
  if (screen !== 'quiz') return;
  if (e.key === 'Escape') {
    e.preventDefault();
    show('learn');
    return;
  }
  if (e.key === 'Enter' && group().answer && !e.target.closest('button')) {
    e.preventDefault();
    if (!e.repeat) nextWord();
    return;
  }
  if (!group().answer && step(current()) === 0 && /^[1-4a-d]$/i.test(e.key) && !e.repeat) {
    e.preventDefault();
    answer(String('1234abcd'.indexOf(e.key.toLowerCase()) % 4));
  }
});
narrow.addEventListener('change', () => {
  if (screen === 'favorites' && selected !== null) openWord(selected);
});
if (edition) edition.start();
else show('learn');
