import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { blankQuestion, cleanQuestion, kinds, parsePaste, type Kind, type Question } from '../lib/goldenbell';
import { button, field, primary, secondary } from '../lib/golden-ui';

type Close = () => void;

export function EditorDialog({ title, onClose, children }: { title: string; onClose: Close; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} aria-labelledby="editor-title" onCancel={e => { e.preventDefault(); onClose(); }} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-[#dce5f1] bg-white p-5 text-[#142448] shadow-xl backdrop:bg-[#0c214c]/65 sm:p-7">
    <div className="mb-4 flex items-center justify-between gap-3"><h2 id="editor-title" className="text-2xl font-extrabold">{title}</h2><button type="button" className={secondary} aria-label="창 닫기" onClick={onClose}><X size={18} /></button></div>
    {children}
  </dialog>;
}

function Actions({ onClose, label = '저장' }: { onClose: Close; label?: string }) {
  return <div className="mt-2 flex justify-end gap-2"><button type="button" className={secondary} onClick={onClose}>취소</button><button className={primary} type="submit">{label}</button></div>;
}

export function NameEditor({ name, onSave, onClose }: { name?: string; onSave: (name: string) => void; onClose: Close }) {
  const [error, setError] = useState('');
  return <EditorDialog title={name === undefined ? '새 문제 세트' : '세트 이름 바꾸기'} onClose={onClose}>
    <form className="grid gap-3" autoComplete="off" onSubmit={e => {
      e.preventDefault();
      const next = String(new FormData(e.currentTarget).get('name')).trim();
      if (!next) return setError('세트 이름을 입력해 주세요.');
      onSave(next);
    }}>
      <label className="grid gap-1 font-bold">세트 이름 *<input name="name" className={field} required maxLength={60} defaultValue={name} placeholder="예: 2학기 사회" /></label>
      {error && <p role="alert" className="text-[#a82020]">{error}</p>}
      <Actions onClose={onClose} />
    </form>
  </EditorDialog>;
}

export function QuestionEditor({ question, onSave, onClose }: { question?: Question; onSave: (q: Question) => void; onClose: Close }) {
  const [q, setQ] = useState(() => question ?? blankQuestion());
  const [error, setError] = useState('');
  const update = <K extends keyof Question>(key: K, value: Question[K]) => setQ(prev => ({ ...prev, [key]: value }));
  function submit(e: FormEvent) {
    e.preventDefault();
    try { onSave(cleanQuestion(q)); }
    catch (err) { setError((err as Error).message); }
  }
  return <EditorDialog title={question ? '문제 수정' : '문제 추가'} onClose={onClose}>
    <form className="grid gap-4" autoComplete="off" onSubmit={submit}>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1 font-bold">문제 유형<select className={field} value={q.kind} onChange={e => {
          const kind = e.target.value as Kind;
          setQ({ ...q, kind, answer: kind === 'ox' ? 'O' : kind === 'choice' ? '1' : '', options: q.options.length === 4 ? q.options : ['', '', '', ''] });
        }}>{Object.entries(kinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="grid gap-1 font-bold">제한 시간(초) *<input className={field} type="number" required min="1" max="600" value={Number.isNaN(q.seconds) ? '' : q.seconds} onChange={e => update('seconds', e.target.valueAsNumber)} /></label>
      </div>
      <label className="grid gap-1 font-bold">문제 *<textarea className={field} rows={2} required maxLength={500} value={q.text} onChange={e => update('text', e.target.value)} /></label>
      {q.kind === 'choice' && <fieldset className="grid gap-2 sm:grid-cols-2"><legend className="mb-1 font-bold">보기 *</legend>{q.options.map((option, index) => <label key={index} className="grid gap-1 text-sm">보기 {index + 1}<input className={field} required maxLength={150} value={option} onChange={e => update('options', q.options.map((old, i) => i === index ? e.target.value : old))} /></label>)}</fieldset>}
      <label className="grid gap-1 font-bold">{q.kind === 'choice' ? '정답 번호' : '정답'} *{q.kind === 'short' ? <input className={field} required maxLength={150} value={q.answer} onChange={e => update('answer', e.target.value)} /> : <select className={field} value={q.answer} onChange={e => update('answer', e.target.value)}>{(q.kind === 'ox' ? ['O', 'X'] : ['1', '2', '3', '4']).map(answer => <option key={answer}>{answer}</option>)}</select>}</label>
      <label className="grid gap-1 font-bold">해설 (선택)<textarea className={field} rows={2} maxLength={500} value={q.explanation} onChange={e => update('explanation', e.target.value)} /></label>
      {error && <p role="alert" className="text-[#a82020]">{error}</p>}
      <Actions onClose={onClose} label="문제 저장" />
    </form>
  </EditorDialog>;
}

export function PasteEditor({ onSave, onClose }: { onSave: (qs: Question[]) => void; onClose: Close }) {
  const [errors, setErrors] = useState<string[]>([]);
  return <EditorDialog title="한꺼번에 붙여넣기" onClose={onClose}>
    <form className="grid gap-3" autoComplete="off" onSubmit={e => {
      e.preventDefault();
      const parsed = parsePaste(String(new FormData(e.currentTarget).get('rows')));
      if (parsed.errors.length) setErrors(parsed.errors);
      else onSave(parsed.questions);
    }}>
      <p className="break-keep text-sm text-[#506381]">한 줄에 한 문제씩 적어 주세요. 해설은 생략할 수 있고, 제한 시간은 20초로 등록돼요.</p>
      <div className="rounded-lg bg-[#edf2ff] p-3 text-sm text-[#20375d] [overflow-wrap:anywhere]">
        <p>OX | 문제 | O 또는 X | 해설</p><p>객관식 | 문제 | 보기1 / 보기2 / 보기3 / 보기4 | 정답 번호 | 해설</p><p>단답 | 문제 | 정답 | 해설</p>
      </div>
      <label className="grid gap-1 font-bold">붙여넣을 문제<textarea className={field} name="rows" rows={7} placeholder="OX | 삼각형의 꼭짓점은 3개입니다. | O" /></label>
      {errors.length > 0 && <div role="alert" className="text-sm text-[#a82020]"><p className="font-bold">아직 등록하지 않았어요. 아래 줄을 수정해 주세요.</p><ul className="max-h-36 list-disc overflow-auto pl-5">{errors.map(error => <li key={error}>{error}</li>)}</ul></div>}
      <Actions onClose={onClose} label="문제 등록" />
    </form>
  </EditorDialog>;
}

export function DeleteEditor({ label, onDelete, onClose }: { label: string; onDelete: Close; onClose: Close }) {
  return <EditorDialog title="삭제할까요?" onClose={onClose}>
    <p className="mb-5 break-keep [overflow-wrap:anywhere]">‘{label}’을(를) 삭제하면 이 화면에서 되돌릴 수 없어요.</p>
    <div className="flex justify-end gap-2"><button className={secondary} onClick={onClose}>취소</button><button className={`${button} bg-[#a82020] text-white hover:bg-[#821414]`} onClick={onDelete}>삭제</button></div>
  </EditorDialog>;
}
