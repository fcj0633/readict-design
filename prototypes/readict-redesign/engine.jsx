import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ePub from 'epubjs';
import { columnPage } from './paging.mjs';
import { wordRange, externalRect } from './passage.mjs';

// Only packaged, known fixtures enter the iframe. User imports stay in the
// text-only renderer of RD-09; their HTML never reaches this component.
export const mobyTitles = MOBY_TITLES;
const assets = new Map();
async function sample(key) {
  if (!['moby', 'fixture'].includes(key)) throw Error('未识别的样书');
  if (!assets.has(key)) {
    const response = await fetch(
      '/validation/technical/reader-core/public/books/' +
        (key === 'moby' ? 'moby-dick' : 'fixture') +
        '.epub',
    );
    if (!response.ok) throw Error('样书不可用');
    assets.set(key, await response.arrayBuffer());
  }
  return assets.get(key).slice(0);
}
function typography(p) {
  const family = ['Georgia', 'Arial', 'Palatino Linotype'].includes(p.font) ? p.font : 'Georgia';
  const [paper, ink, accent, mark] = {
    white: ['#fff', '#182f29', '#12644f', '#f6dfa0'],
    warm: ['#fbf9f2', '#322f29', '#326650', '#f6dfa0'],
    dark: ['#202a2c', '#dadfd7', '#96d2b8', '#62532b'],
  }[p.theme];
  return `html,body{background:${paper}!important;color:${ink}!important}
 body{font:${Number(p.size)}px/${Number(p.leading)} "${family}",serif!important; padding-block:0!important; margin:0!important; text-align:left!important}
 body p::first-line,body p span::first-line{font-variant:normal!important;text-transform:none!important}
 body *{color:inherit!important; font-family:inherit!important;line-height:inherit!important}
 body p,body p span,body section,body div,body blockquote,body li{font-size:inherit!important;font-weight:inherit!important;letter-spacing:normal!important;word-spacing:normal!important}
 body section,body div{margin:0!important;padding:0!important}
 h1,body section header:first-child{display:none!important}
 p{margin:0 0 ${Number(p.paragraph)}em!important;padding:0!important; text-indent:0!important;text-align:left!important;orphans:2;widows:2;overflow-wrap:anywhere;hyphens:none!important;white-space:normal!important}
 ${p.revised ? 'body p::first-letter{font:inherit!important;color:inherit!important;float:none!important;margin:0!important;text-transform:none!important}' : `body section header+p::first-letter{font:normal 3em/.88 Georgia,serif;float:left;margin:.09em .12em 0 0;color:${accent}}`}
 body img{display:block;max-width:95%!important;max-height:32vh!important;object-fit:contain;margin:12px auto}
 body a{color:${accent}!important}
 ::selection,::highlight(readict){background:${p.revised ? (p.theme === 'dark' ? '#3a4038' : '#dce5d6') : mark};color:${ink}}
 `;
}
function surface(doc, range, host, origin = false) {
  const selection = doc.defaultView.getSelection();
  selection.removeAllRanges();
  // Draw outside the EPUB tree so the CFI and column geometry never change.
  if (host) {
    const bounds = host.getBoundingClientRect();
    const marks = visibleRect(range, doc.defaultView.frameElement, host).map((r) => {
      const el = document.createElement('span');
      el.className = origin ? 'word-tint origin' : 'word-tint';
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, {
        left: r.left - bounds.left + 'px',
        top: r.top - bounds.top + 'px',
        width: r.width + 'px',
        height: r.height + 'px',
      });
      host.append(el);
      return el;
    });
    return () => marks.forEach((el) => el.remove());
  }
  const { CSS, Highlight } = doc.defaultView;
  if (CSS.highlights && Highlight) {
    CSS.highlights.set('readict', new Highlight(range));
    return () => CSS.highlights.delete('readict');
  }
  selection.addRange(range);
  return () => selection.removeAllRanges();
}
function visibleRect(range, frame, host) {
  const box = host.getBoundingClientRect();
  return Array.from(range.getClientRects(), (rect) => externalRect(frame, rect)).filter(
    (r) => r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom && r.width,
  );
}
function Reader({ config, api }) {
  const [status, setStatus] = useState('正在打开书籍…');
  const [retry, setRetry] = useState(0);
  const target = React.useRef(null);
  useLayoutEffect(() => {
    let disposed = false,
      book,
      rendition,
      turning = false,
      timeout,
      last,
      unmark,
      stamp = 0;
    const host = target.current;
    const clear = () => {
      unmark?.();
      unmark = null;
      config.close();
    };
    const fail = () => {
      if (!disposed) {
        clearTimeout(timeout);
        setStatus('章节未能打开');
        config.failed();
      }
    };
    const paint = (range, frame, info) => {
      const rects = visibleRect(range, frame, host);
      if (!rects.length) return;
      clear();
      unmark = surface(range.startContainer.ownerDocument, range, config.prefs.revised && host);
      config.select(info, rects);
    };
    function listen(contents) {
      const doc = contents.document,
        frame = doc.defaultView.frameElement;
      doc.addEventListener(
        'wheel',
        (e) => {
          if (!e.ctrlKey) e.preventDefault();
        },
        { passive: false },
      );
      frame.title = '电子书正文';
      doc.addEventListener('click', (event) => {
        event.preventDefault();
        if (disposed || turning) return;
        const selection = doc.getSelection();
        if (!selection.isCollapsed && selection.toString().trim()) {
          const range = selection.getRangeAt(0).cloneRange();
          const phrase = range.toString().trim().replace(/\s+/g, ' ');
          if (phrase.split(' ').length > 1)
            return paint(range, frame, {
              phrase,
              wholeSentence:
                range.startContainer.parentElement.closest('p,li,blockquote')?.textContent.includes(phrase) &&
                /[.!?][”’]?$/.test(phrase),
            });
        }
        const word = wordRange(doc, event.clientX, event.clientY);
        if (!word) return clear();
        const { range, info, sentenceRange } = word;
        paint(range, frame, {
          ...info,
          cfi: contents.cfiFromRange(range),
          sentenceCfi: contents.cfiFromRange(sentenceRange),
          chapter: last?.chapter ?? config.chapter,
        });
      });
      doc.addEventListener('keydown', (event) => {
        if (disposed || event.ctrlKey || event.metaKey || event.altKey) return;
        if (config.key(event.key, true)) event.preventDefault();
      });
    }
    async function open() {
      try {
        const buffer = await sample(config.source);
        if (disposed) return;
        book = ePub(buffer, { replacements: 'blobUrl' });
        await book.opened;
        if (disposed) return;
        // The manager resolves CFI targets before rendition.hooks.content runs.
        // Install the type rules before measuring, including on chapter changes.
        book.spine.hooks.content.register((doc) => {
          const style = doc.createElementNS('http://www.w3.org/1999/xhtml', 'style');
          style.textContent = typography(config.prefs);
          doc.querySelector('head').appendChild(style);
        });
        const chapters = book.spine.spineItems.filter((item) =>
          config.source === 'moby' ? /chapter_\d+\.xhtml$/.test(item.href) : /ch\d+\.xhtml$/.test(item.href),
        );
        const start = chapters[config.chapter] || chapters[0];
        const cfi = config.cfi;
        const options = {
          width: '100%',
          height: '100%',
          flow: 'paginated',
          manager: 'default',
          gap: 8,
          spread: 'none',
          allowScriptedContent: false,
        };
        rendition = book.renderTo(host, options);
        rendition.hooks.content.register(listen);
        rendition.on('relocated', (loc) => {
          if (disposed || !loc?.start) return;
          const chapter = chapters.findIndex((i) => i.index === loc.start.index);
          if (chapter === -1) return;
          const { total } = loc.start.displayed;
          const { container, layout } = rendition.manager;
          const page = columnPage(loc.start.displayed, container.scrollLeft, layout.delta);
          last = {
            chapter,
            page,
            total,
            cfi: loc.start.cfi,
            first: chapter === 0 && page === 1,
            final: chapter === chapters.length - 1 && page >= total,
          };
          turning = false;
          stamp++;
          clearTimeout(timeout);
          setStatus('');
          config.moved(last);
        });
        api.clear = () => {
          unmark?.();
          unmark = null;
        };
        api.turn = async (delta) => {
          if (!last || turning || disposed || (delta > 0 ? last.final : last.first)) return;
          clear();
          turning = true;
          const step = stamp;
          try {
            const target = last.page + delta;
            if (target >= 1 && target <= last.total) {
              // Use absolute offsets so repeated fractional rounding cannot
              // accumulate or make epub.js skip the last page of a chapter.
              const manager = rendition.manager;
              manager.scrollTo((target - 1) * manager.layout.delta, 0, true);
              await rendition.reportLocation();
            } else if (delta > 0) await rendition.next();
            else await rendition.prev();
          } catch {
            fail();
          } finally {
            setTimeout(() => {
              if (stamp === step) turning = false;
            }, 350);
          }
        };
        api.chapter = async (index) => {
          if (!chapters[index] || disposed) return;
          clear();
          turning = true;
          try {
            await rendition.display(chapters[index].href);
          } catch {
            fail();
          }
        };
        api.firstWord = () => {
          const contents = rendition.getContents()[0];
          if (!contents) return;
          const doc = contents.document,
            frame = doc.defaultView.frameElement;
          const walker = doc.createTreeWalker(doc.body, 4);
          let node;
          while ((node = walker.nextNode())) {
            if (!node.parentElement.closest('p,li')) continue;
            for (const m of node.data.matchAll(/[a-z]+/gi)) {
              const range = doc.createRange();
              range.setStart(node, m.index);
              range.setEnd(node, m.index + m[0].length);
              const box = visibleRect(range, frame, host)[0];
              if (!box) continue;
              const bounds = frame.getBoundingClientRect();
              node.parentElement.dispatchEvent(
                new doc.defaultView.MouseEvent('click', {
                  bubbles: true,
                  clientX: box.left - bounds.left + box.width / 2,
                  clientY: box.top - bounds.top + box.height / 2,
                }),
              );
              return;
            }
          }
        };
        timeout = setTimeout(fail, 12000);
        const anchor = cfi && book.spine.get(cfi)?.index === start.index ? cfi : null;
        try {
          await rendition.display(anchor || start.href);
        } catch (err) {
          if (!anchor) throw err;
          await rendition.display(start.href);
          config.fallback();
        }
        if (disposed || !config.returnWord) return;
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (disposed) return;
            try {
              const contents = rendition.getContents()[0];
              const range = contents.range(config.returnWord.cfi);
              if (
                !range ||
                range.toString() !== config.returnWord.surface ||
                !visibleRect(range, contents.document.defaultView.frameElement, host).length
              )
                return config.fallback();
              unmark = surface(contents.document, range, config.prefs.revised && host, true);
              config.found();
            } catch {
              config.fallback();
            }
          }),
        );
      } catch {
        fail();
      }
    }
    open();
    return () => {
      disposed = true;
      clearTimeout(timeout);
      unmark?.();
      api.turn = api.chapter = api.firstWord = api.clear = null;
      if (book?.isOpen) book.destroy();
      else book?.opened.then(() => book.destroy()).catch(() => {});
    };
  }, [retry, config]);
  return (
    <>
      <div ref={target} className="book-viewport" />
      {status && (
        <div role="status" className="engine-status">
          {status}
          {status === '章节未能打开' && (
            <button
              className="outline"
              onClick={() => {
                setStatus('正在重试…');
                setRetry((n) => n + 1);
              }}
            >
              重试
            </button>
          )}
        </div>
      )}
    </>
  );
}
export function mount(host, config) {
  const root = createRoot(host);
  const api = {
    dispose: () => root.unmount(),
    update: (props) => root.render(<Reader config={props} api={api} />),
  };
  api.update(config);
  return api;
}
