import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contextAt, rangeAt } from '../passage.mjs';
test('选中的重复词对应自己的起止位置', () => {
  const text = 'At sea. I saw a saw.';
  const hit = contextAt(text, text.lastIndexOf('saw') + 1);
  assert.equal(hit.sentence, 'I saw a saw.');
  assert.equal(hit.wordStart, 8);
  assert.equal(hit.sentence.slice(hit.wordStart, hit.wordEnd), 'saw');
});
test('称谓、时间和句末引号不切碎原句', () => {
  const text = 'Dr. Smith arrived at 3.14 p.m. He said, “Run.”';
  for (const word of ['Dr', 'Smith', 'arrived'])
    assert.equal(contextAt(text, text.indexOf(word)).sentence, 'Dr. Smith arrived at 3.14 p.m.');
  assert.equal(contextAt(text, text.indexOf('Run')).sentence, 'He said, “Run.”');
});
test('空白和补充平面字符保留 DOM 的 UTF-16 偏移', () => {
  const text = '  🐳  A well-known reader doesn’t stop. ';
  for (const token of ['well-known', 'doesn’t']) {
    const hit = contextAt(text, text.indexOf(token) + 4);
    assert.equal(hit.surface, token);
    assert.equal(hit.sentenceStart + hit.wordStart, text.indexOf(token));
    assert.equal(text.slice(hit.sentenceStart, hit.sentenceEnd), hit.sentence);
  }
  assert.equal(contextAt(text, 0), undefined);
});
test('句点和破折号不触发词典', () => {
  assert.equal(contextAt('now—then', 3), undefined);
  assert.equal(contextAt('now.', 3), undefined);
});
function block(...chunks) {
  const nodes = chunks.map((data) => ({ data, length: data.length }));
  return {
    ownerDocument: {
      createTreeWalker: () => ({ nextNode: () => nodes.shift() }),
      createRange: () => ({
        setStart(n, i) {
          this.start = [n.data, i];
        },
        setEnd(n, i) {
          this.end = [n.data, i];
        },
      }),
    },
  };
}
test('跨行内强调节点的词可以重新构造范围', () => {
  const range = rangeAt(block('A bro', 'ken', ' word.'), 2, 8);
  assert.deepEqual(range.start, ['A bro', 2]);
  assert.deepEqual(range.end, ['ken', 3]);
});
test('边界不向前借字符，失效的位置明确报错', () => {
  const r = rangeAt(block('A ', 'word', '!'), 2, 6);
  assert.deepEqual(r.start, ['word', 0]);
  assert.deepEqual(r.end, ['word', 4]);
  assert.throws(() => rangeAt(block('A'), 1, 8), /超出文本范围/);
});
