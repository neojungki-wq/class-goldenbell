import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Bell, Check, Clock3, Expand, Eye, Minimize, Minus, Play as PlayIcon, RotateCcw, Settings2, Users, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router';
import { gameKey, kinds, loadGame, type Game, type Question } from '../lib/goldenbell';
import { button, field, gold, primary, secondary } from '../lib/golden-ui';
import { EditorDialog } from './QuizEditors';
import './play.css';

const stageButton = `${button} border border-[#7293df] bg-[#1a3c83] text-white hover:bg-[#294f9f]`;
const digits = (n: number) => String(n).padStart(2, '0');
const remaining = (deadline: number) => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

function useChime() {
  const audio = useRef<AudioContext | null>(null);
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem('class-goldenbell.mute.v1') === 'true'; } catch { return false; }
  });
  useEffect(() => () => {
    if (audio.current) void audio.current.close().catch(() => {});
    audio.current = null;
  }, []);
  function unlock() {
    try {
      audio.current ??= new AudioContext();
      if (audio.current.state === 'suspended') void audio.current.resume().catch(() => {});
    } catch { /* A blocked sound never stops the clock. */ }
  }
  function toggle() {
    if (muted) unlock();
    try { localStorage.setItem('class-goldenbell.mute.v1', String(!muted)); } catch { /* Sound still toggles for this session. */ }
    setMuted(!muted);
  }
  const chime = useCallback((sound: 'tick' | 'end' | 'win') => {
    const ctx = audio.current;
    if (muted || !ctx || ctx.state !== 'running') return;
    const notes = sound === 'win' ? [523, 659, 784, 1047] : sound === 'end' ? [784, 523] : [880];
    notes.forEach((frequency, index) => {
      const when = ctx.currentTime + index * .15, duration = sound === 'tick' ? .10 : .25;
      const wave = ctx.createOscillator(), gain = ctx.createGain();
      wave.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, when);
      gain.gain.exponentialRampToValueAtTime(.18, when + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, when + duration);
      wave.connect(gain).connect(ctx.destination);
      wave.start(when); wave.stop(when + duration);
    });
  }, [muted]);
  return { muted, unlock, toggle, chime };
}

function Prompts({ q }: { q: Question }) {
  if (q.kind === 'short') return null;
  const options = q.kind === 'ox' ? ['O', 'X'] : q.options;
  return <ol aria-label={q.kind === 'ox' ? 'OX 보기' : '객관식 보기'} className={`stage-options ${q.kind === 'ox' ? 'stage-ox' : ''}`}>
    {options.map((option, i) => <li key={i}>{q.kind === 'choice' && <span>{i + 1}</span>}<strong>{option}</strong></li>)}
  </ol>;
}

