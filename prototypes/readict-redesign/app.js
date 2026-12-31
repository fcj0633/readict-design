const $ = (s) => document.querySelector(s);
const main = $('#main'),
  panel = $('#popup'),
  entry = $('#entry'),
  lookup = $('#lookup'),
  nav = $('#nav');
const gallery = $('#gallery');
let activeScene = '',
  baseline,
  fault = '',
  state = freshState();
function freshState() {
  return { ...initialState(), volumes: [0, 2, 1, 3, 4, 5], accent: 'en-US', fresh: [] };
}
// RD-11 reuses the RD-09 shell and keeps trial state separate from scenarios.
function commit() {
  rememberTrial();
  const title = {
    shelf: '我的书架',
    read: '阅读',
    quiz: '学习中',
    learn: '今日学习',
    favorites: '我的收藏',
    finish: '本组完成',
    system: '设计规范',
    auth: '登录与验证',
    account: '个人账户',
  }[view];
  document.title = 'Readict · ' + title + (activeScene ? ' · ' + sceneName(activeScene) : '');
}
const escapeText = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
Object.assign(glyphs, {
  contents: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.3M3 12h.3M3 18h.3" stroke-width="2.2"/>',
  translate: '<path d="M3 6h12M9 3v3M13 6c-1 5-5 9-10 11M5 10c1 2 3 4 6 5M12 21l5-12 5 12M14 17h6"/>',
  text: '<path d="M2 19 8 4l6 15M4 14h8M15 19l3.5-9L22 19M16 16h5"/>',
});
const icon = (name, size = 19) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
const btn = (action, content, cls = '', value = '', label = '', extra = '') =>
  `<button type="button" class="${cls}" data-act="${action}" data-value="${value}" ${label ? 'aria-label="' + label + '" title="' + label + '"' : ''} ${extra}>${content}</button>`;
const small = (action, name, label, v = '', cls = '') => btn(action, icon(name), 'icon ' + cls, v, label);

const sound = (w) => small('sound', 'Volume2', '播放 ' + w.word + ' 发音', w.id, 'listen');
const saved = (id) => state.saved.find((r) => r.id === id);

const chip = (text, action, value, active) =>
  btn(action, text, 'chip', value, '', `aria-pressed="${active}"`);
let view,
  bookId = 0,
  voice = null,
  timer;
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
  if (fault === 'noAudio' && id === 6) return;
  const was = voice?.word === id;
  halt();
  if (was) return;
  const w = samples[id],
    local = id < seedCount || (w.ipa && !w.trialVoice);
  const english =
    !local && window.speechSynthesis?.getVoices().find((v) => v.localService && v.lang.startsWith('en'));
  if (!local && !english) {
    toast('浏览器未提供英文发音');
    return;
  }
  const audio = local
    ? new Audio(
        (id < seedCount ? '../06-visual-directions/round-03/speech/' : '../07-core-experience/speech/') +
          w.word +
          '.wav',
      )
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
    ['learn', 'GraduationCap', '学习'],
    ['favorites', 'Bookmark', '收藏'],
  ];
  if (!revised) tabs.push(tabs.splice(1, 1)[0]);
  return `<div class="wrap bar"><div class="logo">${icon('BookOpen', 30)}Readict</div><nav>${tabs.map(([id, i, n]) => btn('go', icon(i, 20) + n + (id === 'learn' && pending('due').length ? '<i class="dot" aria-label="有待复习词"></i>' : ''), 'tab', id, '', view === id ? 'aria-current="page"' : '')).join('')}</nav><div class="tools">${scenarioButton()}${small('go', 'user', '个人账户与设置', 'account')}</div></div>`;
}

