import { dueWords, newWords } from './fixtures';
import type { Example, Word } from './fixtures';

export type Kind = 'new' | 'due';
export type Outcome = 'complete' | 'partial' | 'blocked' | 'invalid';
export type Problem = 'save' | 'unknown' | 'next' | 'summary';
export type Demo = 'normal' | 'submit' | 'load' | 'partial' | 'blocked' | 'removed' | 'history' | 'translation' | 'home-error' | 'empty' | 'plan';
export const demos: Demo[] = ['normal', 'submit', 'load', 'partial', 'blocked', 'removed', 'history', 'translation', 'home-error', 'empty', 'plan'];

type Task = {
  id: string;
  wordIndex: number;
  stage: 0 | 1 | 2;
  done: boolean;
  canceled: boolean;
  blocked: boolean;
  firstAgain?: string;
};
type Material = (typeof newWords)[number];
export type Question = {
  id: string;
  lemma: string;
  ipa?: string;
  recording: Word['recording'];
} & ({ type: 'choice'; options: readonly string[] } | { type: 'context'; example: Pick<Example, 'sentence' | 'start' | 'end'> } | { type: 'recall' });
export type Answer = {
  pass: boolean;
  picked?: string;
  correct?: string;
  canCorrect: boolean;
  senses: Word['senses'];
  examples: Example[];
};
export type Summary = {
  id: string;
  kind: Kind;
  outcome: Outcome;
  completed: number;
  size: number;
  removed: number;
  blocked: number;
  practices: number;
  errors: number;
  members: { id: string; lemma: string; sense?: string; pos?: string; status: 'done' | 'blocked' | 'removed' }[];
};
type Exercise = { id: string; taskId: string };
type Group = {
  id: string;
  kind: Kind;
  members: Task[];
  waiting: Task[];
  last: Map<string, number>;
  practices: number;
  errors: number;
  current?: Exercise;
  answer?: Answer;
  problem?: Problem;
  pendingReceipt?: { exercise: Exercise; at: string };
};
type Submission = { type: 'exercise' | 'summary' | 'problem' | 'ignored'; id?: string };

export class ReviewController {
  private tasks: Record<Kind, Task[]>;
  private active: Partial<Record<Kind, Group>> = {};
  private summaries = new Map<string, Summary>();
  private issued = 0;
  private failedSave = false;
  private unknownSave = false;
  private failedNext = false;
  private failedSummary?: string;
  private didFailSummary = false;
  private partialTriggered = false;
  private sourceUnavailable: boolean;
  private processed = new Set<string>();
  readonly updates: { taskId: string; rating: 'Good' | 'Again'; firstAt: string; completedAt: string }[] = [];
  autoAudio = true;
  readonly attemptedAudio = new Set<string>();

  constructor(readonly demo: Demo = 'normal', private now = () => new Date().toISOString()) {
    this.sourceUnavailable = demo === 'home-error';
    const tasks = (kind: Kind, count: number) => Array.from({ length: count }, (_, index): Task => ({
      id: kind + '-' + index, wordIndex: index, stage: 0, done: false, canceled: false, blocked: false,
    }));
    this.tasks = {
      new: tasks('new', demo === 'empty' ? 0 : newWords.length),
      due: tasks('due', demo === 'empty' || demo === 'plan' ? 0 : dueWords.length),
    };
    if (demo === 'history') this.prepareHistory();
  }

  home(kind: Kind) {
    const pending = this.tasks[kind].filter(task => !task.done && !task.canceled);
    const group = this.active[kind];
    return {
      unavailable: this.sourceUnavailable,
      checking: !!group?.pendingReceipt,
      pending: pending.length,
      today: this.updates.filter(update => update.taskId.startsWith(kind + '-')).length,
      blocked: pending.filter(task => task.blocked).length,
      planIssue: this.demo === 'plan' && kind === 'due',
      group: group && this.progress(kind),
    };
  }

  retryHome() { this.sourceUnavailable = false; }
  endHistoryDemo() { return this.demo === 'history' ? this.summaries.keys().next().value : undefined; }