function Celebrate({ alive, initial }: { alive: number; initial: number }) {
  return <div className="stage-center stage-celebrate">
    <div aria-hidden="true" className="stage-confetti">{Array.from({ length: 30 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 7) % 100}%`, top: `${(i * 19 + 3) % 91}%`, backgroundColor: ['#ffdf62', '#6bf4c3', '#f78ab9', '#9cb9ff'][i % 4], animationDelay: `${(i % 9) * 45}ms`, transform: `rotate(${i * 39}deg)` }} />)}</div>
    <div className="stage-winner-bell"><Bell aria-hidden="true" /></div>
    <h1>골든벨!</h1>
    <p>모든 문제를 마쳤어요!</p><p className="stage-winner-count">최종 생존 {alive} / {initial}명</p>
  </div>;
}

function CountEditor({ initial, onSave, onClose }: { initial: number; onSave: (count: number) => void; onClose: () => void }) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const count = Number(new FormData(e.currentTarget).get('initial'));
    if (Number.isInteger(count) && count >= 1 && count <= 999) onSave(count);
  }
  return <EditorDialog title="처음 인원 설정" onClose={onClose}>
    <form onSubmit={submit} className="grid gap-4" autoComplete="off">
      <label className="grid gap-1 font-bold">처음 인원(명) *<input className={field} type="number" name="initial" inputMode="numeric" required min="1" max="999" defaultValue={initial} /></label>
      <p className="text-sm text-[#506381]">저장하면 현재 생존 인원도 처음 인원으로 맞춰요.</p>
      <div className="flex justify-end gap-2"><button type="button" className={secondary} onClick={onClose}>취소</button><button className={primary}>인원 저장</button></div>
    </form>
  </EditorDialog>;
}

function Stage({ start }: { start: Game }) {
  const [game, setGame] = useState(start);
  const [left, setLeft] = useState(() => remaining(start.deadline));
  const [full, setFull] = useState(false);
  const [countOpen, setCountOpen] = useState(false);
  const [message, setMessage] = useState('');
  const screen = useRef<HTMLElement>(null);
  const lastTick = useRef<number | null>(null);
  const { muted, unlock, toggle, chime } = useChime();
  const { index, phase, deadline, initial, alive, set } = game;
  const q = set.questions[index];
  const finalQuestion = index === set.questions.length - 1;
  const critical = phase === 'timing' && left > 0 && left <= 5;

  useEffect(() => {
    try { localStorage.setItem(gameKey, JSON.stringify(game)); }
    catch { setMessage('현재 진행을 저장하지 못했어요. 새로고침하면 일부 진행 내용이 사라질 수 있어요.'); }
  }, [game]);
  useEffect(() => {
    if (phase !== 'timing') return;
    function tick() {
      const next = remaining(deadline);
      setLeft(next);
      if (lastTick.current !== next) {
        lastTick.current = next;
        if (next <= 5 && next >= 1) chime('tick');
        if (next === 0) {
          chime('end');
          setGame(old => old.phase === 'timing' ? { ...old, phase: 'hold' } : old);
        }
      }
    }
    tick();
    const timer = window.setInterval(tick, 80);
    return () => window.clearInterval(timer);
  }, [phase, deadline, chime]);
  useEffect(() => {
    const check = () => setFull(document.fullscreenElement === screen.current);
    document.addEventListener('fullscreenchange', check);
    return () => document.removeEventListener('fullscreenchange', check);
  }, []);

  async function fullscreen() {
    unlock();
    try {
      if (document.fullscreenElement === screen.current) await document.exitFullscreen();
      else if (screen.current?.requestFullscreen) await screen.current.requestFullscreen();
      else throw new Error();
      setMessage('');
    } catch { setMessage('여기서는 전체 화면을 열 수 없어요. 앱을 별도 탭으로 열거나 브라우저의 전체 화면 기능을 사용해 주세요.'); }
  }
  function begin() {
    if (!muted) unlock();
    lastTick.current = null;
    setLeft(q.seconds);
    setGame(old => ({ ...old, phase: 'timing', deadline: Date.now() + q.seconds * 1000 }));
  }
  function next() {
    if (finalQuestion) {
      chime('win');
      setGame(old => ({ ...old, phase: 'finished' }));
    } else setGame(old => ({ ...old, index: old.index + 1, phase: 'ready', deadline: 0 }));
  }

  return <main ref={screen} className="stage-shell" aria-label="골든벨 진행" onPointerDownCapture={() => { if (!muted) unlock(); }}>
    <div className="stage-wrap">
      <header className="stage-header">
        <div className="stage-brand"><span><Bell aria-hidden="true" size={21} /></span><div><strong>학급 골든벨</strong><p>{set.name}</p></div></div>
        <nav aria-label="진행 도구" className="stage-tools">
          <button className={stageButton} onClick={toggle} aria-pressed={!muted} aria-label={muted ? '소리 켜기' : '소리 끄기'} title={muted ? '소리 켜기' : '소리 끄기'}>{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
          <button className={stageButton} onClick={fullscreen}>{full ? <Minimize size={18} /> : <Expand size={18} />} {full ? '전체 화면 닫기' : '전체 화면'}</button>
          <Link to="/" className={stageButton}><ArrowLeft size={17} /> 문제 관리</Link>
        </nav>
      </header>
      {message && <p className="stage-notice" role="status">{message}</p>}
      {phase !== 'finished' && <div className="stage-strip"><div className="stage-number"><span>문제</span> <strong>{digits(index + 1)}</strong><small> / {digits(set.questions.length)}</small><span className="stage-kind">{kinds[q.kind]}</span></div>
        <div className={`stage-clock ${critical ? 'stage-critical' : ''}`} role="timer" aria-label={phase === 'ready' ? '제한 시간' : '남은 시간'}><Clock3 aria-hidden="true" /><strong>{digits(phase === 'ready' ? q.seconds : phase === 'timing' ? left : 0)}</strong><span>초</span></div></div>}
      <section className="stage-board" aria-label={phase === 'finished' ? '골든벨 결과' : '문제 화면'}>
        {phase === 'finished' ? <Celebrate alive={alive} initial={initial} /> : phase === 'hold' ? <div className="stage-center stage-hold" role="status"><Bell aria-hidden="true" /><h1>답 들어!</h1><p>화이트보드를 들어 올려 주세요.</p></div> : phase === 'answer' ? <div className="stage-center stage-answer" role="status"><div className="stage-answer-label"><Check aria-hidden="true" /> 정답</div><h1>{q.kind === 'choice' ? `${q.answer}번 · ${q.options[Number(q.answer) - 1]}` : q.answer}</h1>{q.explanation && <p>{q.explanation}</p>}</div> : <div className={`stage-center stage-prompt ${q.text.length > 95 ? 'stage-prompt-long' : ''}`}><h1>{q.text}</h1><Prompts q={q} /></div>}
      </section>
      <footer className="stage-footer">
        <div className="stage-survivors" aria-label="생존 인원 관리"><Users aria-hidden="true" size={23} /><div><span>생존 인원</span><div className="stage-count" aria-live="polite"><strong>{alive}</strong> / {initial}명</div></div>
          {phase !== 'finished' && <><button className={stageButton} aria-label="탈락 인원 1명 줄이기" title="탈락 1명 반영" disabled={alive === 0} onClick={() => setGame(old => ({ ...old, alive: Math.max(0, old.alive - 1) }))}><Minus size={22} /></button><button className={stageButton} disabled={alive === initial} onClick={() => setGame(old => ({ ...old, alive: old.initial }))}><RotateCcw size={17} /> 패자부활</button>{index === 0 && phase === 'ready' && <button className={stageButton} onClick={() => setCountOpen(true)}><Settings2 size={17} /> 처음 인원</button>}</>}
        </div>
        <div className="stage-actions">
          {phase === 'ready' && <button className={gold} onClick={begin}><PlayIcon size={19} fill="currentColor" /> 시작</button>}
          {phase === 'timing' && <p className="stage-instruction">화이트보드에 답을 적어 주세요.</p>}
          {phase === 'hold' && <button className={gold} onClick={() => setGame(old => ({ ...old, phase: 'answer' }))}><Eye size={20} /> 정답 공개</button>}
          {phase === 'answer' && <button className={gold} onClick={next}>{finalQuestion ? '골든벨 울리기' : '다음 문제'} {finalQuestion ? <Bell size={20} /> : <ArrowRight size={20} />}</button>}
          {phase === 'finished' && <Link className={gold} to="/">문제 관리로 돌아가기 <ArrowRight size={20} /></Link>}
        </div>
      </footer>
    </div>
    {countOpen && <CountEditor initial={initial} onClose={() => setCountOpen(false)} onSave={count => { setGame(old => ({ ...old, initial: count, alive: count })); setCountOpen(false); }} />}
  </main>;
}

export default function Play() {
  const [game] = useState(loadGame);
  return game ? <Stage start={game} /> : <main className="grid min-h-dvh place-items-center bg-[#16336f] p-5 text-white"><div className="max-w-lg rounded-2xl border border-[#7293df] bg-[#1a3c83] p-8"><Bell aria-hidden="true" className="mb-4 text-[#ffdf62]" /><h1 className="text-3xl font-black">아직 시작한 골든벨이 없어요</h1><p className="mb-5 mt-2 break-keep text-[#e3ebff]">문제 관리에서 세트를 고르고 골든벨을 시작해 주세요.</p><Link className={gold} to="/">문제 관리로 돌아가기</Link></div></main>;
}
