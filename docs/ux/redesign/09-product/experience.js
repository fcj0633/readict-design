function blank(title, body, actions = '', busy = false) {
  return `<section class="blank">${busy ? '<progress aria-label="正在加载"></progress>' : inkBranch}<h2>${title}</h2><p>${body}</p><div class="actions">${actions}</div></section>`;
}
const errors = {
  shelfFail: ['书架暂时不可用', '暂时没有取得书目。已导入的书籍仍然保留。', 'shelf'],
  shelfLoad: ['正在整理书架', '正在获取书籍与上次阅读的位置。', 'shelf'],
  readFail: ['这一章未能打开', '仍保留上次的位置，可以重试或返回书架。', 'read'],
  resumeFail: ['阅读位置已失效', '这本书的排版已变化，请从当前章节开头继续。', 'read'],
  favoriteFail: ['收藏暂时无法加载', '网络已断开，恢复连接后可以重新加载。', 'favorites'],
  favoriteLoad: ['正在读取收藏', '正在整理词表与来源。', 'favorites'],
  learnFail: ['学习进度暂不可用', '已经提交的词仍会保留，请重新获取当前任务。', 'learn'],
  learnLoad: ['正在恢复练习', '正在核对上次完成的位置。', 'learn'],
};
function pageFault() {
  const data = errors[fault];
  if (!data || view !== data[2]) return '';
  const busy = fault.endsWith('Load');
  const retry = btn(
    'retry',
    busy ? '模拟加载完成' : fault === 'resumeFail' ? '从章首继续' : '重试',
    'primary',
  );
  return `<div class="recovery">${view === 'read' ? `<header class="between">${btn('go', icon('ArrowLeft') + '书架', 'quiet', 'shelf')}${scenarioButton()}</header>` : ''}${blank(data[0], data[1], retry, busy)}</div>`;
}
function favoritePage() {
  if (!state.saved.length)
    return (
      '<div class="pagehead"><h1>我的收藏</h1></div>' +
      blank(
        '从一次查词开始',
        '阅读时点击单词，选择「收藏」，原句和书名会一起保留。',
        btn('read', '去阅读', 'primary', 0),
      )
    );
  const markup = library();
  if (!filtered().length)
    return markup.replace(
      '<p class="empty">这个范围还没有收藏。</p>',
      blank('该来源还没有收藏', '切回全部书籍可查看其余词汇。', btn('clearSource', '查看全部', 'outline')),
    );
  return markup;
}
function outcomePage() {
  if (fault !== 'partial' && fault !== 'blocked') return summary();
  const partial = fault === 'partial';
  return `<section class="summary">${icon('Info', 44)}<h1>${partial ? '本组部分完成' : '本组暂时无法完成'}</h1>
 <p>${partial ? '本组已完成 4 个词，已提交的进度保留。可回到首页继续学习其余词汇。' : '题目数据暂不可用，本组没有新增完成记录。返回学习首页重新获取任务。'}</p>
 <div class="actions">${btn('exit', '返回学习首页', 'primary')}</div></section>`;
}
function learningPage() {
  if (!state.saved.length)
    return (
      '<div class="pagehead"><h1>今日学习</h1></div>' +
      blank('还没有可学的词', '先在书中收藏感兴趣的词，再回来学习。', btn('read', '去阅读', 'primary', 0))
    );
  if (!state.uncertain && !pending('new', []).length && !pending('due').length)
    return (
      '<div class="pagehead"><h1>今日学习</h1></div>' +
      blank(
        '今天的任务已完成',
        `已学 ${state.today.new} 个新词，复习 ${state.today.due} 个词。`,
        btn('go', '查看收藏', 'outline', 'favorites') + btn('go', '返回书架', 'primary', 'shelf'),
      )
    );
  const paused = state.sessions.new?.paused;
  const outstanding = state.sessions.new?.unconfirmed || state.sessions.due?.unconfirmed;
  let home = studyHome();
  if (paused) home = home.replace('进行中', '已暂停');
  if (outstanding)
    home = home.replace(
      '<section class="now">',
      `<div class="between error-note">上次提交的结果待核对，请继续原组。${btn('start', '返回原组', 'outline', state.sessions.new?.unconfirmed ? 'new' : 'due')}</div><section class="now">`,
    );
  return home;
}
function detailTools() {
  if (!entry.open || !$('#lemma') || entry.querySelector('.jump-word')) return;
  const available = filtered().slice(0, limit);
  entry
    .querySelector('.size-controls')
    .insertAdjacentHTML(
      'beforebegin',
      `<label class="jump-word">${icon('ListChecks', 17)}<span>跳转到</span><select aria-label="跳转到已加载的单词">${available.map((r) => `<option value="${r.id}" ${r.id === opened ? 'selected' : ''}>${samples[r.id].word}</option>`).join('')}</select></label>`,
    );
  if (fault === 'noAudio' && opened === 6) {
    const audio = entry.querySelector('.listen');
    audio.disabled = true;
    audio.title = '暂无发音';
    audio.setAttribute('aria-label', '暂无发音');
    audio.insertAdjacentHTML('afterend', '<small>暂无发音</small>');
  }
  if (fault === 'snapshot')
    $('#lemma')
      .closest('article')
      .querySelector('.defs')
      .insertAdjacentHTML(
        'beforebegin',
        '<small class="snapshot">当前显示收藏时的释义，最新词条暂不可用。</small>',
      );
}
const detailObserver = new MutationObserver(detailTools);
detailObserver.observe(document.querySelector('#entry'), { childList: true });
document.addEventListener('change', (e) => {
  if (e.target.closest('.jump-word')) {
    const target = +e.target.value;
    if (filtered().some((r) => r.id === target)) {
      showDetail(target);
      history.replaceState(null, '', '#word-' + target);
    }
  }
});
function detailProblem(text, act, value, label) {
  entry.querySelector('.detail-note')?.remove();
  entry
    .querySelector('.sheet-copy')
    .insertAdjacentHTML(
      'afterbegin',
      `<div class="between error-note detail-note" role="alert">${text}${btn(act, label, 'outline', value)}</div>`,
    );
  entry.scrollTop = 0;
  entry.querySelector('.detail-note button').focus({ preventScroll: true });
}
function lookupProblem() {
  const el = selection?.el;
  if (!el) return;
  lookup.innerHTML = `<div class="lookup-top between"><h2>${el.textContent}</h2>${small('dismiss', 'X', '关闭查词')}</div><div class="lookup-scroll"><p role="alert">词典响应超时，选词仍然保留。</p>${btn('retryLookup', '重新查词', 'outline')}</div>`;
  positionLookup();
}
function pendingAnswer() {
  const s = group();
  s.unconfirmed = true;
  main
    .querySelectorAll('.study footer button,.study .word button[data-act=pick]')
    .forEach((el) => (el.disabled = true));
  main.querySelector('.study footer').innerHTML =
    `<div class="between error-note" role="alert">提交结果待核对，已保留本题。${btn('confirmAnswer', '核对结果', 'primary')}</div>`;
}
const experienceActions = {
  clearSource() {
    source = -1;
    listScroll = 0;
    limit = 12;
    render();
  },
  retry() {
    fault = '';
    render();
  },
  explain(v, b) {
    if (fault === 'explainFail') {
      fault = '';
      b.textContent = '解释失败，重新获取';
      positionLookup();
      return;
    }
    b.disabled = true;
    b.textContent = '正在结合原句解释…';
    setTimeout(() => {
      if (!b.isConnected || lookup.hidden) return;
      readerActions.explain(v, b);
      positionLookup();
    }, 380);
  },
  retryLookup() {
    lineLookup(selection.el);
  },
  translate(v, b) {
    if (!b.nextElementSibling.dataset.zh && !b.nextElementSibling.hasAttribute('data-ready')) {
      const el = b.nextElementSibling;
      el.textContent = '这段原文没有离线译文。可试读《白鲸》首段前两句或《秘密花园》。';
      el.hidden = !el.hidden;
      b.setAttribute('aria-expanded', String(!el.hidden));
      b.textContent = el.hidden ? b.dataset.label : '收起说明';
      return;
    }
    favoriteActions.translate(v, b);
  },
  save(v, b) {
    if (fault === 'saveFail') {
      fault = '';
      b.textContent = '未保存，重试';
      return;
    }
    readerActions.save(v, b);
  },
  step(v) {
    if (!entry.open) return;
    if (fault === 'nextPage' && +v === 1 && opened === 11) {
      fault = '';
      return detailProblem('下一页加载失败，当前词未改变。', 'step', 1, '重试');
    }
    stepDetail(v);
  },
  remove(v) {
    if (fault === 'removeFail') {
      fault = '';
      return detailProblem('未能取消收藏，原词仍保留。', 'remove', v, '重试');
    }
    if (+v !== opened) return;
    if (state.saved.length === 1) {
      removeSaved(+v);
      entry.close();
      opened = null;
      go('favorites', true);
    } else favoriteActions.remove(v);
  },
  next() {
    if (!group()?.answer || group().unconfirmed) return;
    if (fault === 'submitFail') {
      fault = '';
      return pendingAnswer();
    }
    nextWord();
  },
  confirmAnswer() {
    if (!group()?.unconfirmed) return;
    delete group().unconfirmed;
    nextWord();
  },
  exit() {
    if (group()) group().paused = true;
    studyActions.exit();
  },
  start(type) {
    if (state.sessions[type]) state.sessions[type].paused = false;
    start(type);
  },
  pick() {
    if (state.sessions.new?.unconfirmed) return start('new');
    picker();
  },
  source(v) {
    if (state.sessions.new?.unconfirmed) return start('new');
    studyActions.source(v);
  },
  toc() {
    readerActions.toc();
    const active = panel.querySelector('button[aria-current]');
    active?.scrollIntoView({ block: 'nearest' });
  },
};