  open(kind: Kind): Submission {
    if (this.sourceUnavailable) return { type: 'ignored' };
    const existing = this.active[kind];
    if (existing) {
      if (existing.problem === 'next' || existing.problem === 'unknown') return { type: 'problem' };
      return { type: 'exercise' };
    }
    const members = this.tasks[kind].filter(task => !task.done && !task.canceled && !task.blocked).slice(0, 10);
    if (!members.length) return { type: 'ignored' };
    const group: Group = {
      id: kind + '-group-' + ++this.issued, kind, members, waiting: [...members],
      last: new Map(), practices: 0, errors: 0,
    };
    this.active[kind] = group;
    if (kind === 'new' && this.demo === 'blocked') {
      for (const task of members) task.blocked = true;
    }
    if (kind === 'new' && this.demo === 'removed') {
      for (const task of members) task.canceled = true;
    }
    return this.advance(group);
  }

  retryBlocked(kind: Kind) {
    if (kind === 'new' && this.demo === 'partial' && this.partialTriggered) {
      for (const task of this.tasks.new) task.blocked = false;
    }
  }

  pause(kind: Kind) {
    const group = this.active[kind];
    if (group?.current && group.problem !== 'unknown') {
      // No confirmed event: restore the same exercise with the same options.
      group.answer = undefined;
      group.problem = undefined;
    }
  }

  progress(kind: Kind) {
    const members = this.active[kind]?.members.filter(task => !task.canceled) ?? [];
    return {
      size: members.length,
      completed: members.filter(task => task.done).length,
      blocked: members.filter(task => !task.done && task.blocked).length,
    };
  }

  question(kind: Kind): Question | undefined {
    const group = this.active[kind];
    if (!group?.current || group.problem === 'next') return undefined;
    const task = this.currentTask(group);
    const word = this.material(kind, task);
    const head = { id: group.current.id, lemma: word.lemma, ipa: word.ipa, recording: word.recording };
    const choiceStage = kind === 'new' ? task.stage === 0 : task.stage === 1;
    if (choiceStage && word.choice) return { ...head, type: 'choice', options: [...word.choice.options] };
    if (kind === 'new' && task.stage === 1 && word.examples.length) {
      const { sentence, start, end } = word.examples[0];
      return { ...head, type: 'context', example: { sentence, start, end } };
    }
    return { ...head, type: 'recall' };
  }

  issue(kind: Kind) { return this.active[kind]?.problem; }
  answer(kind: Kind) { return this.active[kind]?.answer; }
  result(id: string) {
    const summary = this.summaries.get(id);
    if (!summary) return undefined;
    // History counts stay fixed; current access to lexical material can change.
    return { ...summary, members: summary.members.map(member =>
      this.tasks[summary.kind].some(task => task.id === member.id && task.canceled)
        ? { ...member, sense: undefined, pos: undefined } : member) };
  }
  summaryUnavailable(id: string) { return this.failedSummary === id; }
  retrySummary(id: string) { if (this.failedSummary === id) this.failedSummary = undefined; }

  reveal(kind: Kind, exerciseId: string, choice: number | boolean | null) {
    const group = this.active[kind];
    const question = this.question(kind);
    if (!question || question.id !== exerciseId || !group || group.answer || group.problem) return;
    const word = this.material(kind, this.currentTask(group));
    if (question.type === 'choice' && choice !== null &&
        (typeof choice !== 'number' || !Number.isInteger(choice) || question.options[choice] === undefined)) return;
    if (question.type !== 'choice' && typeof choice !== 'boolean') return;
    const isChoice = question.type === 'choice';
    group.answer = {
      pass: isChoice ? choice === word.choice?.correct : choice === true,
      picked: isChoice && typeof choice === 'number' ? question.options[choice] : undefined,
      correct: isChoice && word.choice ? word.choice.options[word.choice.correct] : undefined,
      canCorrect: !isChoice && choice === true,
      senses: word.senses, examples: word.examples.slice(0, 3),
    };
  }

  correct(kind: Kind, exerciseId: string) {
    const group = this.active[kind];
    if (group?.current?.id === exerciseId && group.answer?.canCorrect && group.problem !== 'unknown') {
      group.answer = { ...group.answer, pass: false, canCorrect: false };
      group.problem = undefined;
    }
  }

  submit(kind: Kind, exerciseId: string): Submission {
    const group = this.active[kind];
    const exercise = group?.current;
    if (!group || !exercise || exercise.id !== exerciseId || !group.answer ||
        this.processed.has(exercise.id) || group.problem === 'unknown') return { type: 'ignored' };
    if (this.demo === 'submit' && !this.failedSave) {
      this.failedSave = true;
      group.problem = 'save';
      return { type: 'problem' };
    }
    const at = this.now();
    if (this.demo === 'submit' && !this.unknownSave) {
      this.unknownSave = true;
      group.pendingReceipt = { exercise, at };
      group.problem = 'unknown';
      return { type: 'problem' };
    }
    return this.confirm(group, exercise, at);
  }

