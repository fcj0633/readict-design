/* global $, books, samples, state, icon, btn, small, cover, actions, show, reading, filtered, wordAt, wordButton, halt, sound, speak, removeWord, definitions, example, showModal, persist, main, screen, init, filter, sort, listY, toast */
window.readictPreview = (() => {
  const entry = document.querySelector('#entry');
  const cuts = [
    [8, 38],
    [12, 21],
    [15, 52],
    [4, 8],
    [7, 19],
    [3, 27],
  ];
  let query = '',
    order = 'recent',
    shelfScroll = 0;
  const recent = () => state.recent ?? [0, 2, 1];
  const pageOf = (id) => state.bookPage?.[id] ?? 0;
  const progress = (id) => cuts[id][1] + pageOf(id);
  const chapter = (id) => '第 ' + cuts[id][0] + ' 章';
  const resumeLabel = (id) => chapter(id) + '　' + progress(id) + '%';
  const byTitle = (a, b) => a.title.localeCompare(b.title, 'en');
  function recentItem(id) {
    const book = books[id];
    return btn(
      'read',
      `${cover(id)}<span><strong lang="en">${book.title}</strong><small>${resumeLabel(id)}</small></span>${icon('ChevronRight', 18)}`,
      'recent-item',
      id,
      '续读 ' + book.title,
    );
  }
  function shelf() {
    const [id, ...history] = recent(),
      book = books[id];
    return `<section class="reading-now" aria-label="在读书籍">
   <div class="current-book">
    ${btn('read', cover(id), 'current-cover', id, '继续阅读 ' + book.title)}
    <div class="current-text">
     <div class="now-label">${icon('BookOpen', 19)}正在阅读</div>
     <h2 lang="en">${book.title}</h2>
     <p class="author" lang="en">${book.author}</p>
     <div class="book-progress"><span>${chapter(id)}</span><progress max="100" value="${progress(id)}" aria-label="阅读进度"></progress><b>${progress(id)}%</b></div>
     ${btn('read', '继续阅读' + icon('ArrowRight', 18), 'primary', id)}
    </div>
   </div>
   <div class="recents"><h3>最近读过</h3>${history.slice(0, 2).map(recentItem).join('')}</div>
   </section>
   <div class="pagehead between shelf-heading"><div class="row"><h1>我的书架</h1><small id="matches" aria-live="polite">${books.length} 本</small></div>
    <div class="row shelf-tools">
      <label class="find-book">${icon('Search', 18)}<input id="find" type="search" aria-label="搜索书名或作者" placeholder="搜索书名或作者"></label>
      <label>${icon('ArrowDownUp', 16)}<select id="shelfOrder" aria-label="书架排序"><option value="recent">最近阅读</option><option value="title" ${order === 'title' ? 'selected' : ''}>书名顺序</option></select></label>
    </div>
   </div>
   <section id="volumes" class="shelf" aria-label="书籍"></section>`;
  }
  function displayVolumes() {
    const ids = recent(),
      rank = (id) => (ids.includes(id) ? ids.indexOf(id) : books.length + id);
    const visible = books.filter((b) =>
      (b.title + ' ' + b.author).toLowerCase().includes(query.trim().toLowerCase()),
    );
    visible.sort(order === 'title' ? byTitle : (a, b) => rank(a.id) - rank(b.id));
    $('#find').value = query;
    $('#matches').textContent = visible.length + ' 本';
    $('#volumes').innerHTML =
      visible
        .map((b) => btn('read', cover(b.id) + `<span lang="en">${b.title}</span>`, 'volume', b.id))
        .join('') || `<div class="zero">没有找到这本书。${btn('clearQuery', '清空搜索', 'quiet')}</div>`;
  }
  function openShelf() {
    show('shelf');
    displayVolumes();
    window.scrollTo(0, shelfScroll);
  }
  function reader() {
    const page = pageOf(reading);
    const book = books[reading],
      texts = samples.filter((w) => w.book === reading).map((w) => w.text);
    const pages = Math.min(3, texts.length);
    const passage = texts.slice(
      Math.floor((page * texts.length) / pages),
      Math.floor(((page + 1) * texts.length) / pages),
    );
    return `<div class="study"><div class="between study-top">${btn('nav', icon('ArrowLeft', 18) + '书架', 'quiet', 'shelf')}<small>试读片段</small></div>
   <article class="reading"><small>${resumeLabel(reading)}</small><h1 lang="en">${book.title}</h1>
   ${passage.map((t) => `<p lang="en">${t}</p>`).join('')}</article>
   <div class="between">${btn('turn', '上一页', 'quiet', -1, '', page === 0 ? 'disabled' : '')}<small>片段 ${page + 1} / ${pages}</small>${btn('turn', '下一页', 'quiet', 1, '', page + 1 === pages ? 'disabled' : '')}</div></div>`;
  }
  let active = null,
    returnId = null,
    top = 0;
  const sizes = ['标准', '较大', '特大'];
  function resizeText(step = 0) {
    const index = Math.max(0, Math.min(2, (state.textSize ?? 1) + step));
    state.textSize = index;
    persist();
    entry.dataset.size = index;
    entry.querySelector('[data-act=smaller]').disabled = index === 0;
    entry.querySelector('[data-act=larger]').disabled = index === 2;
    $('#typeSize').textContent = sizes[index];
    if (step) $('#lemma').focus({ preventScroll: true });
  }
  function stepButton(w, forward) {
    const label = forward ? '下一个' : '上一个';
    return btn(
      forward ? 'nextDetail' : 'prev',
      icon(forward ? 'ChevronRight' : 'ChevronLeft', 20) +
        `<span>${label}<strong lang="en">${w?.word ?? ''}</strong></span>`,
      'step ' + (forward ? 'forward' : ''),
      '',
      label + '词' + (w ? ' ' + w.word : ''),
      w ? '' : 'disabled',
    );
  }
  function renderWord(id) {
    const list = filtered(),
      i = list.findIndex((w) => w.id === id);
    if (i < 0) return;
    halt();
    active = id;
    const w = list[i],
      book = books[w.book];
    entry.innerHTML = `<header class="sheet-actions"><div class="between sheet-wrap">
      ${btn('backList', icon('ArrowLeft', 20) + '返回词表', 'quiet')}
      <div class="row size-controls">${btn('smaller', 'A−', 'type', '', '缩小字号')}<span id="typeSize" aria-live="polite"></span>${btn('larger', 'A＋', 'type', '', '放大字号')}</div>
   </div></header>
   <article class="sheet-wrap sheet-copy">
     <div class="row lemma-row"><h1 id="lemma" class="${w.word.length > 9 ? 'long' : ''}" lang="en" tabindex="-1">${w.word}</h1>${sound(w)}</div>
     <p class="pronounce">/${w.ipa}/</p>
     ${definitions(w)}
     <section class="context saved-context">
       <div class="between"><div class="source-title">${cover(w.book)}<div><small>收藏原句</small><h2 lang="en">${book.title}</h2></div></div>
       ${btn('translate', '翻译原句', 'outline', '', '', 'aria-expanded="false"')}</div>
       ${example(w)}<p hidden class="translated">${w.translation}</p>
     </section>
     <div class="end-actions">${btn('drop', icon('Bookmark', 16) + '取消收藏', 'quiet remove', id)}</div>
   </article>
   <footer class="sheet-foot"><div class="sheet-wrap between">${stepButton(list[i - 1], false)}<span aria-live="polite">${i + 1} / ${list.length}</span>${stepButton(list[i + 1], true)}</div></footer>`;
    resizeText();
    if (!entry.open) entry.showModal();
    entry.scrollTop = 0;
    $('#lemma').focus({ preventScroll: true });
  }
  function openEntry(id) {
    returnId = id;
    top = $('#list').scrollTop;
    renderWord(id);
    if (entry.open) history.pushState({ wordView: true, returnId, top }, '', '#word-' + id);
  }
  function move(delta) {
    const rows = filtered(),
      i = rows.findIndex((w) => w.id === active);
    if (rows[i + delta]) {
      renderWord(rows[i + delta].id);
      history.replaceState({ wordView: true, returnId, top }, '', '#word-' + active);
    }
  }
  function closeEntry() {
    if (!entry.open) return;
    halt();
    entry.close();
    entry.replaceChildren();
    active = null;
    $('#list').scrollTop = top;
    wordButton(returnId)?.focus({ preventScroll: true });
  }
  function backList() {
    closeEntry();
    if (history.state?.wordView) history.back();
  }
  function openRoute() {
    const match = location.hash.match(/^#word-(\d+)$/);
    if (match && filtered().some((w) => w.id === Number(match[1]))) {
      if (screen !== 'favorites') show('favorites');
      const id = Number(match[1]);
      if (!history.state?.wordView) {
        history.replaceState(null, '', '#favorites');
        openEntry(id);
      } else {
        returnId = history.state.returnId;
        top = history.state.top;
        renderWord(id);
      }
    } else {
      closeEntry();
      if (location.hash === '#favorites' && screen !== 'favorites') show('favorites');
    }
  }
  entry.addEventListener('cancel', (e) => {
    e.preventDefault();
    backList();
  });
  entry.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const delta = { ArrowDown: 1, ArrowUp: -1, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (delta) {
      e.preventDefault();
      move(delta);
    }
    if (e.code === 'Space' && !e.target.closest('button')) {
      e.preventDefault();
      if (!e.repeat) speak(active);
    }
  });
  function start() {
    const navigate = actions.nav;
    Object.assign(actions, {
      nav(page) {
        if (screen === 'shelf') shelfScroll = scrollY;
        history.replaceState(
          null,
          '',
          page === 'favorites' ? '#favorites' : page === 'learn' ? '#learn' : '#shelf',
        );
        if (page === 'shelf') {
          navigate('shelf');
          displayVolumes();
          window.scrollTo(0, shelfScroll);
        } else navigate(page);
      },
      read(v) {
        shelfScroll = scrollY;
        reading = Number(v);
        state.recent = [reading, ...recent().filter((id) => id !== reading)];
        show('read');
      },
      turn(v) {
        const pos = pageOf(reading) + Number(v);
        state.bookPage ??= {};
        state.bookPage[reading] = pos;
        show('read');
      },
      clearQuery() {
        query = '';
        displayVolumes();
        $('#find').focus();
      },
      detail(v) {
        openEntry(+v);
      },
      prev() {
        move(-1);
      },
      nextDetail() {
        move(1);
      },
      backList,
      smaller() {
        resizeText(-1);
      },
      larger() {
        resizeText(1);
      },
      drop(v) {
        backList();
        removeWord(+v);
      },
      reset() {
        state = init();
        filter = -1;
        sort = 'recent';
        listY = 0;
        query = '';
        order = 'recent';
        shelfScroll = 0;
        history.replaceState(null, '', '#shelf');
        openShelf();
        toast('已恢复样本');
      },
      help() {
        showModal(
          '体验说明',
          `<p>书架　点击在读或最近读过的书即可续读。书架支持按书名、作者筛选，试读进度仅用于演示。</p>
     <p>收藏　点喇叭可单独发音，点单词查看整页详情。按方向键换词、空格发音、Esc 返回词表。A− 和 A＋ 可调节详情字号。</p>
     <p>学习　按 A–D 或 1–4 作答，核对后按 Enter 提交。Esc 暂停练习。</p>`,
        );
      },
    });
    main.addEventListener('input', (e) => {
      if (e.target.id === 'find') {
        query = e.target.value;
        displayVolumes();
      }
    });
    main.addEventListener('change', (e) => {
      if (e.target.id === 'shelfOrder') {
        order = e.target.value;
        displayVolumes();
      }
    });
    window.addEventListener('popstate', openRoute);
    if (location.hash === '#learn') show('learn');
    else if (location.hash === '#favorites' || location.hash.startsWith('#word-')) {
      show('favorites');
      openRoute();
    } else openShelf();
  }
  return { storageKey: 'readict-rd06-04', pages: { shelf, read: reader }, start };
})();
