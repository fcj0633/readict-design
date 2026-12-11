import { Check, Loader2, Square, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Answer, Question } from '../mock/controller';
import type { Example } from '../mock/fixtures';
import { partOfSpeech } from '../presentation';

export function WordHead({ question, auto, attempted }: {
  question: Question; auto: boolean; attempted: Set<string>;
}) {
  const [phase, setPhase] = useState<'idle' | 'loading' | 'playing'>('idle');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (attempted.has(question.id)) return;
    attempted.add(question.id);
    if (auto && question.recording === 'mock') setPhase('loading');
  }, [attempted, auto, question.id, question.recording]);
  useEffect(() => {
    if (phase === 'idle') return;
    const timer = window.setTimeout(() => setPhase(phase === 'loading' ? 'playing' : 'idle'), phase === 'loading' ? 160 : 800);
    return () => window.clearTimeout(timer);
  }, [phase]);

  return <div className="word-head">
    <h1 ref={heading} tabIndex={-1} lang="en" className={question.lemma.length > 19 ? 'long-word' : undefined}>{question.lemma}</h1>
    <div className="word-pronunciation">
      {question.ipa && <span className="ipa">/{question.ipa}/</span>}
      {question.recording === 'mock' ? <>
        <button className="icon-button" aria-label={phase === 'idle' ? '模拟播放发音' : '停止模拟发音'}
          onClick={() => setPhase(phase === 'idle' ? 'loading' : 'idle')}>
          {phase === 'loading' ? <Loader2 className="spinner" size={19} aria-hidden /> : phase === 'playing' ? <Square size={17} aria-hidden /> : <Volume2 size={20} aria-hidden />}
        </button>
        <span className="audio-note" role="status">{phase === 'loading' ? '模拟加载' : phase === 'playing' ? '模拟播放' : '模拟发音'}</span>
      </> : <span className="audio-note">暂无录音</span>}
    </div>
  </div>;
}

function Original({ example }: { example: Pick<Example, 'sentence' | 'start' | 'end'> }) {
  const { sentence, start, end } = example;
  return <p className="original" lang="en">{sentence.slice(0, start)}<mark>{sentence.slice(start, end)}</mark>{sentence.slice(end)}</p>;
}

export function Prompt({ question, choose }: { question: Question; choose: (index: number) => void }) {
  if (question.type === 'choice') {
    return <div className="choices" role="group" aria-label="选择最恰当的中文释义">
      {question.options.map((option, index) => <button className="choice" key={option} onClick={() => choose(index)}>
        <span className="choice-letter">{'ABCD'[index]}</span><span>{option}</span>
      </button>)}
    </div>;
  }
  if (question.type === 'context') return <Original example={question.example} />;
  return <p className="recall-hint">回忆单词含义</p>;
}

function AnswerExample({ example, failFirst }: { example: Example; failFirst: boolean }) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'ready' | 'error'>(example.saved ? 'ready' : 'idle');
  const attempts = useRef(0);
  useEffect(() => {
    if (status !== 'pending') return;
    const timer = window.setTimeout(() => {
      attempts.current++;
      setStatus(failFirst && attempts.current === 1 ? 'error' : 'ready');
    }, 450);
    return () => window.clearTimeout(timer);
  }, [status, failFirst]);

  return <article className="example">
    <Original example={example} />
    <div className="example-meta">
      <span>{example.book}</span>
      {status === 'idle' && <button className="inline-button" onClick={() => setStatus('pending')}>翻译原文</button>}
      {status === 'pending' && <span role="status">正在翻译…</span>}
    </div>
    {status === 'error' && <div className="example-error" role="alert">
      <span>暂时无法获取译文</span><button className="inline-button" onClick={() => setStatus('pending')}>重试翻译</button>
    </div>}
    {status === 'ready' && <div className="translation" role={example.saved ? undefined : 'status'}>
      <p>{example.translation}</p><small>{example.saved ? '已保存译文（模拟）' : '模拟译文'}</small>
    </div>}
  </article>;
}

export function Feedback({ answer, failTranslation }: { answer: Answer; failTranslation: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    feedback.current?.focus({ preventScroll: true });
  }, [answer.pass]);
  const groups = expanded ? answer.senses : answer.senses.slice(0, 3);
  const Icon = answer.pass ? Check : X;
  const label = answer.correct
    ? (answer.pass ? '回答正确' : answer.picked ? '回答未通过' : '已查看释义 · 本题未通过')
    : (answer.pass ? '认识 · 核对释义' : '未通过 · 查看释义');
  return <div className="feedback">
    <div role="status" className={'judgment ' + (answer.pass ? 'success' : 'failure')}>
      <p ref={feedback} tabIndex={-1} className="judgment-label"><Icon size={18} aria-hidden />{label}</p>
      {answer.picked && !answer.pass && <p><strong>你的选择</strong>{answer.picked}</p>}
      {answer.correct && answer.pass && <p>{answer.correct}</p>}
    </div>
    {answer.correct && !answer.pass && <p className="judgment success"><strong>正确答案</strong>{answer.correct}</p>}
    <section className="definitions" aria-label="单词释义">
      <div className="sense-list">
        {groups.map((sense, index) => <div className="sense" key={index}>
          <span lang="en">{partOfSpeech(sense.pos)}</span><p>{sense.text}</p>
        </div>)}
      </div>
      {answer.senses.length > 3 && <button ref={toggle} className="inline-button" aria-expanded={expanded} onClick={() => {
        setExpanded(!expanded);
        if (expanded) requestAnimationFrame(() => toggle.current?.scrollIntoView({ block: 'nearest' }));
      }}>{expanded ? '收起释义' : '更多释义（剩余' + (answer.senses.length - 3) + '组）'}</button>}
    </section>
    {answer.examples.length > 0 && <section className="examples">
      <h2>原文例句</h2>
      {answer.examples.map(example => <AnswerExample key={example.sentence} example={example} failFirst={failTranslation} />)}
    </section>}
  </div>;
}
