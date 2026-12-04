import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ArrowDown, ArrowUp, Bell, BookOpen, ChevronRight, ClipboardList, ClipboardPaste, Clock3, Download, Layers3, Pencil, Play, Plus, Trash2, Upload } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { decodeSet, exportSet, gameKey, kinds, libraryKey, loadGame, loadLibrary, makeId, type Game, type Library, type Question, type QuizSet } from '../lib/goldenbell';
import { button, gold, primary, secondary, tag } from '../lib/golden-ui';
import { DeleteEditor, NameEditor, PasteEditor, QuestionEditor } from './QuizEditors';
import { HelpDialog, helpKey, shouldShowHelp } from './HelpDialog';

type Editor = { mode: 'new-set' | 'rename' | 'paste' | 'delete-set' } | { mode: 'question'; q?: Question } | { mode: 'delete-question'; q: Question };
const moves = [{ Icon: ArrowUp, direction: '위로', step: -1 }, { Icon: ArrowDown, direction: '아래로', step: 1 }];
const rowAction = `${button} min-w-11 px-1`;

export default function Home() {
  const [library, setLibrary] = useState(loadLibrary);
  const [previous] = useState(loadGame);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState({ text: '', error: false });
  const [helpOpen, setHelpOpen] = useState(shouldShowHelp);
  const upload = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const set = library.sets.find(item => item.id === library.selected)!;
  const close = () => setEditor(null);
  useEffect(() => {
    try { if (!localStorage.getItem(helpKey)) localStorage.setItem(helpKey, 'seen'); }
    catch { /* The guide is still available when browser storage is unavailable. */ }
  }, []);
  function save(next: Library, text = '') {
    try { localStorage.setItem(libraryKey, JSON.stringify(next)); }
    catch { setNotice({ text: '브라우저에 저장하지 못했어요. 저장 공간이나 브라우저 설정을 확인해 주세요.', error: true }); close(); return; }
    setLibrary(next);
    setNotice({ text, error: false });
    close();
  }
  function update(next: QuizSet, message: string) { save({ ...library, sets: library.sets.map(item => item.id === next.id ? next : item) }, message); }
  function addSet(next: QuizSet, message: string) { save({ sets: [...library.sets, next], selected: next.id }, message); }
  function move(index: number, step: number) {
    const questions = [...set.questions], target = index + step;
    if (target < 0 || target >= questions.length) return;
    [questions[index], questions[target]] = [questions[target], questions[index]];
    update({ ...set, questions }, `문제를 ${target + 1}번으로 옮겼어요.`);
  }
  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('2MB 이하의 문제 세트 파일을 선택해 주세요.');
      const imported = decodeSet(await file.text());
      addSet(imported, `‘${imported.name}’ 문제 ${imported.questions.length}개를 불러왔어요.`);
    } catch (err) {
      setNotice({ text: err instanceof SyntaxError ? '파일 내용을 읽을 수 없어요. 내보낸 JSON 파일을 선택해 주세요.' : (err as Error).message, error: true });
    }
  }
  function startGame() {
    if (!set.questions.length) return;
    if (previous && previous.phase !== 'finished' && !window.confirm('새로 시작하면 이전 진행이 끝나요. 새로 시작할까요?')) return;
    const game: Game = { set, index: 0, phase: 'ready', deadline: 0, initial: 25, alive: 25 };
    try { localStorage.setItem(gameKey, JSON.stringify(game)); }
    catch { setNotice({ text: '진행을 저장할 수 없어요. 브라우저 설정을 확인해 주세요.', error: true }); return; }
    navigate('/play');
  }
  return <main className="min-h-dvh bg-[#f3f6fb] text-[#142448]">
    <header className="border-b border-[#e1e8f2] bg-white"><div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 py-4 sm:px-9">
      <div className="flex items-center gap-3 font-extrabold"><span className="grid size-10 place-items-center rounded-xl bg-[#ffdf62]"><Bell size={22} /></span><span className="text-xl">학급 골든벨</span></div>
      <div className="flex items-center gap-2">
        <div className="hidden items-center gap-2 rounded-lg bg-[#edf2ff] px-3 py-2 text-sm font-bold text-[#204bb7] sm:flex"><ClipboardList size={17} /> 문제 관리</div>
        <button className={secondary} aria-haspopup="dialog" onClick={() => setHelpOpen(true)}><BookOpen size={17} aria-hidden="true" /> 사용법</button>
      </div>
    </div></header>
    <div className="mx-auto max-w-[1240px] px-5 py-8 sm:px-9 sm:py-10">
      <section className="relative isolate overflow-hidden rounded-[22px] bg-[#16336f] px-6 py-9 text-white sm:px-10 sm:py-11">
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-20 [background-image:radial-gradient(#9bb8ff_1px,transparent_1px)] [background-size:18px_18px]" />
        <div aria-hidden="true" className="absolute right-20 top-1/2 -z-10 hidden size-44 -translate-y-1/2 rotate-12 place-items-center rounded-[36px] border-2 border-[#91aaf1] bg-[#234688] text-[#ffdf62] shadow-[12px_12px_0_#102653] sm:grid"><Bell size={96} strokeWidth={1.5} /></div>
        <p className="mb-3 text-sm font-bold text-[#ffdf62]">우리 반 퀴즈쇼</p>
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">학급 골든벨</h1>
        <p className="mt-4 max-w-[38ch] break-keep text-[#e3ebff]">문제를 준비하고, 전자칠판에서 우리 반 골든벨을 시작해요.</p>
        <div className="mt-6 flex flex-wrap gap-3"><button onClick={startGame} disabled={!set.questions.length} className={`${gold} px-5`}><Play size={17} fill="currentColor" /> 골든벨 진행하기 <ChevronRight size={17} /></button>{previous && previous.phase !== 'finished' && <Link to="/play" className={`${button} border border-[#a5bdf3] bg-[#16336f] text-white hover:bg-[#234688]`}>이전 진행 이어하기</Link>}</div>
        {!set.questions.length && <p className="mt-2 text-sm text-[#e3ebff]">문제를 추가하면 진행할 수 있어요.</p>}
      </section>
      <div className="mt-7 grid gap-5 md:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="self-start rounded-xl border border-[#dce5f1] bg-white p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><Layers3 size={20} /> 문제 세트</h2>
          <ul className="mt-4 grid gap-1">{library.sets.map(item => <li key={item.id}><button onClick={() => save({ ...library, selected: item.id })} aria-pressed={item.id === set.id} className={`flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-bold hover:bg-[#edf2ff] ${item.id === set.id ? 'bg-[#edf2ff] text-[#204bb7]' : 'text-[#20375d]'}`}><span className="[overflow-wrap:anywhere]">{item.name}<span className="block text-xs font-medium">{item.id === 'sample' && '예시 · '}{item.questions.length}문제</span></span>{item.id === set.id && <ChevronRight size={17} className="shrink-0" />}</button></li>)}</ul>
          <button onClick={() => setEditor({ mode: 'new-set' })} className={`${secondary} mt-3 w-full`}><Plus size={17} /> 새 세트</button>
          <div className="mt-4 grid grid-cols-2 gap-1 border-t border-[#e1e8f2] pt-3 text-sm"><button onClick={() => upload.current?.click()} className={`${button} px-1 hover:bg-[#edf2ff]`}><Upload size={15} /> 불러오기</button><button onClick={() => exportSet(set)} className={`${button} px-1 hover:bg-[#edf2ff]`}><Download size={15} /> 내보내기</button><input ref={upload} type="file" accept=".json,application/json" aria-label="문제 세트 파일" hidden onChange={importFile} /></div>
          <p className="mt-2 break-keep text-xs leading-relaxed text-[#506381]">이 브라우저에 저장돼요. 다른 기기로 옮기려면 세트를 파일로 내보내세요.</p>
        </aside>
        <section className="rounded-xl border border-[#dce5f1] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-2xl font-extrabold [overflow-wrap:anywhere]">{set.name}</h2><p className="mt-1 text-sm text-[#506381]">문제 {set.questions.length}개 · 위에서부터 순서대로 나와요.</p></div><div className="flex gap-1"><button className={`${button} hover:bg-[#edf2ff]`} aria-label="세트 이름 바꾸기" title="세트 이름 바꾸기" onClick={() => setEditor({ mode: 'rename' })}><Pencil size={17} /></button><button className={`${button} hover:bg-[#fff1f1]`} aria-label="세트 삭제" title="세트 삭제" onClick={() => setEditor({ mode: 'delete-set' })}><Trash2 size={17} /></button></div></div>
          <div className="mt-4 flex flex-wrap gap-2"><button className={primary} onClick={() => setEditor({ mode: 'question' })}><Plus size={18} /> 문제 추가</button><button className={secondary} onClick={() => setEditor({ mode: 'paste' })}><ClipboardPaste size={17} /> 한꺼번에 붙여넣기</button></div>
          {notice.text && <p role={notice.error ? 'alert' : 'status'} className={`mt-3 break-keep rounded-lg px-3 py-2 text-sm ${notice.error ? 'bg-[#fff1f1] text-[#a82020]' : 'bg-[#e7f7f0] text-[#19634a]'}`}>{notice.text}</p>}
          {set.questions.length ? <ol className="mt-5 divide-y divide-[#e1e8f2] border-y border-[#e1e8f2]">{set.questions.map((q, i) => <li key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 [contain-intrinsic-size:auto_70px] [content-visibility:auto] lg:flex-nowrap">
            <span className="w-6 shrink-0 text-sm font-bold tabular-nums text-[#506381]">{String(i + 1).padStart(2, '0')}</span><div className="min-w-0 flex-[1_1_75%] lg:flex-auto"><span className={`mr-2 inline-block rounded-md px-2 py-0.5 text-xs font-bold ${tag[q.kind]}`}>{kinds[q.kind]}</span><strong className="break-keep [overflow-wrap:anywhere]">{q.text}</strong></div>
            <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-0.5"><span className="mr-1 flex items-center gap-1 text-sm text-[#506381]"><Clock3 size={15} />{q.seconds}초</span>{moves.map(({ Icon, direction, step }) => <button key={direction} aria-label={`${i + 1}번 문제 ${direction} 이동`} title={`${direction} 이동`} disabled={step === -1 ? i === 0 : i === set.questions.length - 1} className={`${rowAction} hover:bg-[#edf2ff]`} onClick={() => move(i, step)}><Icon size={17} /></button>)}<button className={`${rowAction} hover:bg-[#edf2ff]`} aria-label={`${i + 1}번 문제 수정`} title="문제 수정" onClick={() => setEditor({ mode: 'question', q })}><Pencil size={17} /></button><button className={`${rowAction} hover:bg-[#fff1f1]`} aria-label={`${i + 1}번 문제 삭제`} title="문제 삭제" onClick={() => setEditor({ mode: 'delete-question', q })}><Trash2 size={17} /></button></div>
          </li>)}</ol> : <p className="mt-5 rounded-lg border border-dashed border-[#b9c7de] py-8 text-center text-[#506381]">아직 문제가 없어요. 첫 문제를 추가해 보세요.</p>}
        </section>
      </div>
    </div>
    {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}
    {editor?.mode === 'new-set' && <NameEditor onClose={close} onSave={name => addSet({ id: makeId(), name, questions: [] }, '새 문제 세트를 만들었어요.')} />}
    {editor?.mode === 'rename' && <NameEditor name={set.name} onClose={close} onSave={name => update({ ...set, name }, '세트 이름을 바꿨어요.')} />}
    {editor?.mode === 'question' && <QuestionEditor question={editor.q} onClose={close} onSave={q => update({ ...set, questions: editor.q ? set.questions.map(item => item.id === q.id ? q : item) : [...set.questions, q] }, '문제를 저장했어요.')} />}
    {editor?.mode === 'paste' && <PasteEditor onClose={close} onSave={questions => update({ ...set, questions: [...set.questions, ...questions] }, `문제 ${questions.length}개를 등록했어요.`)} />}
    {editor?.mode === 'delete-question' && <DeleteEditor label={editor.q.text} onClose={close} onDelete={() => update({ ...set, questions: set.questions.filter(q => q.id !== editor.q.id) }, '문제를 삭제했어요.')} />}
    {editor?.mode === 'delete-set' && <DeleteEditor label={`${set.name} (${set.questions.length}문제)`} onClose={close} onDelete={() => {
      const remaining = library.sets.filter(item => item.id !== set.id);
      if (!remaining.length) remaining.push({ id: makeId(), name: '새 문제 세트', questions: [] });
      save({ sets: remaining, selected: remaining[0].id }, '세트를 삭제했어요.');
    }} />}
  </main>;
}
