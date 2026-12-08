export type ExamQuestion = { id: string; prompt: string; choices: string[]; passageId?: string; passage?: { title: string; text: string }; underline?: string; answer?: string; explanation?: string; evidence?: string }
export type ExamSection = { id: string; title: string; area: 'vocabulary' | 'grammar' | 'reading'; instructions: string; budgetSeconds: number; questions: ExamQuestion[] }
export type ExamForm = { id: string; version: string; title: string; limitSeconds: number; sections: ExamSection[] }
export type ExamResponse = { questionId: string; selectedAnswer: string; spentMs: number }
export type ExamRun = {
  id: string; formId: string; version: string; timed: boolean; startedAt: number
  lastAt: number; active: number; responses: ExamResponse[]; flagged: boolean[]
  completedAt?: number; reason?: 'submitted' | 'timeout'
}
export type ExamSubmission = Pick<ExamRun, 'id' | 'formId' | 'version' | 'timed' | 'startedAt' | 'responses'> & { completedAt: number; reason: 'submitted' | 'timeout' }
export type ExamResult = { submission: ExamSubmission; form: ExamForm; correctCount: number }
export type ExamSummary = { id: string; completedAt: number; timed: boolean; correctCount: number; elapsedMs: number; formId: string; title: string }
export type ExamPaperSummary = { id: string; title: string; questionCount: number; limitSeconds: number }
export const DRAFT_KEY = 'shippai-n2-mock-draft-v1'

export function entries(form: ExamForm) { return form.sections.flatMap(section => section.questions.map(question => ({ section, question }))) }

export function startExam(form: ExamForm, timed: boolean, now: number, id: string): ExamRun {
  return { id, formId: form.id, version: form.version, timed, startedAt: now, lastAt: now, active: 0, responses: entries(form).map(({ question }) => ({ questionId: question.id, selectedAnswer: '', spentMs: 0 })), flagged: entries(form).map(() => false) }
}

// Settle elapsed wall time before every action. Revisits accumulate; hidden-tab
// and reload time belongs to the question left open. Timeout is capped exactly.
export function advance(run: ExamRun, form: ExamForm, now: number): ExamRun {
  if (run.completedAt !== undefined) return run
  const deadline = run.timed ? run.startedAt + form.limitSeconds * 1000 : Infinity
  const at = Math.max(run.lastAt, Math.min(Math.floor(now), deadline))
  const responses = run.responses.map((r, i) => i === run.active ? { ...r, spentMs: r.spentMs + at - run.lastAt } : r)
  return { ...run, lastAt: at, responses, ...(at >= deadline ? { completedAt: deadline, reason: 'timeout' as const } : {}) }
}

export function updateExam(run: ExamRun, form: ExamForm, now: number, action: { type: 'navigate'; index: number } | { type: 'answer'; answer: string } | { type: 'flag' } | { type: 'finish' }): ExamRun {
  const next = advance(run, form, now)
  if (next.completedAt !== undefined) return next
  if (action.type === 'navigate') return Number.isInteger(action.index) && action.index >= 0 && action.index < next.responses.length ? { ...next, active: action.index } : next
  if (action.type === 'answer') {
    if (action.answer !== '' && !entries(form)[next.active].question.choices.includes(action.answer)) return next
    return { ...next, responses: next.responses.map((r, i) => i === next.active ? { ...r, selectedAnswer: action.answer } : r) }
  }
  if (action.type === 'flag') return { ...next, flagged: next.flagged.map((flag, i) => i === next.active ? !flag : flag) }
  return { ...next, completedAt: next.lastAt, reason: 'submitted' }
}

export function submission(run: ExamRun): ExamSubmission {
  if (run.completedAt === undefined || !run.reason) throw new Error('Exam is unfinished')
  return { id: run.id, formId: run.formId, version: run.version, timed: run.timed, startedAt: run.startedAt, completedAt: run.completedAt, reason: run.reason, responses: run.responses }
}

export function restoreExam(form: ExamForm, raw: string, now: number): ExamRun {
  const run = JSON.parse(raw) as ExamRun
  const questions = entries(form)
  if (!run || run.formId !== form.id || run.version !== form.version || typeof run.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(run.id) || typeof run.timed !== 'boolean' || !Number.isSafeInteger(run.startedAt) || run.startedAt <= 0 || !Number.isSafeInteger(run.lastAt) || run.lastAt < run.startedAt || !Number.isInteger(run.active) || run.active < 0 || run.active >= questions.length || !Array.isArray(run.responses) || run.responses.length !== questions.length || !Array.isArray(run.flagged) || run.flagged.length !== questions.length || !run.flagged.every(f => typeof f === 'boolean')) throw new Error('The saved mock exam draft is incompatible or damaged.')
  run.responses.forEach((r, i) => {
    if (!r || r.questionId !== questions[i].question.id || !Number.isSafeInteger(r.spentMs) || r.spentMs < 0 || (r.selectedAnswer !== '' && !questions[i].question.choices.includes(r.selectedAnswer))) throw new Error('Invalid draft responses.')
  })
  if (run.responses.reduce((sum, r) => sum + r.spentMs, 0) !== run.lastAt - run.startedAt || (run.timed && run.lastAt > run.startedAt + form.limitSeconds * 1000)) throw new Error('Invalid draft timing.')
  if (run.completedAt !== undefined) {
    if (run.completedAt !== run.lastAt || !['submitted', 'timeout'].includes(run.reason ?? '') || (run.reason === 'timeout' && (!run.timed || run.completedAt !== run.startedAt + form.limitSeconds * 1000))) throw new Error('Invalid completed draft.')
    return run
  }
  return advance(run, form, now)
}

export function formatTime(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