const pages = {
  shelf,
  read: reader,
  favorites: favoritePage,
  learn: learningPage,
  quiz,
  finish: outcomePage,
  account,
  auth,
  system,
};
function render() {
  disposeEngine();
  halt();
  panel.close();
  entry.close();
  hideLookup();
  observer?.disconnect();
  $('#notice').hidden = true;
  document.body.dataset.theme = view === 'read' ? state.prefs.theme : '';
  document.body.className = view === 'read' ? 'reader' : '';
  nav.hidden = !['shelf', 'favorites', 'learn', 'account', 'system'].includes(view);
  nav.innerHTML = nav.hidden ? '' : menu();
  main.className = nav.hidden ? (view === 'read' ? 'folio' : 'focus-page') : 'wrap';
  const error = pageFault();
  main.innerHTML = error || pages[view]();
  window.scrollTo(0, 0);
  if (!error) {
    if (view === 'favorites' && $('#list')) bindList();
    if (view === 'read') {
      if (useEngine()) mountEngine();
      else paginate();
    }
    if (view === 'quiz') {
      const controls = main.querySelector('.study-top');
      controls.lastElementChild.insertAdjacentHTML('beforebegin', scenarioButton(true));
      if (group()?.unconfirmed) pendingAnswer();
    }
    if (view === 'finish')
      main
        .querySelector('.summary')
        .insertAdjacentHTML('afterend', `<div class="scene-corner">${scenarioButton()}</div>`);
  }
  refineView();
  if (revised) refineRevision();
  const h = main.querySelector('h1');
  if (h) {
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
  commit();
}
function loadRoute() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('scene=')) return runScene(hash.slice(6));
  if (hash.startsWith('word-')) {
    view = 'favorites';
    render();
    if ($('#list')) openDetail(+hash.slice(5), false);
    return;
  }
  const [page, id] = hash.split('/');
  bookId = Number(id ?? state.recent[0] ?? 0);
  view = Object.hasOwn(pages, page) ? page : 'shelf';
  if (view === 'read' && !state.volumes.includes(bookId)) view = 'shelf';
  if (view === 'read' && bookId === 3 && !books[3].chapters) {
    view = 'shelf';
    render();
    return importBook('moby');
  }
  if (view === 'quiz' && !group()) view = 'learn';
  render();
}
function go(page, replace = false) {
  if (view === 'favorites' && !entry.open && $('#list')) listScroll = $('#list').scrollTop;
  if (location.hash !== '#' + page) history[replace ? 'replaceState' : 'pushState'](null, '', '#' + page);
  loadRoute();
}
function onPop() {
  if (revised && entry.open) {
    entry.close();
    fault = '';
    loadRoute();
    if (location.hash === '#favorites') returnFocus();
    return;
  }
  if (entry.open && location.hash === '#favorites' && $('#list')) return closeDetail();
  fault = '';
  loadRoute();
}
Object.assign(glyphs, {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  more: '<path stroke-width="3" d="M5 12h.2M12 12h.2M19 12h.2"/>',
  retry: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
});
const actions = {
  ...readerActions,
  ...favoriteActions,
  ...studyActions,
  ...libraryActions,
  ...memberActions,
  ...sceneActions,
  ...experienceActions,
  go(v) {
    fault = '';
    go(v);
  },
  sound(v) {
    speak(+v);
  },
  close() {
    panel.close();
  },
  help() {
    showGallery();
  },
};
window.addEventListener('popstate', onPop);
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#scene=')) loadRoute();
});
document.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-act]');
  if (!button || button.disabled) return;
  const act = button.dataset.act;
  if (!Object.hasOwn(actions, act)) throw new Error('Unknown action ' + act);
  actions[act](button.dataset.value, button);
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'find') updateShelf();
  if (el.id === 'query') {
    let count = 0;
    for (const row of panel.querySelectorAll('.pick-row[data-book]')) {
      row.hidden = !books[row.dataset.book].title.toLowerCase().includes(el.value.trim().toLowerCase());
      if (!row.hidden) count++;
    }
    $('#none').hidden = !!count;
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'auto') state.auto = el.checked;
  if (el.closest('.pick-list')) updateDraft(el);
  if (el.id === 'source' || el.id === 'order') filterList(el);
  if (el.id === 'epub-file' && el.files[0]) {
    const file = el.files[0];
    el.value = '';
    importBook('local', file);
  }
});
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.target.matches('input,select,textarea')) return;
  if (e.key.toLowerCase() === 'g' && !gallery.open) {
    e.preventDefault();
    showGallery();
    return;
  }
  if (panel.open || gallery.open) return;
  if (entry.open) {
    if (revised && e.key === 'Escape') {
      e.preventDefault();
      actions.back();
      return;
    }
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) actions.step(['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1);
    } else detailKeys(e);
  } else if (view === 'read' && engine) {
    if ((e.key !== 'Tab' || e.target === engineHost()) && engineKey(e.key, e.target === engineHost()))
      e.preventDefault();
  } else if (view === 'read' && $('.prose')) readerKeys(e);
  else if (view === 'quiz') {
    if (e.key === 'Enter' && group()?.answer && !e.target.closest('button')) {
      e.preventDefault();
      if (!e.repeat) actions.next();
    } else if (e.key === 'Escape') actions.exit();
    else quizKeys(e);
  }
});
history.scrollRestoration = 'manual';
installTrial();
if (revised) installRevision();
if (!location.hash) history.replaceState(null, '', '#read/3');
if (!revised && location.hash.startsWith('#word-')) {
  const id = +location.hash.slice(6);
  go('favorites', true);
  openDetail(id);
} else loadRoute();
