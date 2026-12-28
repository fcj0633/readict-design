let kind = 'new',
  draft = [],
  completed = 0;
const inScope = (row, ids) =>
  !ids.length || row.examples.some((e) => ids.some((id) => books[id].title === e.bookTitle));
function pending(type, ids = state.scope) {
  return state.saved.filter(
    (row) =>
      !state.done.includes(row.id) && samples[row.id].kind === type && (type === 'due' || inScope(row, ids)),
  );
}
const scopeTitle = (ids) =>
  !ids.length ? '全部书籍' : ids.length === 1 ? books[ids[0]].title : `已选 ${ids.length} 本书`;
const group = () => state.sessions[kind];
const now = () => saved(group().queue[0]);
function studyHome() {
  const left = pending('new'),
    due = pending('due'),
    s = state.sessions.new,
    d = state.sessions.due,
    u = state.uncertain;
  const count = (n) => (u ? '—' : n);
  const rows = books.map((b) => ({ ...b, n: pending('new', [b.id]).length })).sort((a, b) => b.n - a.n);
  const done = s?.finished ?? 0,
    total = s?.total ?? Math.min(10, left.length);
  const names = state.scope.map((i) => books[i].title);
  return `<div class="pagehead between"><div class="row"><h1>今日学习</h1>${small('day', 'Info', '了解今日统计')}</div><div class="stats">${icon('CheckCheck', 18)}已学新词 <b>${count(state.today.new)}</b><span></span>已复习 <b>${count(state.today.due)}</b></div></div>
 ${u ? `<div class="between warning">部分统计待核对，当前组的进度仍可查看。${btn('recheck', '重新核对', 'outline')}</div>` : ''}
 <section class="now"><div class="feature session">
 <div class="dial" style="--value:${total ? (100 * done) / total : 0}%"><div><b>${total ? done : '✓'}</b><small>${total ? '本组共 ' + total + ' 词' : '学习完成'}</small></div></div>
 <div class="resume"><div class="row kicker">${icon('BookOpen', 18)} 新词学习 ${s ? '<span>进行中</span>' : ''}</div>
 <h2 class="booktitle">${scopeTitle(state.scope)}</h2>
 <p class="status">${names.length > 1 ? names.join(' · ') + ' · ' : ''}${u ? '待学数量核对中' : left.length ? '当前范围还有 ' + left.length + ' 个新词待学' : '当前范围已学完，可以切换书籍'}</p>
 <div class="actions">${left.length ? btn('start', icon('Play', 16) + (s ? '继续学习' : '开始学习'), 'primary', 'new') : ''}${btn('pick', icon('ArrowLeftRight', 17) + '切换书籍', 'quiet')}</div></div></div>
 <div class="due between"><div class="row"><span class="due-icon">${icon('History', 24)}</span><div><h3>到期复习</h3><p>全部书籍${d ? ' · 本组完成 ' + d.finished + ' / ' + d.total + ' 词' : ''}</p></div></div><div class="row due-go">${due.length ? `<span><b>${count(due.length)}</b> 词待复习</span>` + btn('start', d ? '继续复习' : '开始复习', 'outline', 'due') : '暂无到期词'}</div></div></section>
 <section class="sources"><div class="between"><div class="row"><h2>按书学新词</h2><small>共 ${count(pending('new', []).length)} 词待学</small></div>${btn('pick', icon('ListChecks', 18) + '多选书籍', 'quiet')}</div>
 <div class="bookrows">${rows.map(({ id, title, n }) => btn('source', icon('BookOpen', 18) + `<strong lang="en">${title}</strong><small>${state.scope.includes(id) ? '当前 · ' : ''}${u ? '待核对' : n ? n + ' 词' : '暂无新词'}</small>` + icon('ChevronRight', 15), 'bookrow', id, '', n ? '' : 'disabled')).join('')}</div></section>`;
}
function picker(ids = state.scope) {
  draft = ids.slice();
  modal(
    '选择新词来源',
    `<p>可以多选，旧词始终按全部书籍复习。</p><label class="search">${icon('Search', 18)}<input type="search" id="query" placeholder="搜索书名" aria-label="搜索书名"></label>
 <div class="pick-list">${[-1, ...books.map((b) => b.id)].map((i) => `<label class="pick-row" ${i >= 0 ? 'data-book="' + i + '"' : ''}><input type="checkbox" value="${i}">${icon(i < 0 ? 'LibraryBig' : 'BookOpen', 20)}<span>${i < 0 ? '全部书籍' : books[i].title}</span><small>${state.uncertain ? '待核对' : pending('new', i < 0 ? [] : [i]).length + ' 词'}</small></label>`).join('')}<p id="none" hidden>没有匹配的书籍</p></div><p id="switch-note"></p><footer class="between">${btn('close', '取消', 'quiet')}${btn('apply', '开始学习', 'primary')}</footer>`,
  );
  updateDraft();
}
function updateDraft(el) {
  if (el) {
    const i = +el.value;
    draft = i < 0 ? [] : el.checked ? [...draft, i].sort((a, b) => a - b) : draft.filter((id) => id !== i);
  }
  panel
    .querySelectorAll('input[type=checkbox]')
    .forEach((c) => (c.checked = +c.value < 0 ? !draft.length : draft.includes(+c.value)));
  const n = pending('new', draft).length,
    changed = draft.join() !== state.scope.join(),
    apply = $('[data-act=apply]');
  $('#switch-note').textContent = !n
    ? '该范围没有待学新词，原练习将保留。'
    : changed && state.sessions.new
      ? '已提交的进度保留，未提交的答案将清除。'
      : '';
  apply.disabled = !n;
  apply.textContent = changed ? '切换并学习' : view === 'quiz' ? '保持当前范围' : '进入学习';
}
function start(type) {
  kind = type;
  if (!group()) {
    const queue = pending(type)
      .slice(0, 10)
      .map((r) => r.id);
    if (!queue.length) return;
    state.sessions[type] = { queue, total: queue.length, finished: 0 };
  }
  enterQuiz();
}
function enterQuiz() {
  view = 'quiz';
  render();
  const s = group();
  if (state.auto && !s.answer && !s.heard) speak(s.queue[0]);
  s.heard = true;
  commit();
}
function choices(w) {
  const choices = [
    ...new Set(
      samples
        .filter((o) => o.pos === w.pos && o.defs[0] !== w.defs[0])
        .map((o) => o.defs[0])
        .concat(['向前', '一点', '一种', '某个']),
    ),
  ].slice(0, 3);
  choices.splice((w.id + 1) % 4, 0, w.defs[0]);
  return choices;
}
function quiz() {
  const s = group(),
    row = now(),
    w = samples[row.id],
    a = s.answer,
    phase = state.stages[row.id] ?? (kind === 'due' ? 2 : 0);
  const ex =
    row.examples.find((e) => kind === 'due' || state.scope.some((i) => books[i].title === e.bookTitle)) ||
    row.examples[0];
  const prompt =
    phase === 0
      ? `<div class="choices">${choices(w)
          .map((text, i) => btn('answer', `<kbd>${'ABCD'[i]}</kbd>` + text, 'choice', i))
          .join('')}</div>`
      : phase === 1
        ? marked(ex)
        : '<p class="recall">回忆单词含义</p>';
  const feedback = a
    ? `<section class="feedback"><div class="judgment ${a.correct ? 'good' : 'bad'}">${icon(a.correct ? 'CircleCheck' : 'X')} ${a.correct ? (phase ? '认识，核对释义' : '回答正确') : a.corrected ? '已改为不认识' : '未通过，核对释义'}</div>
 ${!a.correct && a.guess ? '<p class="wrong">你的选择　' + a.guess + '</p>' : ''}${definitions(w)}${exampleBlock(ex)}</section>
 <p class="phase">${a.correct ? (phase === 2 ? '提交后计入完成' : phase === 1 || kind === 'due' ? '下次独立回忆这个词' : '下次结合原句回忆这个词') : '本组稍后再练这个词'}</p>`
    : '';
  const buttons = a
    ? btn('redo', '重新作答', 'quiet') +
      (a.correct && phase ? btn('correct', '记错了', 'outline') : '') +
      btn('next', '下一词' + icon('ArrowRight', 18), 'primary')
    : phase === 0
      ? btn('answer', '查看释义', 'quiet', 'skip')
      : btn('answer', '不认识', 'outline', 'no') + btn('answer', '认识', 'primary', 'yes');
  return `<div class="study"><div class="between study-top">${btn('exit', icon('ArrowLeft', 17) + '退出学习', 'quiet')}<strong>${kind === 'new' ? '新词学习' : '旧词复习'}</strong>${small('settings', 'SlidersHorizontal', '发音设置')}</div>
 <div class="row completion"><progress aria-label="本组已完成词数" value="${s.finished}" max="${s.total}"></progress>${s.finished} / ${s.total}</div>
 <div class="word">${kind === 'new' ? btn('pick', icon('BookOpen', 16) + scopeTitle(state.scope) + icon('ChevronDown', 14), 'quiet') : '<small>全部书籍</small>'}<h1 lang="en">${w.word}</h1><div class="row ipa">${w.ipa ? '/' + w.ipa + '/' : ''} ${sound(w)}</div></div>
 <div class="question">${a ? feedback : prompt}</div><footer class="actions">${buttons}</footer></div>`;
}
function answer(v) {
  if (group().answer) return;
  const w = samples[now().id],
    guess = choices(w)[v];
  group().answer = { correct: v === 'yes' || guess === w.defs[0], guess };
  render();
}
function nextWord() {
  const s = group(),
    a = s.answer;
  if (!a) return;
  const id = s.queue.shift(),
    phase = state.stages[id] ?? (kind === 'due' ? 2 : 0);
  if (a.correct && phase === 2) {
    s.finished++;
    state.done.push(id);
    state.today[kind]++;
  } else {
    state.stages[id] = a.correct ? (kind === 'due' ? 2 : phase + 1) : 0;
    s.queue.push(id);
  }
  s.answer = null;
  s.heard = false;
  if (s.queue.length) return enterQuiz();
  completed = s.finished;
  delete state.sessions[kind];
  view = 'finish';
  render();
}
function summary() {
  const n = pending(kind).length;
  return `<section class="summary">${icon('CircleCheck', 48)}<h1>本组完成</h1><p>${kind === 'new' ? '新学' : '复习'} ${completed} 词，${n ? '还有 ' + n + ' 词待完成' : '当前任务已完成'}。</p><div class="actions">${btn('exit', '返回学习首页', 'outline')}${n ? btn('start', '再来一组', 'primary', kind) : ''}</div></section>`;
}
const studyActions = {
  pick() {
    picker();
  },
  source(v) {
    if (state.scope.join() === v) return start('new');
    picker([+v]);
  },
  apply() {
    if (!pending('new', draft).length) return;
    if (draft.join() !== state.scope.join()) {
      state.scope = draft.slice();
      delete state.sessions.new;
    } else if (view === 'quiz') return panel.close();
    start('new');
  },
  day() {
    modal(
      '今日统计',
      '<p>以北京时间凌晨 04:00 为学习日分界，统计所有书籍中已完成的新词与复习。此处模拟同一天的任务。</p>',
    );
  },
  recheck() {
    state.uncertain = false;
    render();
  },
  start,
  answer,
  next: nextWord,
  correct() {
    group().answer = { correct: false, corrected: true };
    render();
  },
  redo() {
    group().answer = null;
    render();
  },
  exit() {
    go('learn', true);
  },
};
function quizKeys(e) {
  if (e.repeat) return;
  if (e.key === 'Escape') studyActions.exit();
  else if (e.key === 'Enter' && group().answer && !e.target.closest('button')) {
    e.preventDefault();
    nextWord();
  } else if (!group().answer && $('.choices') && /^[a-d1-4]$/i.test(e.key))
    answer(String('1234abcd'.indexOf(e.key.toLowerCase()) % 4));
}
