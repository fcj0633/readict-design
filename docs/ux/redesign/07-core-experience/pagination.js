// Each page is a range of whole words. Keep the original sentence and character
// offset even when the page begins halfway through the sentence.
let sheets = [],
  sheetNumber = 0;
function chapterWords() {
  return lines().flatMap(([sentence, , paragraph], index) =>
    Array.from(sentence.matchAll(/\S+/g), ({ 0: unit, index: at }) => ({
      paragraph: paragraph && at === 0,
      html: unit.replace(
        /[a-z]+/gi,
        (word, offset) =>
          `<span class="token" data-sentence="${index}" data-at="${at + offset}">${word}</span>`,
      ),
    })),
  );
}
function pageHTML(words, start, end) {
  let html = start === 0 ? '<p class="opening">' : '<p>';
  for (let i = start; i < end; i++) {
    if (i > start) html += words[i].paragraph ? '</p><p>' : ' ';
    html += words[i].html;
  }
  return html + '</p>';
}
function paginate() {
  if (view !== 'read') return;
  hideLookup();
  const box = $('.prose'),
    copy = $('.typeset'),
    words = chapterWords();
  const height = box.getBoundingClientRect().height;
  if (!height) return;
  const anchor = state.anchors[bookId] || 0;
  // Measure in the actual typeface, line spacing and viewport. Find the
  // longest fitting prefix. Write to the same box we use for the final page.
  sheets = [];
  let start = 0;
  while (start < words.length) {
    let low = start,
      high = words.length;
    while (low < high) {
      const end = Math.ceil((low + high) / 2);
      copy.innerHTML = pageHTML(words, start, end);
      if (copy.getBoundingClientRect().height <= height + 0.01) low = end;
      else high = end - 1;
    }
    const end = Math.max(start + 1, low);
    sheets.push({ start, html: pageHTML(words, start, end) });
    start = end;
  }
  // Only move text if the last page would be a single line. Transfer the
  // shortest complete paragraph possible, with a two-line limit on borrowing.
  const last = sheets.at(-1),
    previous = sheets.at(-2);
  const lineHeight = parseFloat(getComputedStyle(box).lineHeight);
  if (previous && height >= lineHeight * 5) {
    copy.innerHTML = last.html;
    if (copy.offsetHeight < lineHeight * 1.5) {
      for (let split = last.start - 1; split > previous.start; split--) {
        const tail = pageHTML(words, split, words.length);
        copy.innerHTML = tail;
        if (copy.offsetHeight > lineHeight * 3.5) break;
        if (words[split].paragraph && copy.offsetHeight > lineHeight * 1.5) {
          previous.html = pageHTML(words, previous.start, split);
          last.start = split;
          last.html = tail;
          break;
        }
      }
    }
  }
  const index = sheets.findLastIndex((page) => page.start <= anchor);
  displaySheet(Math.max(0, index), false);
}
function displaySheet(index, remember = true) {
  hideLookup();
  sheetNumber = index;
  $('.typeset').innerHTML = sheets[index].html;
  if (remember) {
    state.anchors[bookId] = sheets[index].start;
    commit();
  }
  const first = pageIndex() === 0 && index === 0;
  const last = pageIndex() === (bookId ? 0 : samplePages.length - 1) && index === sheets.length - 1;
  for (const b of main.querySelectorAll('[data-act=turn]')) b.disabled = +b.dataset.value < 0 ? first : last;
  state.fractions ??= {};
  state.fractions[bookId] = Number((index / sheets.length).toFixed(1));
  $('.position .ratio').textContent = '已读 ' + bookProgress(bookId) + '%';
  $('.counter').textContent = `本章 ${index + 1} / ${sheets.length} 页`;
}
function bookProgress(id) {
  return Number((progressBase[id] + state.positions[id] + (state.fractions?.[id] || 0)).toFixed(1));
}
function showChapter(chapter, fromEnd = false) {
  if (chapter < 0 || chapter >= (bookId ? 1 : samplePages.length)) return;
  state.positions[bookId] = chapter;
  state.anchors[bookId] = 0;
  render();
  if (fromEnd) displaySheet(sheets.length - 1);
}
function turnSheet(delta) {
  if (!sheets.length) return;
  const target = sheetNumber + delta;
  if (target < 0 || target >= sheets.length) showChapter(pageIndex() + delta, delta < 0);
  else displaySheet(target);
}
let pendingLayout;
function scheduleLayout() {
  cancelAnimationFrame(pendingLayout);
  pendingLayout = requestAnimationFrame(() => {
    if (view === 'read') paginate();
  });
}
window.addEventListener('resize', scheduleLayout);
document.fonts.addEventListener('loadingdone', scheduleLayout);
