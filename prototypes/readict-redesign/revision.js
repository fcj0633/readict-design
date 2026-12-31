// RD-12 second review. The first review keeps its original scripts and markup.
customElements.define(
  'word-page',
  class extends HTMLElement {
    get open() {
      return !this.hidden;
    }
    close() {
      if (this.hidden) return;
      this.hidden = true;
      this.replaceChildren();
      main.hidden = false;
      opened = null;
    }
  },
);
// Original sample sentences for scrolling and switching sources, never sent to the app.
const libraryNotes = [
  ['orchard', 'n.', '果园', 'The orchard lay beyond the stone wall.', '果园在石墙外。'],
  ['fragrance', 'n.', '香气', 'A faint fragrance rose from the roses.', '玫瑰散发着淡淡的香味。'],
  ['threshold', 'n.', '门槛，开端', 'She paused on the threshold.', '她在门口停了下来。'],
  ['astonished', 'adj.', '惊讶的', 'He looked astonished at the news.', '他听到消息显得很惊讶。'],
  ['dawn', 'n.', '黎明', 'They set off before dawn.', '他们在黎明前出发。'],
  ['courtyard', 'n.', '庭院', 'Footsteps echoed in the courtyard.', '脚步声在院子里回响。'],
  ['graceful', 'adj.', '优雅的', 'With a graceful turn she joined the dance.', '她轻巧地转身，加入了舞会。'],
  ['glimmer', 'n.', '微光', 'A glimmer of light reached the stairs.', '一线微光照到了楼梯上。'],
  ['portrait', 'n.', '肖像', 'A small portrait hung over the mantel.', '壁炉上方挂着一幅小肖像。'],
  ['murmur', 'n.', '低语声', 'I heard a murmur beyond the door.', '我听见门外有低语声。'],
  ['pathway', 'n.', '小径', 'A pathway led through the trees.', '一条小径穿过树林。'],
  ['splendid', 'adj.', '极好的，壮丽的', 'What a splendid view!', '多么壮丽的景色！'],
  ['linen', 'n.', '亚麻布', 'The linen was cool to the touch.', '亚麻布摸上去凉凉的。'],
  ['tenderness', 'n.', '温柔，体贴', 'She spoke with unexpected tenderness.', '她说话的语气出奇温柔。'],
  ['lantern', 'n.', '灯笼，提灯', 'A lantern swung in the passage.', '走廊里晃动着一盏提灯。'],
  ['ivy', 'n.', '常春藤', 'The ivy covered half the window.', '常春藤遮住了半扇窗。'],
  ['astonishment', 'n.', '惊奇', 'To my astonishment he laughed.', '让我惊讶的是他笑了。'],
  ['dignity', 'n.', '尊严，庄重', 'She answered with quiet dignity.', '她沉静而庄重地回答。'],
  ['generous', 'adj.', '慷慨的', 'It was a generous offer.', '这个提议很慷慨。'],
  ['reflection', 'n.', '倒影，沉思', 'The reflection trembled in the pool.', '水池中的倒影微微颤动。'],
  ['wither', 'v.', '枯萎', 'The leaves began to wither.', '叶子开始枯萎。'],
  ['delight', 'n.', '喜悦', 'Her eyes shone with delight.', '她的眼中闪着喜悦的光。'],
  ['curtain', 'n.', '窗帘，幕布', 'The curtain stirred in the breeze.', '窗帘在风中轻轻摆动。'],
  ['embroider', 'v.', '刺绣', 'She taught me to embroider.', '她教我刺绣。'],
  ['marble', 'n.', '大理石', 'The floor was made of marble.', '地面由大理石铺成。'],
  ['shelter', 'n.', '遮蔽处', 'The branches gave us shelter.', '树枝为我们遮风挡雨。'],
  ['companion', 'n.', '同伴', 'My companion turned to smile.', '我的同伴回头微笑。'],
  ['solitude', 'n.', '独处', 'I grew fond of the solitude.', '我渐渐喜欢上了独处。'],
  ['attic', 'n.', '阁楼', 'We kept the letters in the attic.', '我们把信放在阁楼里。'],
  ['velvet', 'n.', '天鹅绒', 'The chairs were covered in velvet.', '椅子蒙着天鹅绒。'],
  ['enclosure', 'n.', '围场，圈地', 'A robin flew over the enclosure.', '一只知更鸟飞过围场。'],
  ['prejudice', 'n.', '偏见', 'His prejudice slowly faded.', '他的偏见逐渐消退。'],
  ['tranquillity', 'n.', '宁静', 'I missed the tranquillity of the hills.', '我怀念山间的宁静。'],
  ['manuscript', 'n.', '手稿', 'She folded the manuscript carefully.', '她小心地折好手稿。'],
  ['terrace', 'n.', '露台', 'The music drifted across the terrace.', '乐声飘过露台。'],
];
function registerWords() {
  for (const [word, pos, def] of libraryNotes) {
    if (wordMap.has(word)) continue;
    const item = { id: samples.length, word, pos, defs: [def], kind: 'new' };
    samples.push(item);
    wordMap.set(word, item);
  }
}
function addWordLibrary() {
  libraryNotes.forEach(([word, , , sentence, zh], i) => {
    const { id } = wordMap.get(word);
    if (saved(id)) return;
    state.saved.push({
      id,
      examples: [savedExample([0, 1, 2, 4, 5][i % 5], sentence, word, sentence.indexOf(word), zh)],
    });
    state.done.push(id);
  });
}
function compactRow({ id }) {
  const w = samples[id];
  const meaning = mask ? '' : `<i>${w.pos}</i><span>${w.defs[0]}</span>`;
  return `<div class="wordrow">${btn('detail', `<strong lang="en">${w.word}</strong>` + meaning, 'openword', id)}${sound(w)}</div>`;
}
function sourceForm(surface, lemma) {
  if (!surface || !lemma || surface.normalize('NFC').toLowerCase() === lemma.normalize('NFC').toLowerCase())
    return '';
  return `<small class="source-form">原文词形 <b lang="en">${escapeText(surface)}</b></small>`;
}
function example(ex, caption = ex.bookTitle, i = -1, lemma) {
  const origin =
    i >= 0 && hasSource(ex)
      ? btn('returnToWord', '回到原文' + icon('ArrowRight', 15), 'quiet origin-link', i)
      : '';
  return `<section class="context saved-context" data-example="${i}">
 ${caption ? `<div class="source-title">${icon('BookOpen', 15)}<span>${caption}</span>${sourceForm(ex.surface, lemma)}${origin}</div>` : ''}
 ${marked(ex)}${translationUI(ex.zh, ex.translation, '翻译原句')}</section>`;
}
function wordPage(id) {
  const rows = filtered(),
    index = rows.findIndex((row) => row.id === id);
  if (index < 0) return;
  halt();
  opened = id;
  limit = Math.max(limit, Math.ceil((index + 1) / 12) * 12);
  const row = rows[index],
    w = samples[id];
  const fromBook = history.state?.from?.startsWith('read/');
  const link = (delta, caption, arrow) =>
    btn(
      'step',
      icon(arrow, 17) + `<span>${caption}</span>`,
      'quiet adjacent',
      delta,
      caption,
      rows[index + delta] ? '' : 'disabled',
    );
  const study =
    row.examples.some(hasSource) && w.kind === 'new' && !state.done.includes(id)
      ? btn('toStudy', '去学习' + icon('ArrowRight', 16), 'quiet study-link', id)
      : '';
  main.hidden = true;
  entry.hidden = false;
  entry.innerHTML = `<div class="lex-bar">
 ${btn('back', icon('ArrowLeft', 17) + (fromBook ? '返回阅读' : '返回收藏'), 'quiet')}
 <label class="jump-word">${icon('ListChecks', 16)}<select aria-label="跳转到单词">${rows
   .slice(0, limit)
   .map((r) => `<option value="${r.id}" ${r.id === id ? 'selected' : ''}>${samples[r.id].word}</option>`)
   .join('')}</select></label>
 <div class="lex-steps">${link(-1, '上一个', 'ChevronLeft')}<small>${index + 1} / ${rows.length}</small>${link(1, '下一个', 'ChevronRight')}</div></div>
 <article class="sheet-copy">
 <div class="lex-head"><div class="lex-name"><h1 id="lemma" lang="en" tabindex="-1">${w.word}</h1>${fault === 'noAudio' && id === 6 ? '<small>暂无发音</small>' : sound(w)}</div>
 <div class="size-controls">${btn('scale', 'A−', 'type', -1, '缩小字号')}<span id="typeSize"></span>${btn('scale', 'A＋', 'type', 1, '放大字号')}</div></div>
 ${w.ipa ? `<p class="pronounce">/${w.ipa}/</p>` : ''}
 ${fault === 'snapshot' && id === 6 ? '<small>暂时无法更新，显示收藏时的释义</small>' : ''}
 ${definitions(w)}
 ${row.examples.map((ex, i) => example(ex, ex.bookTitle, i, w.word)).join('')}
 <div class="end-actions">${study}${btn('remove', icon('Bookmark', 16) + '取消收藏', 'quiet remove', id)}</div></article>`;
  scale(0);
  document.title = w.word + ' · Readict 收藏';
  window.scrollTo(0, 0);
  $('#lemma').focus({ preventScroll: true });
}
function openWord(id, push = true, from = 'favorites') {
  if (!saved(id)) {
    history.replaceState(null, '', '#favorites');
    return;
  }
  if (!push && history.state?.offset != null) listScroll = history.state.offset;
  if (!filtered().some((r) => r.id === id)) resetList();
  if (push) {
    listScroll = $('#list')?.scrollTop ?? listScroll;
    history.pushState({ from, origin: id, offset: listScroll }, '', '#word-' + id);
  }
  returnId = history.state?.origin ?? id;
  wordPage(id);
}
function switchWord(delta) {
  const rows = filtered();
  const row = rows[rows.findIndex((r) => r.id === opened) + Number(delta)];
  if (!row) return;
  history.replaceState(history.state, '', '#word-' + row.id);
  wordPage(row.id);
}
function leaveWord() {
  if (history.state?.from) history.back();
  else go('favorites', true);
}
function returnFocus() {
  if (!$('#list') || entry.open) return;
  const b = detailButton(returnId);
  if (!b) return;
  b.focus({ preventScroll: true });
  b.closest('.wordrow').classList.add('restored');
}
function practice() {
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
    ? `<section class="feedback">
<div class="result" role="status">${definitions(w)}${a.correct ? '<span class="right-answer" aria-label="正确">' + icon('CircleCheck', 18) + '</span>' : ''}</div>
${!a.correct && a.guess ? '<p class="mistake">你的选择　' + a.guess + '</p>' : ''}
${example(ex, ex.bookTitle, -1, w.word)}</section>`
    : '';
  const buttons = a
    ? (a.correct && phase ? btn('correct', '记错了', 'quiet') : '') +
      btn('next', '下一词' + icon('ArrowRight', 18), 'primary')
    : phase === 0
      ? btn('answer', '查看释义', 'quiet', 'skip')
      : btn('answer', '不认识', 'outline', 'no') + btn('answer', '认识', 'primary', 'yes');
  return `<div class="study"><div class="between study-top">${btn('exit', icon('ArrowLeft', 17) + '退出学习', 'quiet')}<strong>${kind === 'new' ? '新词学习' : '旧词复习'}</strong>${small('settings', 'SlidersHorizontal', '发音设置')}</div>
 <div class="row completion"><progress aria-label="本组已完成词数" value="${s.finished}" max="${s.total}"></progress>${s.finished} / ${s.total}</div>
 <div class="word">${kind === 'new' ? btn('pick', icon('BookOpen', 16) + scopeTitle(state.scope) + icon('ChevronDown', 14), 'quiet') : '<small>全部书籍</small>'}<h1 lang="en">${w.word}</h1><div class="row ipa">${w.ipa ? '/' + w.ipa + '/' : ''} ${sound(w)}</div></div>
 <div class="question">${a ? feedback : prompt}</div><footer class="actions">${buttons}</footer></div>`;
}

