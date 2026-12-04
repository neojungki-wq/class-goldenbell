import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { BookOpen, Check, Copy, X } from 'lucide-react';
import { gold, secondary } from '../lib/golden-ui';

export const helpKey = 'class-goldenbell.help.v1';

export function shouldShowHelp() {
  try { return !localStorage.getItem(helpKey); } catch { return false; }
}

const examples = [
  { label: 'OX', text: 'OX | 삼각형의 꼭짓점은 3개입니다. | O | 삼각형에는 꼭짓점이 3개 있어요.' },
  { label: '객관식', text: '객관식 | 다음 중 짝수는? | 7 / 13 / 18 / 25 | 3 | 18은 2로 나누어떨어져요.' },
  { label: '단답', text: '단답 | 5의 4배는 얼마인가요? | 20 | 5 × 4 = 20이에요.' },
];

const prompt = [
  '초등학교 4학년 [과목/단원] 골든벨 문제 20개를 만들어 줘. OX 6개, 객관식 8개, 단답 6개. 한 줄에 한 문제씩 아래 형식으로만 출력해 줘.',
  'OX | 문제 | 정답(O 또는 X) | 해설',
  '객관식 | 문제 | 보기1 / 보기2 / 보기3 / 보기4 | 정답 번호 | 해설',
  '단답 | 문제 | 정답 | 해설',
].join('\n');

async function writeClipboard(text: string, root: HTMLDialogElement, trigger: HTMLButtonElement) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    if (!root.open || !root.isConnected) return false;
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.setAttribute('aria-label', '복사할 텍스트');
    area.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;';
    root.append(area);
    area.select();
    try { return document.execCommand('copy'); } catch { return false; }
    finally { area.remove(); trigger.focus({ preventScroll: true }); }
  }
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [status, setStatus] = useState({ message: '', copied: '' });
  const [hide, setHide] = useState(() => {
    try { return localStorage.getItem(helpKey) === 'hidden'; } catch { return false; }
  });
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    heading.current?.focus({ preventScroll: true });
    return () => { if (node.open) node.close(); };
  }, []);

  function close() { dialog.current?.close(); onClose(); }
  async function copy(event: MouseEvent<HTMLButtonElement>, key: string, text: string) {
    const root = dialog.current;
    if (!root) return;
    const ok = await writeClipboard(text, root, event.currentTarget);
    setStatus(ok
      ? { message: `${key}: 복사했어요.`, copied: key }
      : { message: '자동으로 복사하지 못했어요. 안내 창의 문장을 직접 선택해 복사해 주세요.', copied: '' });
  }

  const copyIcon = (key: string) => status.copied === key ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />;
  const sectionTitle = 'text-xl font-extrabold tracking-tight sm:text-2xl';
  return <dialog ref={dialog} aria-labelledby="help-title" onCancel={e => { e.preventDefault(); close(); }} className="fixed inset-0 m-auto max-h-none w-[calc(100%-1.25rem)] max-w-4xl overflow-hidden rounded-2xl border border-[#dce5f1] bg-white text-[#142448] shadow-xl backdrop:bg-[#0c214c]/65">
    <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col sm:max-h-[calc(100dvh-3rem)]">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#dce5f1] bg-[#edf2ff] px-4 py-3 sm:px-7 sm:py-4">
        <div className="flex items-center gap-3"><span className="hidden size-10 place-items-center rounded-lg bg-[#ffdf62] sm:grid"><BookOpen size={22} aria-hidden="true" /></span><h2 ref={heading} tabIndex={-1} id="help-title" style={{ outline: 'none' }} className="text-balance text-2xl font-black tracking-tight sm:text-3xl">학급 골든벨 사용법</h2></div>
        <button type="button" className={secondary} aria-label="사용법 닫기" onClick={close}><X size={19} aria-hidden="true" /></button>
      </header>
      <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 text-base [overflow-wrap:anywhere] sm:space-y-6 sm:px-7 sm:py-5 sm:text-lg">
        <section><h3 className={sectionTitle}>1. 준비</h3><p className="mt-1">문제 관리에서 <strong>새 세트</strong>를 만든 뒤 <strong>문제 추가</strong>로 직접 입력하거나 <strong>한꺼번에 붙여넣기</strong>를 사용하세요.</p></section>
        <section><h3 className={sectionTitle}>2. 붙여넣기 형식</h3><p className="mt-1">한 줄에 한 문제씩 붙여넣으세요.</p>
          <ul className="mt-2 divide-y divide-[#dce5f1] rounded-lg border border-[#dce5f1] bg-[#f3f6fb]">{examples.map(({ label, text }) => <li key={label} className="flex items-center justify-between gap-2 px-2.5 py-1.5 sm:gap-4 sm:px-3"><p className="min-w-0 text-base font-semibold">{text}</p><button type="button" className={`${secondary} shrink-0`} aria-label={`${label} 예시 복사`} onClick={e => void copy(e, `${label} 예시`, text)}>{copyIcon(`${label} 예시`)} 복사</button></li>)}</ul>
        </section>
        <section><div className="flex flex-wrap items-center justify-between gap-2"><h3 className={sectionTitle}>3. AI로 문제 만들기</h3><button type="button" className={secondary} aria-label="전북AI 요청 문장 복사" onClick={e => void copy(e, '전북AI 요청 문장', prompt)}>{copyIcon('전북AI 요청 문장')} 복사</button></div>
          <p className="mt-1">아래 요청 문장을 <strong>전북AI 채팅</strong>에 붙여넣고 <strong>[과목/단원]</strong>을 바꿔 주세요.</p><div className="mt-2 whitespace-pre-wrap rounded-lg border border-[#dce5f1] bg-[#edf2ff] p-3 text-base">{prompt}</div>
        </section>
        <section><h3 className={sectionTitle}>4. 진행 순서</h3><p className="mt-1 font-bold text-[#204bb7]">시작 → 답 들어! → 정답 공개 → 탈락 인원 줄이기 → 다음 문제</p><p className="mt-1"><strong>−</strong> 버튼을 누를 때마다 생존 인원이 1명 줄어요. <strong>패자부활</strong>을 누르면 생존 인원이 처음에 설정한 인원으로 돌아가요.</p></section>
        <section><h3 className={sectionTitle}>5. 주의</h3><ul className="mt-1 list-disc space-y-1 pl-5"><li>문제는 <strong>이 컴퓨터의 현재 브라우저에만</strong> 저장돼요. 다른 기기에서 쓰려면 세트를 <strong>내보내기</strong> 한 뒤 그 기기에서 <strong>불러오기</strong> 하세요.</li><li><strong>AI가 만든 정답은 수업 전에 꼭 확인하세요.</strong></li></ul></section>
      </div>
      <footer className="shrink-0 border-t border-[#dce5f1] px-4 py-2.5 sm:px-7">
        <p role="status" className={status.message ? 'text-sm font-bold text-[#204bb7]' : 'sr-only'}>{status.message}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 font-bold"><input type="checkbox" name="hide-help" className="size-5 accent-[#2455c4]" checked={hide} onChange={e => {
            const checked = e.currentTarget.checked;
            setHide(checked);
            try { localStorage.setItem(helpKey, checked ? 'hidden' : 'seen'); } catch { setStatus({ message: '이 브라우저에서는 선택을 저장하지 못했어요.', copied: '' }); }
          }} /> 다시 보지 않기</label>
          <button type="button" className={gold} onClick={close}>닫기</button>
        </div>
      </footer>
    </div>
  </dialog>;
}
