import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ReviewController } from './controller';
import { dueWords, newWords } from './fixtures';
import type { Kind, Question } from './controller';

function act(controller: ReviewController, kind: Kind, pass = true) {
  const question = controller.question(kind)!;
  assert.ok(question);
  const words = kind === 'new' ? newWords : dueWords;
  const choice = words.find(word => word.lemma === question.lemma)?.choice;
  controller.reveal(kind, question.id, question.type === 'choice' ? (pass ? choice!.correct : null) : pass);
  return controller.submit(kind, question.id);
}

function finish(controller: ReviewController, kind: Kind) {
  for (let i = 0; i < 45; i++) {
    const next = act(controller, kind);
    if (next.type === 'summary') return controller.result(next.id!)!;
    assert.equal(next.type, 'exercise');
  }
  assert.fail('group did not end');
}

test('new words reset independently and finish on the third confirmed stage', () => {
  const model = new ReviewController();
  model.open('new');
  for (let i = 0; i < 10; i++) act(model, 'new');
  const context = model.question('new')!;
  assert.equal(context.lemma, 'reluctant');
  assert.equal(context.type, 'context');
  assert.equal(model.home('new').pending, 12);
  assert.equal(model.progress('new').completed, 0);
  model.reveal('new', context.id, true);
  model.correct('new', context.id);
  assert.equal(model.progress('new').completed, 0);
  model.submit('new', context.id);
  assert.equal(model.submit('new', context.id).type, 'ignored');
  for (let i = 0; i < 9; i++) act(model, 'new');
  assert.equal(model.question('new')?.type, 'choice');
  assert.equal(model.question('new')?.lemma, 'reluctant');
  const result = finish(model, 'new');
  assert.deepEqual([result.completed, result.practices, result.errors], [10, 32, 1]);
  assert.equal(model.home('new').today, 10);
  assert.equal(model.home('new').pending, 2);
  model.open('new');
  assert.equal(finish(model, 'new').size, 2);
});

test('old word retains its first Again through multiple attempts; tail can repeat', () => {
  let counter = 0;
  const model = new ReviewController('normal', () => 'instant-' + ++counter);
  model.open('due');
  act(model, 'due', false);
  for (let i = 0; i < 9; i++) act(model, 'due');
  assert.equal(model.question('due')?.lemma, 'resolve');
  assert.equal(model.question('due')?.type, 'choice');
  act(model, 'due');
  assert.equal(model.question('due')?.type, 'recall');
  act(model, 'due', false);
  assert.equal(model.question('due')?.type, 'choice');
  act(model, 'due');
  const result = finish(model, 'due');
  assert.deepEqual([result.completed, result.practices, result.errors], [10, 14, 2]);
  assert.deepEqual(model.updates.at(-1), {
    taskId: 'due-0', rating: 'Again', firstAt: 'instant-1', completedAt: 'instant-14',
  });
});

test('normal rotation uses confirmed other exercises; reveals and pause keep the instance', () => {
  const model = new ReviewController();
  model.open('new');
  const original = model.question('new') as Extract<Question, { type: 'choice' }>;
  assert.equal(Object.hasOwn(original, 'correct'), false);
  assert.equal(Object.hasOwn(original, 'senses'), false);
  model.reveal('new', original.id, 0);
  model.pause('new');
  model.open('due');
  act(model, 'due');
  model.open('new');
  assert.deepEqual(model.question('new'), original);
  assert.equal(model.answer('new'), undefined);
  assert.equal(model.progress('new').completed, 0);

  const last: Record<string, number> = {};
  for (let i = 0; i < 30; i++) {
    const current = model.question('new')!;
    if (current.lemma in last) assert.ok(i - last[current.lemma] >= 3);
    last[current.lemma] = i;
    act(model, 'new');
  }
});

test('unknown receipt and next-load failure do not reopen or double-apply an event', () => {
  const model = new ReviewController('submit');
  model.open('due');
  const current = model.question('due')!;
  model.reveal('due', current.id, true);
  assert.equal(model.submit('due', current.id).type, 'problem');
  assert.equal(model.issue('due'), 'save');
  assert.equal(model.submit('due', current.id).type, 'problem');
  assert.equal(model.issue('due'), 'unknown');
  model.pause('due');
  assert.equal(model.home('due').checking, true);
  assert.equal(model.progress('due').completed, 0);
  assert.equal(model.submit('due', current.id).type, 'ignored');
  model.reconcile('due');
  assert.equal(model.reconcile('due').type, 'ignored');
  assert.equal(model.progress('due').completed, 1);

  const loader = new ReviewController('load');
  loader.open('due');
  assert.equal(act(loader, 'due').type, 'problem');
  assert.equal(loader.issue('due'), 'next');
  assert.equal(loader.question('due'), undefined);
  assert.equal(loader.progress('due').completed, 1);
  loader.retryNext('due');
  assert.equal(loader.question('due')?.lemma, 'vivid');
  const result = finish(loader, 'due');
  assert.equal(loader.summaryUnavailable(result.id), true);
  loader.retrySummary(result.id);
  assert.deepEqual(loader.result(result.id), result);
});

test('partial summary freezes counts and recovered task keeps the original stage', () => {
  const model = new ReviewController('partial');
  model.open('new');
  const result = finish(model, 'new');
  assert.deepEqual([result.outcome, result.completed, result.size, result.blocked], ['partial', 9, 10, 1]);
  assert.equal(model.home('new').pending, 3);
  model.retryBlocked('new');
  model.open('new');
  assert.equal(model.question('new')?.lemma, 'steady');
  assert.equal(model.question('new')?.type, 'recall');
  assert.equal(finish(model, 'new').completed, 3);
  assert.deepEqual(model.result(result.id), result);
});

test('zero completion and invalid history remain distinct', () => {
  const blocked = new ReviewController('blocked');
  const first = blocked.result(blocked.open('new').id!)!;
  const removed = new ReviewController('removed');
  const second = removed.result(removed.open('new').id!)!;
  assert.deepEqual([first.outcome, first.completed, first.size, first.blocked], ['blocked', 0, 10, 10]);
  assert.deepEqual([second.outcome, second.completed, second.size, second.removed], ['invalid', 0, 0, 10]);
  const history = new ReviewController('history');
  const summary = history.result(history.endHistoryDemo()!)!;
  assert.equal(summary.completed, 10);
  assert.equal(summary.members[0].sense, undefined);
  assert.equal(summary.members[0].status, 'done');
});
