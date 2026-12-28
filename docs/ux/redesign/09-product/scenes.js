const catalog = [
  [
    '书架',
    'LibraryBig',
    [
      ['shelf', '在读与最近阅读'],
      ['empty', '第一次使用'],
      ['one', '只有一本书'],
      ['newBooks', '尚未阅读'],
      ['many', '多书与缺失封面'],
      ['search', '搜索无结果'],
      ['import', '导入 EPUB'],
      ['importing', '导入进度'],
      ['badImport', '导入失败'],
      ['delete', '移除失败与重试'],
      ['shelfLoad', '书架加载中'],
      ['shelfFail', '书架断网'],
    ],
  ],
  [
    '阅读',
    'BookOpen',
    [
      ['moby', '《白鲸》真实 EPUB'],
      ['fixture', '插图与行内样式'],
      ['read', '默认排版'],
      ['toc', '章节目录'],
      ['prefs', '调整排版'],
      ['night', '夜读'],
      ['last', '章节末页'],
      ['readFail', '章节打开失败'],
      ['resumeFail', '进度失效'],
    ],
  ],
  [
    '查词',
    'translate',
    [
      ['lookup', '查词与收藏'],
      ['poly', '多义词'],
      ['variant', '词形候选'],
      ['unknown', '未收录词'],
      ['explainFail', '语境解释失败'],
      ['translated', '翻译原句'],
      ['phrase', '短语翻译'],
      ['translateFail', '翻译失败'],
      ['lookupFail', '查词超时'],
      ['saveFail', '收藏写入失败'],
    ],
  ],
  [
    '收藏',
    'Bookmark',
    [
      ['favorites', '浏览词表'],
      ['detail', '多义词与多本书'],
      ['long', '长原句与大字号'],
      ['filter', '来源与排序'],
      ['mask', '遮挡释义'],
      ['noMatch', '来源无结果'],
      ['noAudio', '发音不可用'],
      ['snapshot', '历史释义'],
      ['nextPage', '跨页换词失败'],
      ['removeFail', '取消收藏失败'],
      ['noWords', '未收藏'],
      ['favoriteLoad', '词表加载中'],
      ['favoriteFail', '词表断网'],
    ],
  ],
  [
    '学习',
    'GraduationCap',
    [
      ['learn', '今日学习与续学'],
      ['pick', '切换来源'],
      ['single', '单词完整练习'],
      ['paused', '中途暂停'],
      ['choice', '四选一'],
      ['wrong', '答错后核对'],
      ['recall', '结合原句回忆'],
      ['independent', '独立回忆'],
      ['revise', '纠正判断'],
      ['due', '已有复习流程'],
      ['submitFail', '提交待核对'],
      ['finish', '本组结算'],
      ['partial', '部分完成'],
      ['blocked', '结算异常'],
      ['done', '今日学完'],
      ['uncertain', '统计待核对'],
      ['noStudy', '暂无学习词'],
      ['learnLoad', '任务加载中'],
      ['learnFail', '恢复失败'],
    ],
  ],
  [
    '账户与设置',
    'user',
    [
      ['account', '个人账户'],
      ['conflict', '偏好冲突'],
      ['contact', '验证联系方式'],
      ['change', '修改密码'],
      ['login', '登录'],
      ['loginFail', '登录失败'],
      ['register', '注册'],
      ['forgot', '找回密码'],
      ['reset', '重设密码'],
      ['expired', '登录失效'],
    ],
  ],
  ['设计规范', 'grid', [['system', '颜色、排版与组件']]],
];
let category = 0;
const sceneName = (id) => catalog.flatMap((x) => x[2]).find((x) => x[0] === id)?.[1];
function scenarioButton(compact = false) {
  return btn(
    'gallery',
    icon('grid', 17) + (compact ? '' : `<span>${activeScene ? '切换场景' : '体验场景'}</span>`),
    compact ? 'icon scene-open' : 'scene-open',
    '',
    '体验场景 · G',
  );
}
function showGallery(v) {
  if (v !== undefined) category = +v;
  else
    category = Math.max(
      0,
      catalog.findIndex((x) => x[2].some(([k]) => k === (activeScene || view))),
    );
  halt();
  gallery.innerHTML = `<header class="between"><h2 id="gallery-title">体验场景</h2>${small('dismissGallery', 'X', '关闭场景')}</header>
 <div class="gallery-body"><div class="topics">${catalog.map(([name, i], n) => btn('category', icon(i, 18) + name, '', n, '', `aria-pressed="${category === n}"`)).join('')}</div>
 <div class="routes">${catalog[category][2].map(([id, label]) => btn('scene', label + icon(activeScene === id ? 'CircleCheck' : 'ChevronRight', 16), '', id, '', `aria-pressed="${activeScene === id}"`)).join('')}</div></div>
 <footer class="between"><small>${activeScene ? '当前场景 · ' + sceneName(activeScene) : '按 G 随时切换。每个场景使用独立样本。'}</small>${activeScene ? btn('restore', '返回原体验', 'primary') : btn('dismissGallery', '继续体验', 'outline')}</footer>`;
  if (!gallery.open) gallery.showModal();
  else gallery.querySelector('.topics button[aria-pressed="true"]').focus({ preventScroll: true });
}
function sceneRead(word) {
  go('read/0', true);
  if (!word) return;
  for (let i = 0; i < sheets.length; i++) {
    displaySheet(i, false);
    const token = [...main.querySelectorAll('.token')].find((t) => t.textContent.toLowerCase() === word);
    if (token) {
      lineLookup(token);
      return;
    }
  }
}
const originalBooks = books.map((b) => ({ ...b }));
function switchContext() {
  openSequence++;
  gallery.close();
  panel.close();
  entry.close();
  opened = null;
  fault = '';
  resetList();
  countShown = 12;
  kind = 'new';
  completed = 0;
  message = '';
  channel = 'email';
  returnPage = 'shelf';
}
function runScene(id) {
  if (!sceneName(id)) return go('shelf', true);
  if (!activeScene)
    baseline = {
      state,
      books: books.slice(),
      page: view || 'shelf',
      bookId,
      kind,
      completed,
      source,
      order,
      mask,
      listScroll: $('#list')?.scrollTop || 0,
      limit,
      word: entry.open ? opened : null,
    };
  switchContext();
  books.splice(0, books.length, ...originalBooks.map((b) => ({ ...b })));
  state = freshState();
  activeScene = id;
  history.replaceState(null, '', '#shelf');
  const section = catalog.findIndex((x) => x[2].some(([k]) => k === id));
  if (errors[id]) {
    fault = id;
    return go(errors[id][2], true);
  }
  if (section === 0) {
    if (id === 'empty') state.volumes = state.recent = [];
    if (id === 'one') {
      state.volumes = [0];
      state.recent = [0];
    }
    if (id === 'newBooks') {
      state.recent = [];
      state.fresh = [...state.volumes];
    }
    if (id === 'many') {
      state.recent = [0];
      for (const title of [
        'The Adventures of Sherlock Holmes',
        'A Tale of Two Cities',
        'The Wind in the Willows',
        'North and South',
        'The Curious Case of an Unusually Long Book Title in a Very Small Library',
        'A Room with a View',
        'The Moonstone',
        'Persuasion',
        'The Railway Children',
      ]) {
        const n = books.length;
        books.push({ id: n, title, author: '试读样本', sample: 1 });
        state.positions[n] = 0;
        chapterBase[n] = 1;
        progressBase[n] = 0;
        state.volumes.push(n);
        state.fresh.push(n);
      }
      state.volumes.unshift(...state.volumes.splice(6, 4));
    }
    go('shelf', true);
    if (id === 'search') {
      $('#find').value = 'Orchard';
      updateShelf();
    }
    if (id === 'import') actions.importer();
    if (id === 'importing') actions.progressDemo();
    if (id === 'badImport') importProblem('书籍目录不完整，请重新选择 EPUB。');
    if (id === 'delete') {
      fault = 'delete';
      actions.manage(0);
      actions.deleteAsk();
    }
    return;
  }
  if (section === 1) {
    if (['moby', 'fixture'].includes(id)) {
      go('shelf', true);
      return importBook(id);
    }
    if (id === 'night') state.prefs.theme = 'dark';
    sceneRead();
    if (id === 'last') displaySheet(sheets.length - 1);
    if (id === 'toc' || id === 'prefs') actions[id]();
    return;
  }
  if (section === 2) {
    if (id === 'unknown' || id === 'explainFail') state.positions[0] = 2;
    sceneRead(
      {
        unknown: 'wetherwick',
        explainFail: 'wetherwick',
        poly: 'light',
        variant: 'leaves',
        phrase: 'sudden',
      }[id] || 'silence',
    );
    if (id === 'lookupFail') lookupProblem();
    if (id === 'explainFail') {
      fault = id;
      lookup.querySelector('[data-act=explain]').click();
    }
    if (id === 'saveFail') {
      fault = 'saveFail';
      lookup.querySelector('.save').click();
    }
    if (id === 'phrase') {
      const el = selection.el;
      const tokens = [...main.querySelectorAll('.token')];
      const start = tokens.indexOf(el);
      openLookup({
        el,
        tokens: tokens.slice(start - 1, start + 4),
        phrase: 'a sudden flutter of wings',
        zh: '翅膀突然扑扇了几下',
      });
    }
    if (id === 'translateFail' || id === 'translated') {
      state.fail = id === 'translateFail';
      lookup.querySelector('[data-act=translate]').click();
    }
    return;
  }
  if (id === 'noWords' || id === 'noStudy') {
    state.saved = [];
    state.sessions = {};
    state.today = { new: 0, due: 0 };
  }
  if (section === 3) {
    if (id === 'noMatch') {
      source = 5;
      state.saved = state.saved.filter((r) => !r.examples.some((e) => e.bookTitle === books[5].title));
    }
    if (id === 'filter') {
      source = 0;
      order = 'old';
    }
    if (id === 'mask') mask = true;
    if (id === 'long') {
      state.scale = 2;
      const sentence =
        'Even as the light faded across the distant hills, the reader remained by the window, slowly turning the pages of a book whose familiar words had followed her through the many seasons of her life.';
      saved(6).examples.unshift(
        savedExample(
          2,
          sentence,
          'light',
          sentence.indexOf('light'),
          '远山的光渐渐暗下去，她仍坐在窗边，慢慢翻动那本陪自己度过许多年的书。',
        ),
      );
    }
    go('favorites', true);
    if (['snapshot', 'removeFail', 'nextPage', 'noAudio'].includes(id)) fault = id;
    if (['detail', 'long', 'snapshot', 'removeFail', 'nextPage', 'noAudio'].includes(id))
      openDetail(id === 'nextPage' ? 11 : 6);
    if (id === 'removeFail') actions.remove(6);
    if (id === 'nextPage') actions.step(1);
    return;
  }
  if (section === 4) {
    if (id === 'uncertain') state.uncertain = true;
    if (id === 'done') {
      state.done = state.saved.map((r) => r.id);
      state.sessions = {};
      state.today = { new: 11, due: 4 };
    }
    go('learn', true);
    if (id === 'pick') return picker();
    if (id === 'paused') {
      state.sessions.new.answer = { correct: true, guess: samples[0].defs[0] };
      state.sessions.new.paused = true;
      render();
      return;
    }
    if (['finish', 'partial', 'blocked'].includes(id)) {
      completed = { finish: 10, partial: 4, blocked: 0 }[id];
      fault = id;
      delete state.sessions.new;
      state.done = state.saved
        .filter((r) => samples[r.id].kind === 'new')
        .slice(0, completed)
        .map((r) => r.id);
      state.scope = [];
      state.today.new = completed;
      return go('finish', true);
    }
    if (id === 'due') return start('due');
    if (id === 'single') {
      state.scope = [5];
      delete state.sessions.new;
      return start('new');
    }
    if (['choice', 'wrong', 'recall', 'independent', 'revise', 'submitFail'].includes(id)) {
      state.stages[0] = { recall: 1, independent: 2, revise: 1, submitFail: 2 }[id] || 0;
      start('new');
      if (id === 'wrong') answer('0');
      if (id === 'revise') answer('yes');
      if (id === 'submitFail') {
        answer('yes');
        fault = id;
        actions.next();
      }
    }
    return;
  }
  if (section === 5) {
    if (id === 'account' || id === 'conflict') {
      if (id === 'conflict') fault = id;
      return go('account', true);
    }
    if (id === 'loginFail') {
      return authStep('login', '登录失败，请检查账号与密码后重试。');
    }
    if (id === 'expired') {
      returnPage = 'favorites';
      return authStep('login', '登录已失效。重新登录后将返回收藏。');
    }
    return authStep(id);
  }
  go('system', true);
}
const sceneActions = {
  gallery() {
    showGallery();
  },
  dismissGallery() {
    gallery.close();
  },
  category: showGallery,
  scene: runScene,
  restore() {
    if (!baseline) return;
    switchContext();
    const old = baseline;
    baseline = null;
    activeScene = '';
    books.splice(0, books.length, ...old.books);
    state = old.state;
    kind = old.kind;
    completed = old.completed;
    source = old.source;
    order = old.order;
    mask = old.mask;
    listScroll = old.listScroll;
    limit = old.limit;
    go(old.page === 'read' ? 'read/' + old.bookId : old.page, true);
    if (old.word != null) openDetail(old.word);
  },
};
function system() {
  const colors = [
    ['暖纸', '#fbf9f2'],
    ['正文', '#322f29'],
    ['松绿', '#326650'],
    ['辅助文字', '#596b63'],
    ['选词', '#f6dfa0'],
    ['分隔线', '#dce5df'],
  ];
  const link = (id, label, cls = 'outline') => btn('scene', label, cls, id);
  return `<section class="spec"><div class="pagehead between"><h1>阅读与界面规范</h1>${scenarioButton()}</div>
 <h2>颜色</h2><div class="swatches">${colors.map(([label, value]) => `<div><i style="background:${value}"></i>${label}<small>${value}</small></div>`).join('')}</div>
 <h2>正文与词条</h2>
 <div class="spec-type"><div><strong>Georgia · 22 / 39.6</strong><p lang="en">The first thing she noticed was the silence.</p><small>桌面正文 · 段距 1 em · 自适应行宽</small></div>${link('prefs', '预览排版')}</div>
 <div class="spec-type"><div><strong>Georgia · 46 / 19</strong><h3>light <em>/laɪt/</em></h3><small>中文释义 18 px · 例句 22 px</small></div>${link('detail', '查看词条')}</div>
 <h2>间距</h2><div class="row ruler">${[4, 8, 12, 16, 24, 32, 48].map((n) => `<span><i style="width:${n}px"></i>${n}</span>`).join('')}</div>
 <h2>操作与反馈</h2><div class="row controls">${link('single', '开始学习', 'primary')}${link('pick', '切换书籍')}${link('toc', '打开目录', 'quiet')}<button disabled class="outline">暂不可用</button>${sound(samples[6])}</div>
 <div class="row controls">${link('empty', '空书架')}${link('favoriteLoad', '加载中')}${link('nextPage', '局部失败')}${link('conflict', '冲突处理')}${link('finish', '完成反馈')}</div>
 <h2>键盘</h2><p>G 切换场景　← → 翻页或换词　Esc 返回　A–D 选择答案　Enter 提交已揭示的答案</p></section>`;
}