  reconcile(kind: Kind): Submission {
    const group = this.active[kind];
    const receipt = group?.pendingReceipt;
    if (!group || !receipt) return { type: 'ignored' };
    return this.confirm(group, receipt.exercise, receipt.at);
  }

  retryNext(kind: Kind): Submission {
    const group = this.active[kind];
    if (!group || group.problem !== 'next') return { type: 'ignored' };
    group.problem = undefined;
    return this.advance(group);
  }

  private confirm(group: Group, exercise: Exercise, at: string): Submission {
    const task = this.currentTask(group);
    const pass = group.answer!.pass;
    const kind = group.kind;
    this.processed.add(exercise.id);
    group.practices++;
    if (!pass) group.errors++;
    group.last.set(task.id, group.practices);
    group.waiting = group.waiting.filter(member => member !== task);
    group.current = undefined;
    group.answer = undefined;
    group.problem = undefined;
    group.pendingReceipt = undefined;

    if (kind === 'new') {
      if (!pass) task.stage = 0;
      else if (task.stage === 0) task.stage = 1;
      else if (task.stage === 1) task.stage = 2;
      else task.done = true;
    } else if (task.stage === 0) {
      if (pass) task.done = true;
      else {
        task.stage = 1;
        task.firstAgain = at;
      }
    } else if (task.stage === 2 && pass) task.done = true;
    else task.stage = pass ? 2 : 1;

    if (task.done) this.updates.push({
      taskId: task.id, rating: task.firstAgain ? 'Again' : 'Good',
      firstAt: task.firstAgain ?? at, completedAt: at,
    });
    else group.waiting.push(task);

    const outcome = this.advance(group);
    if (this.demo === 'load' && !this.failedNext && outcome.type === 'exercise') {
      this.failedNext = true;
      group.problem = 'next';
      return { type: 'problem' };
    }
    return outcome;
  }

  private advance(group: Group): Submission {
    if (group.current) return { type: 'exercise' };
    const { kind } = group;
    if (this.demo === 'partial' && kind === 'new' && !this.partialTriggered &&
        group.members.length === 10 && group.members.filter(task => task.done).length === 9) {
      group.waiting[0].blocked = true;
      this.partialTriggered = true;
    }
    const waiting = group.waiting.filter(task => !task.canceled && !task.blocked && !task.done);
    const task = waiting.find(candidate => {
      const previous = group.last.get(candidate.id);
      return previous === undefined || group.practices - previous >= 2;
    }) ?? waiting[0];
    if (task) {
      group.current = { id: 'exercise-' + ++this.issued, taskId: task.id };
      return { type: 'exercise' };
    }
    const { size, completed, blocked } = this.progress(kind);
    const outcome = size === 0 ? 'invalid' : completed === size ? 'complete' : completed ? 'partial' : 'blocked';
    this.summaries.set(group.id, {
      id: group.id, kind, outcome, completed, size, blocked, removed: group.members.length - size,
      practices: group.practices, errors: group.errors,
      members: group.members.map(task => ({
        id: task.id, lemma: this.material(kind, task).lemma,
        sense: task.canceled ? undefined : this.material(kind, task).senses[0]?.text,
        pos: task.canceled ? undefined : this.material(kind, task).senses[0]?.pos,
        status: task.canceled ? 'removed' : task.done ? 'done' : 'blocked',
      })),
    });
    delete this.active[kind];
    if (this.demo === 'load' && !this.didFailSummary) {
      this.didFailSummary = true;
      this.failedSummary = group.id;
    }
    return { type: 'summary', id: group.id };
  }

  private currentTask(group: Group) {
    return group.members.find(task => task.id === group.current!.taskId)!;
  }

  private material(kind: Kind, task: Task): Material {
    return (kind === 'new' ? newWords : dueWords)[task.wordIndex];
  }

  private prepareHistory() {
    this.open('due');
    for (let i = 0; i < 10; i++) {
      const exercise = this.question('due')!;
      this.reveal('due', exercise.id, true);
      this.submit('due', exercise.id);
    }
    this.tasks.due[0].canceled = true;
  }
}
