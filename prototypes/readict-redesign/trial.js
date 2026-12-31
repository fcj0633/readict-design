// RD-11 uses the same reading furniture and modal vocabulary as RD-09.
let engine = null,
  returnWord = null,
  refreshEngine = 0,
  engineObserver = null;
let resetting = false;
const revised = document.documentElement.dataset.revision === '2';
const trialKey = revised ? 'readict.rd12.session.v2' : 'readict.rd11.session.v1';
const engineHost = () => $('#engine');
const useEngine = () => view === 'read' && ['moby', 'fixture'].includes(books[bookId]?.dataset);
const trialLexicon = {
  waterward: ['adv.', '朝水边，向水面'],
  street: ['n.', '街道'],
  downtown: ['n.', '市中心'],
  wave: ['n.', '波浪，海浪'],
  breeze: ['n.', '微风'],
  ishmael: ['n.', '以实玛利，叙述者的名字'],
  year: ['n.', '年'],
  ago: ['adv.', '以前'],
  mind: ['v.', '介意，在意'],
  money: ['n.', '钱，货币'],
  particular: ['adj.', '特别的，特定的'],
  interest: ['v.', '使感兴趣'],
  world: ['n.', '世界'],
  watery: ['adj.', '水的，充满水的'],
  thought: ['v.', '想，认为'],
  way: ['n.', '方式，道路'],
  drive: ['v.', '驱赶，驱使'],
  spleen: ['n.', '郁闷，坏脾气', '脾脏'],
  regulate: ['v.', '调节，使有规律'],
  circulation: ['n.', '循环，流通'],
  whenever: ['conj.', '每当'],
  myself: ['pron.', '我自己'],
  grow: ['v.', '逐渐变得，生长'],
  mouth: ['n.', '嘴，口'],
  november: ['n.', '十一月'],
  soul: ['n.', '心灵，灵魂'],
  involuntarily: ['adv.', '不由自主地'],
  pause: ['v.', '停顿，暂停'],
  coffin: ['n.', '棺材'],
  warehouse: ['n.', '仓库'],
  rear: ['n.', '后部，末尾'],
  funeral: ['n.', '葬礼'],
  moral: ['adj.', '道德的'],
  principle: ['n.', '原则，准则'],
  prevent: ['v.', '阻止，预防'],
  deliberately: ['adv.', '故意地'],
  step: ['v.', '迈步，踏入'],
  methodically: ['adv.', '有条不紊地'],
  substitute: ['n.', '替代物'],
  pistol: ['n.', '手枪'],
  philosophical: ['adj.', '哲学的，达观的'],
  flourish: ['n.', '夸张的动作'],
  quietly: ['adv.', '安静地，悄悄地'],
  degree: ['n.', '程度，等级'],
  cherish: ['v.', '怀有，珍爱'],
  ocean: ['n.', '海洋'],
  island: ['n.', '岛，岛屿'],
  city: ['n.', '城市'],
  insular: ['adj.', '岛屿的，孤立的'],
  wharf: ['n.', '码头'],
  shore: ['n.', '岸，海滨'],
  whale: ['n.', '鲸'],
  sea: ['n.', '海洋，大海'],
  water: ['n.', '水，水域'],
  captain: ['n.', '船长'],
  voyage: ['n.', '航行，航程'],
  mast: ['n.', '桅杆'],
  deck: ['n.', '甲板'],
  harpoon: ['n.', '捕鲸叉'],
  sailor: ['n.', '水手'],
  toward: ['prep.', '向，朝着'],
  business: ['n.', '生意，事务'],
  sentence: ['n.', '句子'],
  bold: ['adj.', '粗体的，大胆的'],
  reader: ['n.', '读者'],
  children: ['n.', '孩子们'],
  arrived: ['v.', '抵达'],
  image: ['n.', '图像，插图'],
};
const variants = {
  streets: 'street',
  waves: 'wave',
  breezes: 'breeze',
  years: 'year',
  driving: 'drive',
  regulating: 'regulate',
  pausing: 'pause',
  warehouses: 'warehouse',
  growing: 'grow',
  stepping: 'step',
  wharves: 'wharf',
  whales: 'whale',
  sailing: 'sail',
  ships: 'ship',
};
const extraGloss = [
  ['Right and left, the streets', '无论往左还是往右，街道都会把你带到水边。'],
  [
    'Whenever I find myself',
    '每当我发现自己沉着脸，心中像是阴冷潮湿、细雨绵绵的十一月，每当我不由自主地在棺材铺前停步，跟在遇见的送葬队伍后面，尤其当我郁闷得几乎忍不住走上街去，挨个打落人们的帽子时，我就知道该尽快出海了。',
  ],
  ['This is my substitute', '这是我用来代替手枪和子弹的办法。'],
  ['With a philosophical', '加图以哲人的姿态扑向剑锋，我则静静地登上船。'],
  [
    'If they but knew',
    '如果人们明白自己的心，他们就会知道，几乎所有人都在某种程度上和我一样，对海洋怀有相似的感情。',
  ],
  ['Dr. Smith arrived', '史密斯医生在下午三点十四分抵达。'],
  ['He said,', '他说：“孩子们正朝那座老房子跑去。”'],
  ['This is a bold', '这是一个使用了粗体并精心排版的句子。'],
  ['A broken word', '一个单词被拆分在多个行内节点中。'],
];
function gloss(sentence) {
  return [...seaGloss, ...extraGloss].find(([prefix]) => sentence.startsWith(prefix))?.[1] || '';
}
function restoreTrial() {
  Object.assign(phraseBook, {
    'some years ago': '若干年前',
    'never mind': '不必在意',
    'on shore': '在岸上',
    'a little': '一会儿，一点儿',
    'the watery part of the world': '这个世界被水覆盖的部分',
    'right and left': '左右两边',
  });
  for (const [word, [pos, ...defs]] of Object.entries(trialLexicon)) {
    if (wordMap.has(word)) continue;
    const item = { word, id: samples.length, pos, defs, kind: 'new' };
    wordMap.set(word, item);
    samples.push(item);
  }
  const phonetics = {
    sail: 'seɪl',
    shore: 'ʃɔːr',
    purse: 'pɜːrs',
    ocean: 'ˈoʊʃən',
    money: 'ˈmʌni',
    whale: 'weɪl',
    world: 'wɜːrld',
    broken: 'ˈbroʊkən',
    wharf: 'wɔːrf',
    spleen: 'spliːn',
    wave: 'weɪv',
    watery: 'ˈwɔːtəri',
    circulation: 'ˌsɜːrkjəˈleɪʃən',
  };
  for (const [word, ipa] of Object.entries(phonetics)) {
    const item = wordMap.get(word);
    if (item && !item.ipa) Object.assign(item, { ipa, trialVoice: true });
  }
  if (revised) registerWords();
  try {
    const data = JSON.parse(sessionStorage.getItem(trialKey));
    if (data?.state?.trial) {
      state = data.state;
      kind = data.kind;
      completed = data.completed;
      source = data.source;
      order = data.order;
      limit = data.limit;
      mask = data.mask;
      listScroll = data.listScroll;
      return;
    }
  } catch {}
  state.trial = true;
  state.recent = [3, 0, 2];
  state.volumes = [3, 0, 2, 1, 4, 5];
  state.fresh = [3];
  state.saved = state.saved.filter((row) => !row.examples.some((ex) => ex.bookTitle === books[3].title));
  if (revised) addWordLibrary();
  state.scope = [3];
  state.sessions = {};
  state.today = { new: 0, due: 0 };
}
function rememberTrial() {
  if (resetting || !state.trial || activeScene || books.length !== 6) return;
  try {
    sessionStorage.setItem(
      trialKey,
      JSON.stringify({
        state,
        kind,
        completed,
        source,
        order,
        limit,
        mask,
        listScroll: entry.open ? listScroll : ($('#list')?.scrollTop ?? listScroll),
      }),
    );
  } catch {}
}
function disposeEngine() {
  clearTimeout(refreshEngine);
  engineObserver?.disconnect();
  engineObserver = null;
  engine?.dispose();
  engine = null;
}
function engineKey(key, focused = false) {
  if (panel.open || entry.open || gallery.open) return false;
  if (key === 'Escape') {
    engine?.clear?.();
    hideLookup();
    engineHost()?.focus({ preventScroll: true });
    return true;
  }
  if (key === 'Tab' && selection) {
    lookup.querySelector('button')?.focus();
    return true;
  }
  if (key === 'g' || key === 'G') {
    showGallery();
    return true;
  }
  if (key === 'Enter' && focused) {
    if (selection) lookup.querySelector('button')?.focus();
    else engine?.firstWord?.();
    return true;
  }
  if (['ArrowRight', 'ArrowLeft', 'PageUp', 'PageDown'].includes(key)) {
    actions.turn(['ArrowRight', 'PageDown'].includes(key) ? 1 : -1);
    return true;
  }
  return false;
}
function realLookup(info, rects) {
  const markers = rects.map((rect) => ({
    classList: {
      add() {
        /* Highlight is painted inside the EPUB frame. */
      },
    },
    getBoundingClientRect: () => rect,
  }));
  const el = markers[0];
  if (info.phrase) {
    const zh = phraseBook[normalizePhrase(info.phrase)] || (info.wholeSentence ? gloss(info.phrase) : '');
    return openLookup({ el, tokens: markers, phrase: info.phrase, zh });
  }
  const { surface, sentence, wordStart } = info;
  const key = surface.toLowerCase();
  const w = lookupWord(surface) || wordMap.get(variants[key]);
  const example = {
    ...savedExample(bookId, sentence, surface, wordStart, gloss(sentence)),
    ...info,
    book: bookId,
    source: books[bookId].dataset,
  };
  const match = w && saved(w.id)?.examples.find((ex) => ex.cfi === info.cfi && ex.source === example.source);
  if (match?.translation) example.translation = match.translation;
  openLookup({ el, w, surface, example });
  if (w && saved(w.id)) addSavedAction(w.id);
}
function addSavedAction(id) {
  if (revised) return syncSavedLink(id);
  const root = lookup;
  if (!root || root.querySelector('.saved-link')) return;
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="saved-link between"><span>${icon('CircleCheck', 16)}已加入收藏</span>${btn('seeSaved', '查看词条' + icon('ChevronRight', 15), 'quiet', id)}</div>`,
  );
  positionLookup();
}
function engineConfig() {
  const source = books[bookId].dataset;
  const mark = state.places?.[source];
  const intent = returnWord;
  returnWord = null;
  const chapter = intent?.chapter ?? mark?.chapter ?? state.positions[bookId];
  const host = engineHost();
  const ready = (value) => {
    host.dataset.ready = String(value);
  };
  ready(false);
  return {
    source,
    chapter,
    cfi: intent?.cfi || mark?.cfi,
    returnWord: intent,
    prefs: { ...state.prefs, revised },
    key: engineKey,
    close: hideLookup,
    select: realLookup,
    failed: () => {
      ready(false);
    },
    found: () => !revised && toast('已定位到收藏的原句'),
    fallback: () => toast('原位置暂时无法定位，请在本章查找'),
    moved(place) {
      if (!host.isConnected) return;
      ready(true);
      state.places ??= {};
      state.places[source] = place;
      state.positions[bookId] = place.chapter;
      state.fractions ??= {};
      state.fractions[bookId] = place.page / place.total;
      const title = chapterAt(bookId, place.chapter)[0];
      $('.chapter-index').textContent = 'Chapter ' + (place.chapter + 1);
      $('.chapter-index').hidden = place.chapter === 135 && source === 'moby';
      $('.chapter-title').innerHTML = title;
      $('.chapter-title').title = $('.chapter-title').textContent;
      $('.counter').textContent = `本章 ${place.page} / ${place.total} 页`;
      $('.ratio').textContent = '已读 ' + bookProgress(bookId) + '%';
      for (const b of main.querySelectorAll('[data-act=turn]'))
        b.disabled = +b.dataset.value < 0 ? place.first : place.final;
      commit();
    },
  };
}
function mountEngine() {
  const host = engineHost();
  engine = BookTrial.mount(host, engineConfig());
}
function setEnginePref(value) {
  hideLookup();
  const [key, v] = value.split(':');
  if (key === 'default') state.prefs = { ...readingDefaults(), theme: state.prefs.theme };
  else state.prefs[key] = Number(v) || v;
  document.body.dataset.theme = state.prefs.theme;
  $('.paper').style.setProperty('--measure', measure(state.prefs.width));
  setPrefs();
  panel.querySelector('[data-value="' + value + '"]').focus({ preventScroll: true });
  commit();
  clearTimeout(refreshEngine);
  refreshEngine = setTimeout(() => {
    if (engine) engine.update(engineConfig());
  }, 125);
}
function refineView() {
  if (view === 'read' && useEngine()) {
    for (const b of main.querySelectorAll('[data-act=turn]')) b.disabled = true;
  }
  if (view === 'quiz' && now()) {
    const phase = state.stages[now().id] ?? (kind === 'due' ? 2 : 0);
    $('.study-top strong').textContent =
      kind === 'due' ? '到期复习' : ['选择释义', '结合原句回忆', '独立回忆'][phase];
    const progress = $('.completion progress');
    progress.nextSibling.textContent = '已完成 ' + group().finished + ' / ' + group().total + ' 词';
    const step = $('.study footer [data-act=next]');
    if (step && group().queue.length === 1) {
      step.textContent = phase === 2 && group().answer?.correct ? '完成本组' : '继续练习';
    }
  }
  if (view === 'finish' && state.places?.moby && state.volumes.includes(3))
    $('.summary .actions')?.insertAdjacentHTML('beforeend', btn('read', '继续阅读《白鲸》', 'quiet', 3));
}
function hasSource(ex) {
  return (
    ex?.cfi &&
    state.volumes.includes(ex.book) &&
    (books[ex.book]?.dataset === ex.source || (ex.book === 3 && ex.source === 'moby'))
  );
}
function installTrial() {
  restoreTrial();
  Object.assign(books[3], {
    dataset: 'moby',
    chapters: BookTrial.mobyTitles.map((name) => [escapeText(name), []]),
  });
  chapterBase[3] = 1;
  state.positions[3] = state.places?.moby?.chapter ?? 0;
  window.addEventListener('pagehide', rememberTrial);
  window.addEventListener('resize', () => {
    if (engine) {
      hideLookup();
      engine.clear?.();
    }
  });
  const defaultReader = pages.read;
  pages.read = () => {
    if (!useEngine()) return defaultReader();
    return defaultReader().replace(
      /<div class="prose"[\s\S]*?<footer/,
      `<div id="engine" tabindex="0" aria-label="电子书正文，Enter 查词"></div><footer`,
    );
  };
  // Keep reset separate from the production-like reading controls.
  new MutationObserver(() => {
    const note = gallery.querySelector('footer small');
    if (activeScene || !note) return;
    note.replaceWith(
      Object.assign(document.createElement('button'), { className: 'quiet', textContent: '重置本页试读' }),
    );
    gallery.querySelector('footer button').dataset.act = 'resetTrial';
  }).observe(gallery, { childList: true });
  const original = { ...actions };
  Object.assign(actions, {
    resetTrial(v, button) {
      if (v !== 'confirm') {
        button.textContent = '确认清空本页试读记录';
        button.dataset.value = 'confirm';
        return;
      }
      resetting = true;
      try {
        sessionStorage.removeItem(trialKey);
      } catch {}
      history.replaceState(null, '', '#read/3');
      location.reload();
    },
    turn(v) {
      if (engine) engine.turn?.(+v);
      else original.turn(v);
    },
    page(v) {
      if (!engine) return original.page(v);
      panel.close();
      engine.chapter?.(+v);
    },
    pref(v) {
      if (!engine) return original.pref(v);
      setEnginePref(v);
    },
    dismiss() {
      hideLookup();
      engine?.clear?.();
    },
    save(v, b) {
      if (saved(+v)) {
        if (Object.values(state.sessions).some((s) => s.unconfirmed && s.queue[0] === +v))
          return toast('请先核对本题提交结果');
      }
      const adding = !saved(+v);
      original.save(v, b);
      if (adding && saved(+v) && selection?.example?.cfi) addSavedAction(+v);
      else lookup.querySelector('.saved-link')?.remove();
    },
    seeSaved(v) {
      resetList();
      go('favorites');
      openDetail(+v);
    },
    returnToWord(v) {
      const ex = saved(opened)?.examples[+v];
      if (!hasSource(ex)) return;
      returnWord = ex;
      entry.close();
      state.recent = [ex.book, ...state.recent.filter((n) => n !== ex.book)];
      go('read/' + ex.book, true);
    },
    toStudy(v) {
      const row = saved(+v),
        id = row?.examples[0]?.book;
      if (!row) return;
      if (!state.sessions.new && id != null && state.volumes.includes(id)) state.scope = [id];
      entry.close();
      go('learn', true);
      if (state.sessions.new && !state.sessions.new.queue.includes(+v))
        toast('请先完成当前组，或切换新词来源');
    },
    deleteBook() {
      const source = books[managed]?.dataset;
      original.deleteBook();
      if (source && !state.volumes.includes(managed) && state.places) {
        delete state.places[source];
        commit();
      }
    },
  });
  window.addEventListener(
    'click',
    (e) => {
      if (!engine || panel.open || gallery.open || e.target.closest('dialog,#lookup')) return;
      if (e.target.matches('.paper')) {
        e.stopPropagation();
        const box = engineHost().getBoundingClientRect();
        if (!selection && e.clientY >= box.top && e.clientY <= box.bottom) {
          if (e.clientX < box.left) actions.turn(-1);
          if (e.clientX > box.right) actions.turn(1);
        }
        hideLookup();
      }
      engine?.clear?.();
    },
    true,
  );
  if (!revised) new MutationObserver(extendDetail).observe(entry, { childList: true });
}
function extendDetail() {
  if (!entry.open || !saved(opened) || entry.querySelector('.study-link')) return;
  const row = saved(opened);
  for (const [i, ex] of row.examples.entries()) {
    if (!hasSource(ex)) continue;
    const box = entry.querySelector('[data-example="' + i + '"]');
    box?.insertAdjacentHTML(
      'beforeend',
      btn(
        'returnToWord',
        icon('BookOpen', 15) + '回到原文 · 第 ' + (ex.chapter + 1) + ' 章',
        'quiet origin-link',
        i,
      ),
    );
  }
  const end = entry.querySelector('.end-actions');
  if (!end) return;
  if (row.examples.some(hasSource) && samples[opened].kind === 'new' && !state.done.includes(opened)) {
    end.insertAdjacentHTML(
      'afterbegin',
      btn('toStudy', '去学习' + icon('ArrowRight', 16), 'quiet study-link', opened),
    );
  }
}
