import { ArrowRight, Check, CircleAlert, UserRound } from 'lucide-react';
import { useEffect, useReducer, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { StudyHeader, studyTitle } from './components/StudyHeader';
import { Feedback, Prompt, WordHead } from './components/Exercise';
import { ReviewController, demos } from './mock/controller';
import type { Demo, Kind, Outcome } from './mock/controller';
import { partOfSpeech } from './presentation';

const kinds: Kind[] = ['new', 'due'];
const demoLinks: Record<Demo, string> = {
  normal: '正常流程', submit: '提交失败与未知回执', load: '下一题与结算加载失败',
  partial: '部分结算与资料恢复', blocked: '全组已确认暂缓', removed: '全组取消收藏',
  history: '结算固定后取消收藏', translation: '模拟翻译失败与重试',
  'home-error': '首页读取失败与重试', empty: '真正空状态', plan: '到期义务待确认',
};

export function App() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [controller] = useState(() => {
    const demo = new URLSearchParams(window.location.search).get('demo') as Demo;
    return new ReviewController(demos.includes(demo) ? demo : 'normal');
  });
  const [, render] = useReducer(revision => revision + 1, 0);
  const previous = useRef(pathname);
  useEffect(() => {
    const oldKind = kinds.find(kind => previous.current === '/review/' + kind);
    if (oldKind && pathname !== previous.current) controller.pause(oldKind);
    previous.current = pathname;
    const kind = kinds.find(type => pathname === '/review/' + type);
    document.title = 'Readict · ' + (kind ? studyTitle[kind] : pathname.startsWith('/review/summary/') ? '学习结算' : '单词学习');
    window.scrollTo(0, 0);
  }, [controller, pathname]);

  const go = (path: string) => void navigate(path + search);
  function routeResult(result: ReturnType<ReviewController['open']>) {
    if (result.type === 'summary') go('/review/summary/' + result.id);
    else render();
  }
  function start(kind: Kind) {
    controller.retryBlocked(kind);
    const result = controller.open(kind);
    render();
    if (result.type === 'summary') go('/review/summary/' + result.id);
    else if (result.type !== 'ignored') go('/review/' + kind);
  }
  return <Routes>
    <Route path="/" element={<Navigate replace to={'/review' + search} />} />
    <Route path="/review" element={<Home controller={controller} start={start} refresh={render} />} />
    {kinds.map(kind => <Route key={kind} path={'/review/' + kind} element={
      <Study key={kind} kind={kind} controller={controller} refresh={render} routeResult={routeResult} exit={() => {
        controller.pause(kind);
        go('/review');
      }} />
    } />)}
    <Route path="/review/summary/:id" element={<SummaryPage controller={controller} refresh={render} start={start} exit={() => go('/review')} />} />
    <Route path="/demo" element={<main className="demo-page">
      <h1>单词学习原型演示</h1>
      <p>打开一条演示路径会开始新的模拟会话。</p>
      <ul>{demos.map(demo => <li key={demo}><a href={'/review?demo=' + demo}>{demoLinks[demo]}</a></li>)}</ul>
    </main>} />
    <Route path="*" element={<Navigate replace to={'/review' + search} />} />
  </Routes>;
}

