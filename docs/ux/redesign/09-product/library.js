function cover(id) {
  const b = books[id];
  return b.src
    ? `<img class="cover" src="${b.src}" alt="">`
    : `<span aria-hidden="true" class="cover letter-cover tone-${id % 4}"><b>${b.title}</b><i>${b.author}</i></span>`;
}
function shelf() {
  const [id, ...rest] = state.recent.filter((id) => state.volumes.includes(id));
  const b = books[id];
  const recent = rest.filter((i) => !state.fresh.includes(i)).slice(0, 2);
  const progress = b ? bookProgress(id) : 0;
  const single = state.volumes.length === 1;
  const hero = b
    ? `<section class="reading-now ${recent.length ? '' : 'solo'}"><div class="current-book">
 ${btn('read', cover(id), 'current-cover', id, '打开书籍')}
 <div class="current-text"><div class="now-label">${icon('BookOpen')}${progress ? '正在阅读' : '开始第一章'}</div>
 <h2 lang="en">${b.title}</h2><p class="author">${b.author}</p>
 ${progress ? `<div class="book-progress"><span>第 ${chapterBase[id] + state.positions[id]} 章</span><progress max="100" value="${progress}"></progress><b>${progress}%</b></div>` : '<p class="not-started">尚未开始阅读</p>'}
 <div class="row">${btn('read', (progress ? '继续阅读' : '开始阅读') + icon('ArrowRight', 17), 'primary', id)}${single ? small('manage', 'more', '管理书籍', id) : ''}</div></div></div>
 ${recent.length ? `<div class="recents"><h3>最近读过</h3>${recent.map((j) => btn('read', cover(j) + `<span><strong>${books[j].title}</strong><small>已读 ${bookProgress(j)}%</small></span>` + icon('ChevronRight'), 'recent-item', j)).join('')}</div>` : ''}</section>`
    : '';
  const tools = state.volumes.length
    ? `<div class="row shelf-tools">${single ? '' : `<label class="find-book">${icon('Search')}<input id="find" type="search" aria-label="搜索书名或作者" placeholder="搜索书名或作者"></label>`}${btn('importer', icon('plus') + '导入书籍', 'outline add-book')}</div>`
    : '';
  const heading = `<div class="pagehead between shelf-heading"><h1>我的书架</h1>${tools}</div>`;
  if (!state.volumes.length)
    return (
      heading +
      blank(
        '书架还是空的',
        '导入一本英文 EPUB，或从《白鲸》第一章开始。',
        btn('importer', '导入书籍', 'primary') + btn('openBook', '试读《白鲸》', 'outline', 'moby'),
      )
    );
  if (single && b) return heading + hero;
  return hero + heading + '<div class="shelf" id="volumes">' + volumeRows('') + '</div>';
}
let countShown = 12;
function volumeRows(query) {
  const filtered = [...new Set([...state.recent, ...state.volumes])].filter(
    (id) =>
      state.volumes.includes(id) &&
      (books[id].title + ' ' + books[id].author).toLowerCase().includes(query.trim().toLowerCase()),
  );
  if (!filtered.length)
    return blank('没有找到这本书', '尝试输入更短的书名或作者名。', btn('clearFind', '清除搜索', 'outline'));
  return (
    filtered
      .slice(0, countShown)
      .map(
        (id) =>
          `<div class="volume-wrap">${btn('read', cover(id) + `<span lang="en">${books[id].title}</span>`, 'volume', id, books[id].title)}${small('manage', 'more', '管理 ' + books[id].title, id, 'dots')}</div>`,
      )
      .join('') + (filtered.length > countShown ? btn('loadMore', '加载更多书籍', 'outline shelf-more') : '')
  );
}
function updateShelf() {
  $('#volumes').innerHTML = volumeRows($('#find').value);
}
let managed;
const libraryActions = {
  read(v) {
    const id = +v;
    if (id === 3 && !books[3].chapters) return importBook('moby');
    if (!state.volumes.includes(id)) return;
    state.fresh = state.fresh.filter((n) => n !== id);
    state.recent = [id, ...state.recent.filter((n) => n !== id)];
    go('read/' + id);
  },
  importer() {
    modal(
      '导入书籍',
      `<div class="drop" id="drop">${icon('BookOpen', 38)}<h3>拖放 EPUB 到这里</h3><small>未加密的流式 EPUB，试读上限 20 MB</small>${btn('browse', '选择本地文件', 'primary')}</div>
 <p class="privacy">文件只在本页解析。关闭或刷新页面会清除本次试读。</p>
 <div class="between sample-link">${cover(3)}<div><strong>Moby-Dick</strong><small>Herman Melville · EPUB</small></div>${btn('openBook', '试读', 'outline', 'moby')}</div>`,
    );
    const drop = $('#drop');
    drop.ondragover = (e) => {
      e.preventDefault();
      drop.classList.add('over');
    };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = (e) => {
      e.preventDefault();
      if (e.dataTransfer.files[0]) importBook('local', e.dataTransfer.files[0]);
    };
  },
  progressDemo() {
    modal(
      '正在导入《白鲸》',
      `<p role="status">已读取 64% · 正在整理章节</p><progress max="100" value="64" aria-label="导入进度"></progress><footer>${btn('close', '取消', 'quiet')}${btn('openBook', '模拟完成并试读', 'primary', 'moby')}</footer>`,
    );
  },
  browse() {
    $('#epub-file').click();
  },
  openBook(source) {
    importBook(source);
  },
  abortBook() {
    openSequence++;
    panel.close();
  },
  clearFind() {
    $('#find').value = '';
    updateShelf();
    $('#find').focus();
  },
  loadMore() {
    countShown += 12;
    updateShelf();
    $('#volumes').children[countShown - 12]?.querySelector('button')?.focus();
  },
  manage(v) {
    managed = +v;
    const b = books[managed];
    modal(
      '书籍管理',
      `<div class="book-summary">${cover(managed)}<div><h3>${b.title}</h3><small>${b.author}</small></div></div><footer>${btn('deleteAsk', '移出书架', 'danger')}${btn('read', '打开阅读', 'primary', v)}</footer>`,
    );
  },
  deleteAsk() {
    modal(
      '移出书架？',
      `<p>《${books[managed].title}》将从本次试读的书架移除，原文件不会被改动。已收藏的例句保留。</p><footer>${btn('close', '保留', 'outline')}${btn('deleteBook', '移出书架', 'danger solid')}</footer>`,
    );
  },
  deleteBook() {
    if (fault === 'delete') {
      fault = '';
      panel.querySelector('p').textContent = '移除失败，书籍仍在书架。请重试。';
      return;
    }
    state.volumes = state.volumes.filter((i) => i !== managed);
    state.recent = state.recent.filter((i) => i !== managed);
    state.positions[managed] = 0;
    delete state.anchors[managed];
    delete state.fractions?.[managed];
    render();
    toast('已移出书架');
  },
};
