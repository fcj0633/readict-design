let source = -1,
  order = 'recent',
  mask = false,
  listScroll = 0,
  limit = 12,
  opened = null,
  returnId,
  observer;
function resetList() {
  source = -1;
  order = 'recent';
  listScroll = 0;
  limit = 12;
  mask = false;
}
function filtered() {
  const rows = state.saved.filter(
    (r) => source === -1 || r.examples.some((e) => e.bookTitle === books[source].title),
  );
  return order === 'recent' ? rows : rows.reverse();
}
function removeSaved(id) {
  state.saved = state.saved.filter((w) => w.id !== id);
  state.done = state.done.filter((n) => n !== id);
  delete state.stages[id];
  for (const [k, s] of Object.entries(state.sessions)) {
    if (!s.queue.includes(id)) continue;
    if (s.queue[0] === id) s.answer = null;
    s.queue = s.queue.filter((n) => n !== id);
    s.total--;
    if (!s.queue.length) delete state.sessions[k];
  }
  commit();
}
function definitions(w) {
  return `<div class="defs">${w.defs.map((d, i) => `<div ${i > 2 ? 'hidden' : ''}><i>${w.pos}</i><span>${d}</span></div>`).join('')}${w.defs.length > 3 ? btn('more', '更多释义（' + (w.defs.length - 3) + '）', 'quiet', '', '', 'aria-expanded="false"') : ''}</div>`;
}
function marked(e) {
  return `<p class="passage" lang="en">${escapeText(e.sentence.slice(0, e.wordStart))}<mark>${escapeText(e.surface)}</mark>${escapeText(e.sentence.slice(e.wordEnd))}</p>`;
}
function translationUI(zh, existing, label) {
  return `<div class="translation">${btn('translate', icon('translate', 16) + (existing ? '收起译文' : label), 'quiet', '', '', `data-label="${label}" aria-expanded="${!!existing}"`)}<p class="translated" ${existing ? 'data-ready' : 'hidden'} data-zh="${escapeText(zh)}">${existing ? escapeText(existing.text) : ''}</p></div>`;
}
function exampleBlock(e, caption = e.bookTitle, index = -1) {
  return `<section class="context saved-context" data-example="${index}"><div class="source-title">${icon('BookOpen', 16)}<span>${caption}</span>${e.translation ? '<small>已保存译文</small>' : ''}</div>${marked(e)}${translationUI(e.zh, e.translation, '翻译原句')}</section>`;
}
function translate(v, b) {
  const p = b.nextElementSibling;
  const label = (t) => {
    b.innerHTML = icon('translate', 16) + t;
  };
  if (p.hasAttribute('data-ready')) {
    p.hidden = !p.hidden;
    b.setAttribute('aria-expanded', String(!p.hidden));
    label(p.hidden ? b.dataset.label : '收起译文');
    if (!p.hidden) p.scrollIntoView({ block: 'nearest' });
    return;
  }
  const fail = state.fail;
  state.fail = false;
  commit();
  b.disabled = true;
  label('翻译中…');
  setTimeout(() => {
    if (!b.isConnected) return;
    b.disabled = false;
    p.hidden = false;
    if (fail) {
      p.textContent = '翻译暂不可用，请重试。';
      label('重新翻译');
    } else {
      p.dataset.ready = '';
      b.setAttribute('aria-expanded', 'true');
      label('收起译文');
      p.textContent =
        p.dataset.zh || '这段选区暂无离线译文。可试选 “a sudden flutter of wings” 或任意完整原句。';
      const ex = entry.contains(b) ? saved(opened)?.examples[+b.closest('.context').dataset.example] : null;
      if (ex) {
        ex.translation = { text: p.textContent, provider: 'sample' };
        commit();
      }
    }
    p.scrollIntoView({ block: 'nearest' });
  }, 300);
}
function rowMarkup(row) {
  const w = samples[row.id];
  return `<div class="wordrow">${btn('detail', `<strong lang="en">${w.word}</strong><span>${mask ? '查看释义' : w.pos + ' ' + w.defs.slice(0, 2).join(' / ')}</span>`, 'openword', w.id)}${sound(w)}</div>`;
}
function library() {
  const rows = filtered();
  return `<div class="pagehead between"><div class="row"><h1>我的收藏</h1><small>${source < 0 ? '共 ' + state.saved.length + ' 词' : '已筛选'}</small></div>
 <div class="row filters"><label>${icon('BookOpen', 17)}<select id="source" aria-label="来源书籍">${[-1, ...books.map((b) => b.id)].map((i) => `<option value="${i}" ${i === source ? 'selected' : ''}>${i < 0 ? '全部书籍' : books[i].title}</option>`).join('')}</select></label>
 <label>${icon('ArrowDownUp', 16)}<select id="order" aria-label="收藏顺序"><option value="recent">最近收藏</option><option value="old" ${order === 'old' ? 'selected' : ''}>最早收藏</option></select></label>
 ${small('mask', mask ? 'Eye' : 'EyeOff', mask ? '显示释义' : '遮住释义')}</div></div>
 <div class="library"><div id="list">${rows.slice(0, limit).map(rowMarkup).join('') || '<p class="empty">这个范围还没有收藏。</p>'}<div id="sentinel"></div></div></div>`;
}
function appendRows() {
  const rows = filtered();
  if (limit >= rows.length) return;
  $('#sentinel').insertAdjacentHTML(
    'beforebegin',
    rows
      .slice(limit, limit + 12)
      .map(rowMarkup)
      .join(''),
  );
  limit += 12;
}
function bindList() {
  observer?.disconnect();
  observer = new IntersectionObserver(
    ([e]) => {
      if (view === 'favorites' && e.isIntersecting) appendRows();
    },
    { root: $('#list') },
  );
  observer.observe($('#sentinel'));
  $('#list').scrollTop = listScroll;
}
function filterList(el) {
  if (el.id === 'order') order = el.value;
  else source = +el.value;
  limit = 12;
  listScroll = 0;
  render();
  $('#' + el.id).focus();
}
function detailButton(id) {
  return $(`.openword[data-value="${id}"]`);
}
function stepButton(r, forward) {
  const w = r ? samples[r.id] : null,
    label = forward ? '下一个' : '上一个';
  return btn(
    'step',
    icon(forward ? 'ChevronRight' : 'ChevronLeft', 20) +
      `<span>${label}<strong lang="en">${w?.word || ''}</strong></span>`,
    'step ' + (forward ? 'forward' : ''),
    forward ? 1 : -1,
    label + '词' + (w ? ' ' + w.word : ''),
    w ? '' : 'disabled',
  );
}
function showDetail(id) {
  halt();
  const rows = filtered(),
    i = rows.findIndex((r) => r.id === id),
    row = rows[i],
    w = samples[id];
  if (!row) return;
  while (i >= limit - 1 && limit < rows.length) appendRows();
  opened = id;
  entry.dataset.size = state.scale;
  entry.innerHTML = `<header class="sheet-actions"><div class="between sheet-wrap">
 ${btn('back', icon('ArrowLeft') + '返回词表', 'quiet')}
 <div class="row size-controls">${btn('scale', 'A−', 'type', -1, '缩小字号')}<span id="typeSize"></span>${btn('scale', 'A＋', 'type', 1, '放大字号')}</div></div></header>
 <article class="sheet-wrap sheet-copy"><div class="row lemma-row"><h1 lang="en" id="lemma" tabindex="-1">${w.word}</h1>${sound(w)}</div>
 ${w.ipa ? `<p class="pronounce">/${w.ipa}/</p>` : ''}
 ${definitions(w)}
 ${row.examples.map((ex, j) => exampleBlock(ex, ex.bookTitle, j)).join('')}
 <div class="end-actions">${btn('remove', icon('Bookmark', 16) + '取消收藏', 'quiet remove', id)}</div></article>
 <footer class="sheet-foot"><div class="sheet-wrap">${stepButton(rows[i - 1], false)}<span aria-live="polite">${rows.length <= limit ? i + 1 : '第 ' + (i + 1) + ' 词'}${rows.length <= limit ? ' / ' + rows.length : ''}</span>${stepButton(rows[i + 1], true)}</div></footer>`;
  scale(0);
  if (!entry.open) entry.showModal();
  entry.scrollTop = 0;
  $('#lemma').focus({ preventScroll: true });
}
function scale(v) {
  state.scale = Math.max(0, Math.min(2, state.scale + +v));
  entry.dataset.size = state.scale;
  $('#typeSize').textContent = ['标准', '较大', '特大'][state.scale];
  const [minus, plus] = entry.querySelectorAll('.type');
  minus.disabled = state.scale === 0;
  plus.disabled = state.scale === 2;
  commit();
}
function openDetail(id, push = true) {
  if (!filtered().some((w) => w.id === id)) return;
  returnId = id;
  listScroll = $('#list').scrollTop;
  showDetail(id);
  if (push) history.pushState(null, '', '#word-' + id);
}
function closeDetail() {
  halt();
  entry.close();
  entry.replaceChildren();
  opened = null;
  $('#list').scrollTop = listScroll;
  detailButton(returnId)?.focus({ preventScroll: true });
}
function stepDetail(v) {
  const rows = filtered(),
    row = rows[rows.findIndex((r) => r.id === opened) + +v];
  if (!row) return;
  showDetail(row.id);
  history.replaceState(null, '', '#word-' + row.id);
}
function detailKeys(e) {
  if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    stepDetail(['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1);
  }
  if (e.code === 'Space' && !e.target.closest('button')) {
    e.preventDefault();
    if (!e.repeat) speak(opened);
  }
}
const favoriteActions = {
  translate,
  scale,
  detail(v) {
    openDetail(+v);
  },
  step: stepDetail,
  back() {
    history.back();
  },
  more(v, b) {
    const open = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', String(!open));
    b.parentElement.querySelectorAll('div').forEach((n, i) => (n.hidden = open && i > 2));
    b.textContent = open ? '更多释义' : '收起释义';
  },
  mask() {
    listScroll = $('#list').scrollTop;
    mask = !mask;
    render();
    $('[data-act=mask]').focus();
  },
  remove(v) {
    const pos = filtered().findIndex((w) => w.id === +v);
    removeSaved(+v);
    const rows = filtered();
    returnId = rows[Math.min(pos, rows.length - 1)]?.id;
    main.innerHTML = library();
    bindList();
    history.back();
    toast('已取消收藏');
  },
};
document.querySelector('#entry').addEventListener('cancel', (e) => {
  e.preventDefault();
  history.back();
});