function Home({ controller, start, refresh }: {
  controller: ReviewController;
  start: (kind: Kind) => void;
  refresh: () => void;
}) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 140);
    return () => window.clearTimeout(timer);
  }, []);
  const state = { new: controller.home('new'), due: controller.home('due') };
  const historyId = controller.endHistoryDemo();
  return <div className="home-shell">
    <header className="app-header">
      <div className="app-header-inner">
        <Link to={'/review' + window.location.search} className="app-brand" aria-label="Readict 单词学习"><span className="brand-mark" aria-hidden>r</span>Readict</Link>
        <nav aria-label="主导航">
          <span aria-disabled="true">我的书架</span><span aria-disabled="true">我的收藏</span>
          <Link to={'/review' + window.location.search} aria-current="page">单词学习
            {!loading && !state.due.unavailable && !state.due.checking && state.due.pending > 0 && <span className="nav-count" aria-label={'待复习 ' + state.due.pending + ' 词'}>{state.due.pending}</span>}
          </Link>
        </nav>
        <span className="avatar" title="原型演示账号" aria-label="原型演示账号" role="img"><UserRound size={19} aria-hidden /></span>
      </div>
    </header>
    <main className="home-main">
      <h1>单词学习</h1>
      <p className="intro">从收藏的单词开始学习与复习。</p>
      <dl className="today">
        {kinds.map(kind => <div key={kind}><dt>{kind === 'new' ? '今日已学习新词' : '今日已复习旧词'}</dt>
          <dd>{loading || state[kind].unavailable || state[kind].checking ? '—' : state[kind].today}</dd></div>)}
      </dl>
      <div className="entries">
        {kinds.map(kind => {
          const info = state[kind];
          const learning = kind === 'new';
          const blocked = info.pending > 0 && info.blocked === info.pending;
          const hasTask = info.checking || info.pending > 0 || info.planIssue;
          const countKnown = !loading && !info.unavailable && !info.checking && !(info.planIssue && !info.pending);
          return <section className="entry" key={kind}>
            <h2>{studyTitle[kind]}</h2>
            <p className="entry-count"><strong>{countKnown ? info.pending : '—'}</strong><span>词待{learning ? '学习' : '复习'}</span></p>
            <div className="entry-notes">
              {loading ? <p role="status">正在读取学习状态…</p> : info.unavailable ? <p role="alert">学习状态暂时无法读取</p> : <>
                {info.checking && <p className="warn-text">有一次提交尚未确认，继续后可核对。</p>}
                {info.group && <p>当前组完成 {info.group.completed} / {info.group.size} 词</p>}
                {info.blocked > 0 && <p className="warn-text">其中 {info.blocked} 词暂不可练</p>}
                {info.planIssue && <p className="warn-text">有 2 词复习计划异常，到期状态待核对。</p>}
                {!hasTask && <p>{learning ? '暂无待学习单词' : '暂无到期复习'}</p>}
              </>}
            </div>
            {loading ? <button className="button primary" disabled>正在读取</button> : info.unavailable ? <button className="button primary" onClick={() => {
              controller.retryHome();
              refresh();
            }}>重试</button> : info.planIssue && !info.pending ? <PlanRetry /> : hasTask ? <button className="button primary" onClick={() => start(kind)}>
              {blocked ? '重试' : (info.group ? '继续' : '开始') + (learning ? '学习' : '复习')}
            </button> : <button className="button primary" disabled>{learning ? '暂无新词' : '暂无到期旧词'}</button>}
          </section>;
        })}
      </div>
      {historyId && <Link className="history-link" to={'/review/summary/' + historyId + window.location.search}>查看固定的历史结算</Link>}
    </main>
    <footer className="home-footer"><strong>Readict</strong><span>读原文，也读懂每一个词。</span><span>原型演示</span></footer>
  </div>;
}

function PlanRetry() {
  const [retried, setRetried] = useState(false);
  return <>
    <button className="button primary" onClick={() => setRetried(true)}>核对</button>
    {retried && <p className="warn-text" role="status">复习计划仍待确认。</p>}
  </>;
}

type RouteResult = (result: ReturnType<ReviewController['open']>) => void;

function Study({ kind, controller, refresh, exit, routeResult }: {
  kind: Kind;
  controller: ReviewController;
  refresh: () => void;
  exit: () => void;
  routeResult: RouteResult;
}) {
  const question = controller.question(kind);
  const answer = controller.answer(kind);
  const issue = controller.issue(kind);
  const progress = controller.progress(kind);
  const body = useRef<HTMLDivElement>(null);
  const pending = useRef<number | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => window.clearTimeout(pending.current), []);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [question?.id, !!answer]);

  function request(operation: () => ReturnType<ReviewController['open']>) {
    if (pending.current !== undefined) return;
    setBusy(true);
    pending.current = window.setTimeout(() => {
      pending.current = undefined;
      const result = operation();
      if (result.type !== 'summary') setBusy(false);
      routeResult(result);
    }, 220);
  }
  function choose(value: number | boolean | null) {
    if (!question) return;
    controller.reveal(kind, question.id, value);
    refresh();
  }

  if (!progress.size && !busy) return <Navigate replace to="/review" />;
  const showCorrect = answer?.canCorrect && issue !== 'unknown';
  const button = busy ? (issue === 'next' ? '正在加载…' : issue === 'unknown' ? '正在核对…' : '正在提交…') : issue === 'unknown' ? '核对提交结果' : issue === 'save' ? '重试提交' : issue === 'next' ? '重试加载下一题' : '下一词';
  const message = issue === 'unknown' ? '提交结果尚未确认。请核对后继续。' : issue === 'save' ? '本次结果未保存，可重试。' : issue === 'next' ? '上一题已保存，下一题加载失败。' : '';

  return <main className="study">
    <StudyHeader kind={kind} progress={progress} onExit={exit} exitDisabled={busy} audio={controller.autoAudio} onAudio={enabled => {
      controller.autoAudio = enabled;
      refresh();
    }} />
    {question && <WordHead key={question.id} question={question} auto={controller.autoAudio} attempted={controller.attemptedAudio} />}
    <div className="study-body" ref={body}>
      <div className="measure">
        {answer && question ? <Feedback key={question.id} answer={answer} failTranslation={controller.demo === 'translation'} /> :
          question ? <Prompt question={question} choose={choose} /> : null}
      </div>
    </div>
    <footer className="study-footer">
      {message && <p className="notice" role="alert"><CircleAlert size={18} aria-hidden />{message}</p>}
      <div className="action-row" aria-busy={busy}>
        {answer || issue ? <>
          {showCorrect && <button className="button secondary" disabled={busy} onClick={() => {
            if (question) controller.correct(kind, question.id);
            refresh();
          }}>记错了</button>}
          <button className="button primary next" disabled={busy} onClick={() => {
            if (issue === 'next') request(() => controller.retryNext(kind));
            else if (issue === 'unknown') request(() => controller.reconcile(kind));
            else if (question) request(() => controller.submit(kind, question.id));
          }}>{button}{!busy && !issue && <ArrowRight size={17} aria-hidden />}</button>
        </> : question?.type === 'choice' ? <button className="button text-button reveal" onClick={() => choose(null)}>查看释义</button> : <>
          <button className="button secondary" onClick={() => choose(false)}>不认识</button>
          <button className="button primary" onClick={() => choose(true)}>认识</button>
        </>}
      </div>
    </footer>
  </main>;
}

