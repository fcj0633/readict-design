// DOM offsets and EPUB CFI use UTF-16 code units, including across emphasis runs.
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
export function contextAt(text, offset) {
  const token = Array.from(text.matchAll(/[a-z]+(?:['’-][a-z]+)*/gi)).find(
    (m) => offset >= m.index && offset < m.index + m[0].length,
  );
  if (!token) return;
  // Keep English honorifics together with the name. Intl may split "Dr. Smith".
  const segments = sentences.segment(text);
  const segment = segments.containing(token.index);
  const title = /\b(?:Mr|Mrs|Ms|Dr|Prof|Capt|Rev)\.\s+$/i;
  let left = segment.index,
    right = left + segment.segment.length;
  if (left && title.test(text.slice(0, left))) left = segments.containing(left - 1).index;
  if (right < text.length && title.test(segment.segment)) right += segments.containing(right).segment.length;
  const raw = text.slice(left, right);
  const sentence = raw.trim();
  const start = left + raw.indexOf(sentence);
  const wordStart = token.index - start;
  return {
    surface: token[0],
    sentence,
    wordStart,
    wordEnd: wordStart + token[0].length,
    sentenceStart: start,
    sentenceEnd: start + sentence.length,
  };
}
export function wordRange(doc, x, y) {
  const caret = doc.caretPositionFromPoint?.(x, y) || doc.caretRangeFromPoint?.(x, y);
  const node = caret?.offsetNode || caret?.startContainer;
  if (node?.nodeType !== 3) return;
  const block = node.parentElement.closest('p,li,blockquote,h2,h3');
  if (!block) return;
  const probe = doc.createRange();
  probe.selectNodeContents(block);
  probe.setEnd(node, caret.offset ?? caret.startOffset);
  const offset = probe.toString().length;
  for (const point of [offset, offset - 1]) {
    if (point < 0) continue;
    const info = contextAt(block.textContent, point);
    if (!info) continue;
    const start = info.sentenceStart + info.wordStart;
    const range = rangeAt(block, start, start + info.surface.length);
    const rect = Array.from(range.getClientRects()).find(
      (r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 3 && y <= r.bottom + 3,
    );
    if (rect)
      return { range, info, rect, sentenceRange: rangeAt(block, info.sentenceStart, info.sentenceEnd) };
  }
}
export function rangeAt(block, start, end) {
  const doc = block.ownerDocument,
    walker = doc.createTreeWalker(block, 4),
    range = doc.createRange();
  let n,
    at = 0;
  while ((n = walker.nextNode())) {
    const next = at + n.length;
    if (start >= at && start < next) range.setStart(n, start - at);
    if (end > at && end <= next) {
      range.setEnd(n, end - at);
      return range;
    }
    at = next;
  }
  throw Error('超出文本范围');
}
export function externalRect(frame, rect) {
  const outer = frame.getBoundingClientRect();
  return new DOMRect(outer.left + rect.left, outer.top + rect.top, rect.width, rect.height);
}