function syncSavedLink(id) {
  lookup.querySelector('.saved-link')?.remove();
  if (saved(id))
    lookup
      .querySelector('.save')
      ?.insertAdjacentHTML('beforebegin', btn('seeSaved', '查看词条', 'quiet saved-link', id));
  positionLookup();
}
function showCard(item) {
  hideLookup();
  selection = item;
  for (const token of item.tokens || [item.el]) token.classList.add('marked');
  const { w, surface, example: ex, phrase, zh } = item;
  const head = phrase ? '选区翻译' : w?.word || surface;
  const candidates =
    surface?.toLowerCase() === 'leaves' && w
      ? '<div class="row candidates">' +
        ['leaf', 'leave'].map((key) => chip(key, 'candidate', key, key === w.word)).join('') +
        '</div>'
      : '';
  const meta = w
    ? `<div class="phonetic">${w.ipa ? '/' + w.ipa + '/' : ''}${sourceForm(surface, w.word)}</div>`
    : '';
  const unknown = `<div class="missing"><span>暂无词典释义</span>${hintFor(surface) ? btn('explain', '结合原句解释' + icon('ArrowRight', 15), 'quiet') : ''}</div>`;
  const content = phrase
    ? `<section class="context"><p class="passage" lang="en">${escapeText(phrase)}</p>${translationUI(zh, null, '翻译选区')}</section>`
    : meta + candidates + (w ? definitions(w) : unknown) + example(ex, '');
  lookup.innerHTML = `<div class="lookup-top between"><div class="row"><h2 lang="${phrase ? 'zh' : 'en'}">${escapeText(head)}</h2>${w ? sound(w) : ''}</div><div class="row">${w ? saveButton(w.id) : ''}${small('dismiss', 'X', '关闭查词')}</div></div><div class="lookup-scroll">${content}</div>`;
  lookup.hidden = false;
  if (w && saved(w.id)) syncSavedLink(w.id);
  else positionLookup();
}
function hintFor(surface) {
  return {
    wetherwick: '这里指刻在石头上的名字，可能是地名。仅凭这句话还无法确定。',
    hypos: '这里指主人公心情低落、烦闷的状态。',
    cato: '指古罗马政治人物小加图。这里借他的故事与叙述者出海的选择作对照。',
    manhattoes: '这里指曼哈顿一带，叙述者正在描绘这座被水环绕的城市。',
    battery: '在这段纽约的描写中，可能指曼哈顿南端的炮台公园。',
  }[surface?.toLowerCase()];
}
function explainWord(v, b) {
  if (fault === 'explainFail') {
    fault = '';
    b.textContent = '解释失败，重试';
    return;
  }
  const hint = hintFor(selection.surface);
  b.disabled = true;
  b.textContent = '正在解释…';
  setTimeout(() => {
    if (!b.isConnected || lookup.hidden) return;
    b.closest('.missing').outerHTML = `<div class="ai"><strong>AI 释义</strong>${hint}</div>`;
    positionLookup();
  }, 350);
}
function refineRevision() {
  main.classList.toggle('collection', view === 'favorites');
  if (view === 'favorites' && $('#list')) {
    const title = main.querySelector('.pagehead small');
    title.textContent = filtered().length + ' 词';
    const list = $('#list');
    list.style.height = Math.max(200, innerHeight - list.getBoundingClientRect().top - 14) + 'px';
    if (limit < 24 && filtered().length > limit) appendRows();
    list.scrollTop = listScroll;
  }
  if (view === 'learn') {
    const status = main.querySelector('.resume .status');
    if (status)
      status.textContent = status.textContent
        .replace('当前范围还有 ', '')
        .replace('当前范围已学完，可以切换书籍', '本组已学完');
  }
  const recovery = main.querySelector('.recovery .blank p');
  if (recovery && fault.endsWith('Load')) recovery.remove();
  if (view === 'finish' && $('.summary p')) {
    const p = $('.summary p');
    if (fault === 'partial') p.textContent = '本组已完成 4 词。';
    else if (fault === 'blocked') p.textContent = '请回到学习首页重试。';
    else p.textContent = p.textContent.replace('，当前任务已完成。', '。');
  }
}
function installRevision() {
  // RD-09 publishes a modal-specific observer. This route owns its full-page controls.
  detailObserver.disconnect();
  errors.shelfFail[1] = '已导入的书籍仍保留。';
  errors.readFail[1] = '已保留上次阅读位置。';
  errors.favoriteFail[1] = '请检查网络后重试。';
  errors.learnFail[1] = '已提交的进度仍保留。';
  rowMarkup = compactRow;
  openDetail = openWord;
  showDetail = wordPage;
  stepDetail = switchWord;
  openLookup = showCard;
  pages.quiz = practice;
  delete actions.redo;
  pages.system = () =>
    system().replaceAll('#f6dfa0', '#dce5d6').replace('46 / 19', '41 / 17').replace('例句 22', '例句 21');
  const showNotice = toast;
  toast = (message) => {
    if (!['已移出书架', '已放入书架', '已取消收藏'].includes(message)) showNotice(message);
  };
  const original = { ...actions };
  Object.assign(actions, {
    back: leaveWord,
    save(v, b) {
      original.save(v, b);
      if (selection && !lookup.hidden) positionLookup();
    },
    restore() {
      const savedPlace = baseline?.detailHistory;
      const id = baseline?.word;
      if (savedPlace) baseline.word = null;
      original.restore();
      if (savedPlace) {
        history.replaceState(savedPlace, '', '#word-' + id);
        openWord(id, false);
      }
    },
    seeSaved(v) {
      const from = 'read/' + bookId;
      resetList();
      go('favorites', false);
      history.replaceState({ from, origin: +v, offset: 0 }, '', '#word-' + v);
      openWord(+v, false);
    },
    remove(v) {
      if (fault === 'removeFail') {
        fault = '';
        return detailProblem('取消失败', 'remove', v, '重试');
      }
      if (+v !== opened) return;
      if (Object.values(state.sessions).some((s) => s.unconfirmed && s.queue[0] === opened))
        return detailProblem('上次提交待核对', 'go', 'learn', '去学习');
      const i = filtered().findIndex((r) => r.id === opened);
      removeSaved(opened);
      const next = filtered()[i] || filtered()[i - 1];
      if (next) {
        history.replaceState({ ...history.state, origin: next.id }, '', '#word-' + next.id);
        wordPage(next.id);
      } else leaveWord();
    },
    step(v) {
      if (fault === 'nextPage' && +v === 1 && opened === 11) {
        fault = '';
        return detailProblem('加载失败', 'step', 1, '重试');
      }
      switchWord(v);
    },
    candidate(v) {
      const w = wordMap.get(v);
      if (w && selection) showCard({ ...selection, w });
    },
    explain: explainWord,
    translate(v, b) {
      const p = b.nextElementSibling;
      if (!p.dataset.zh && !p.hasAttribute('data-ready')) {
        b.textContent = '暂无译文';
        b.disabled = true;
        return;
      }
      original.translate(v, b);
    },
    day() {
      modal('今日统计', '<p>每日凌晨 4 点更新（北京时间）。</p>');
    },
  });
  document.addEventListener(
    'change',
    (e) => {
      if (!e.target.closest('.jump-word')) return;
      e.stopImmediatePropagation();
      const id = Number(e.target.value);
      history.replaceState(history.state, '', '#word-' + id);
      wordPage(id);
    },
    true,
  );
  window.addEventListener('resize', () => {
    if (view === 'favorites' && !entry.open && $('#list')) {
      listScroll = $('#list').scrollTop;
      refineRevision();
    }
  });
  const launchScene = runScene;
  runScene = (id) => {
    const detailHistory = !activeScene && entry.open && history.state;
    const result = launchScene(id);
    if (baseline && detailHistory) baseline.detailHistory = detailHistory;
    return result;
  };
  actions.scene = runScene;
  const baseModal = modal;
  modal = (title, body, cls) => {
    baseModal(title, body, cls);
    if (cls === 'prefs') panel.querySelector('.reset-type')?.parentElement.querySelector('small')?.remove();
    if ($('#query')) panel.querySelector('.search').previousElementSibling?.remove();
  };
  const baseDraft = updateDraft;
  updateDraft = (el) => {
    baseDraft(el);
    if ($('[data-act=apply]').disabled) $('#switch-note').textContent = '暂无待学新词';
  };
}