const summaryTitle: Record<Exclude<Outcome, 'complete'>, string> = {
  partial: '本组部分完成', blocked: '本组资料或计划暂不可用', invalid: '本组已失效',
};
const memberStatus = { done: '已完成', blocked: '暂缓', removed: '已移除' };

function SummaryPage({ controller, refresh, start, exit }: {
  controller: ReviewController; refresh: () => void; start: (kind: Kind) => void; exit: () => void;
}) {
  const { id = '' } = useParams();
  const result = controller.result(id);
  if (!result) return <Navigate replace to="/review" />;
  const { kind, outcome } = result;
  const complete = outcome === 'complete';
  const invalid = outcome === 'invalid';
  const home = controller.home(kind);
  const loadFailed = controller.summaryUnavailable(id);
  return <div className="summary-shell">
    <StudyHeader kind={kind} onExit={exit} />
    <main className="summary">
      {loadFailed ? <>
        <h1>本组结果暂无法读取</h1>
        <p className="notice" role="alert"><CircleAlert size={18} aria-hidden />最后一题已保存，请重试读取本组结果。</p>
        <div className="summary-actions"><button className="button secondary" onClick={exit}>返回学习首页</button><button className="button primary" onClick={() => {
          controller.retrySummary(id);
          refresh();
        }}>重试读取</button></div>
      </> : <>
        <h1>{complete && <Check size={24} className="done-icon" aria-hidden />}{complete ? '本组' + studyTitle[kind] + '完成' : summaryTitle[outcome]}</h1>
        {invalid ? <p className="summary-note">原 {result.removed} 词均已取消收藏。</p> : <>
          <dl className="summary-stats">
            <div><dt>完成单词</dt><dd>{result.completed}<small> / {result.size}</small></dd></div>
            <div><dt>练习次数</dt><dd>{result.practices}</dd></div>
            <div><dt>未通过次数</dt><dd>{result.errors}</dd></div>
          </dl>
          {result.blocked > 0 && <p className="notice"><CircleAlert size={18} aria-hidden />{result.blocked} 词暂不可练，资料或计划恢复后可以继续。</p>}
          {result.removed > 0 && <p className="summary-note">本组原 {result.size + result.removed} 词，已移除 {result.removed} 词。</p>}
        </>}
        <ul className="members" aria-label="本组单词">
          {result.members.map(member => <li key={member.id}>
            <span className="member-word" lang="en">{member.lemma}</span>
            <span className="member-meaning">{member.pos && <small lang="en">{partOfSpeech(member.pos)}</small>}{member.sense}</span>
            <span className={'member-status ' + member.status}>{memberStatus[member.status]}</span>
          </li>)}
        </ul>
        {!invalid && !home.pending && <p className="summary-note">{kind === 'new' ? '暂无待学习单词。' : '暂无到期复习。'}</p>}
        <div className="summary-actions">
          <button className={'button ' + (invalid || !home.pending ? 'primary' : 'secondary')} onClick={exit}>{invalid ? '返回学习首页' : '结束学习'}</button>
          {!invalid && home.pending > 0 && <button className="button primary" onClick={() => {
            start(kind);
            if (outcome === 'blocked') exit();
          }}>{outcome === 'blocked' ? '重试' : kind === 'new' ? '再学一组' : '再复习一组'}</button>}
        </div>
      </>}
    </main>
  </div>;
}
