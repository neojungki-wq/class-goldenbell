export type Kind = 'ox' | 'choice' | 'short';
export type Question = { id: string; kind: Kind; text: string; options: string[]; answer: string; explanation: string; seconds: number };
export type QuizSet = { id: string; name: string; questions: Question[] };
export type Library = { sets: QuizSet[]; selected: string };
export type Game = { set: QuizSet; index: number; phase: 'ready' | 'timing' | 'hold' | 'answer' | 'finished'; deadline: number; initial: number; alive: number };

export const kinds: Record<Kind, string> = { ox: 'OX', choice: '4지선다', short: '단답형' };
export const libraryKey = 'class-goldenbell.library.v1';
export const gameKey = 'class-goldenbell.game.v1';
export const makeId = () => crypto.randomUUID();
export const blankQuestion = (): Question => ({ id: makeId(), kind: 'ox', text: '', options: ['', '', '', ''], answer: 'O', explanation: '', seconds: 20 });

const sample: QuizSet = {
  id: 'sample', name: '골든벨 연습 세트', questions: [
    { id: 'sample-1', kind: 'ox', text: '삼각형의 꼭짓점은 3개입니다.', options: [], answer: 'O', explanation: '삼각형은 세 개의 변과 세 개의 꼭짓점을 가진 도형이에요.', seconds: 20 },
    { id: 'sample-2', kind: 'choice', text: '다음 중 짝수를 골라 보세요.', options: ['7', '13', '18', '25'], answer: '3', explanation: '18은 2로 나누어떨어지는 짝수예요.', seconds: 20 },
    { id: 'sample-3', kind: 'short', text: '가로 5칸, 세로 4칸인 직사각형은 모두 몇 칸일까요?', options: [], answer: '20칸', explanation: '한 줄에 5칸씩 4줄이므로 5 × 4 = 20칸이에요.', seconds: 20 },
  ],
};

export function loadLibrary(): Library {
  try {
    const raw = localStorage.getItem(libraryKey);
    if (raw) {
      const data = JSON.parse(raw) as Library;
      if (Array.isArray(data.sets) && data.sets.length && data.sets.some(set => set.id === data.selected)) return data;
    }
  } catch { /* The starter set stays available if storage cannot be read. */ }
  return { sets: [sample], selected: sample.id };
}

export function loadGame(): Game | null {
  try {
    const raw = localStorage.getItem(gameKey);
    if (!raw) return null;
    const game = JSON.parse(raw) as Game;
    return game.set?.questions?.[game.index] && ['ready', 'timing', 'hold', 'answer', 'finished'].includes(game.phase) ? game : null;
  } catch { return null; }
}

export function cleanQuestion(q: Question): Question {
  const text = q.text.trim(), explanation = q.explanation.trim();
  const answer = q.kind === 'ox' ? q.answer.trim().toUpperCase() : q.answer.trim();
  const options = q.kind === 'choice' ? q.options.map(x => x.trim()) : [];
  if (!text || text.length > 500) throw new Error('문제는 1~500자로 입력해 주세요.');
  if (explanation.length > 500) throw new Error('해설은 500자까지 입력할 수 있어요.');
  if (!Number.isInteger(q.seconds) || q.seconds < 1 || q.seconds > 600) throw new Error('제한 시간은 1~600초로 입력해 주세요.');
  if (q.kind === 'ox' && !/^[OX]$/.test(answer)) throw new Error('OX 정답은 O 또는 X로 입력해 주세요.');
  if (q.kind === 'choice' && (options.length !== 4 || options.some(x => !x || x.length > 150))) throw new Error('보기 4개를 각각 1~150자로 입력해 주세요.');
  if (q.kind === 'choice' && !/^[1-4]$/.test(answer)) throw new Error('정답 번호는 1~4 중 하나로 입력해 주세요.');
  if (q.kind === 'short' && (!answer || answer.length > 150)) throw new Error('정답은 1~150자로 입력해 주세요.');
  return { ...q, text, answer, options, explanation };
}

export function parsePaste(value: string) {
  const questions: Question[] = [], errors: string[] = [];
  value.split(/\r?\n/).forEach((row, i) => {
    if (!row.trim()) return;
    try {
      const [label, text, first, second = '', third = '', ...rest] = row.split('|').map(x => x.trim());
      const kind = label.toUpperCase() === 'OX' ? 'ox' : ['객관식', '4지선다'].includes(label) ? 'choice' : ['단답', '단답형'].includes(label) ? 'short' : null;
      if (!kind) throw new Error('문제 유형을 OX, 객관식, 단답 중 하나로 적어 주세요.');
      const columns = row.split('|').length;
      if (text === undefined || first === undefined || rest.length || columns < (kind === 'choice' ? 4 : 3) || columns > (kind === 'choice' ? 5 : 4)) throw new Error('구분 기호 | 의 개수와 입력 형식을 확인해 주세요.');
      questions.push(cleanQuestion({ id: makeId(), kind, text, options: kind === 'choice' ? first.split('/') : [], answer: kind === 'choice' ? second : first, explanation: kind === 'choice' ? third : second, seconds: 20 }));
    } catch (error) { errors.push(`${i + 1}번째 줄: ${(error as Error).message}`); }
  });
  if (!questions.length && !errors.length) errors.push('등록할 문제를 붙여넣어 주세요.');
  return { questions, errors };
}

export function decodeSet(raw: string): QuizSet {
  const file = JSON.parse(raw);
  if (file?.format !== 'class-goldenbell' || file.version !== 1) throw new Error('학급 골든벨에서 내보낸 문제 세트 파일을 선택해 주세요.');
  const set = file.set;
  if (typeof set?.name !== 'string' || !set.name.trim() || set.name.trim().length > 60 || !Array.isArray(set.questions)) throw new Error('문제 세트 이름이나 목록을 읽을 수 없어요.');
  const questions = set.questions.map((q: Question, i: number) => {
    if (!q || !['ox', 'choice', 'short'].includes(q.kind) || typeof q.text !== 'string' || typeof q.answer !== 'string' || typeof q.explanation !== 'string' || !Array.isArray(q.options) || q.options.some(x => typeof x !== 'string')) throw new Error(`${i + 1}번 문제의 형식이 올바르지 않아요.`);
    try { return cleanQuestion({ id: makeId(), kind: q.kind, text: q.text, answer: q.answer, explanation: q.explanation, options: q.options, seconds: q.seconds }); }
    catch (error) { throw new Error(`${i + 1}번 문제: ${(error as Error).message}`); }
  });
  return { id: makeId(), name: set.name.trim(), questions };
}

export function exportSet(set: QuizSet) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ format: 'class-goldenbell', version: 1, set }, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  const safeName = set.name.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  link.download = `goldenbell-${safeName || new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
