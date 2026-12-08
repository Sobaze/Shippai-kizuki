import type { ExamResult, ExamSubmission, ExamForm, ExamSummary, ExamPaperSummary } from './exam'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/mock-exams${path ? `/${path}` : ''}`, options)
  if (!response.ok) throw new Error((await response.text()).trim() || 'Could not access the mock exam. Restart the Go backend and try again.')
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('The mock exam API is unavailable. Restart the Go backend and retry.')
  return response.json() as Promise<T>
}
export const getExamPapers = (signal?: AbortSignal) => request<ExamPaperSummary[]>('', { signal })
export const getExam = (id: string, signal?: AbortSignal) => request<ExamForm>(encodeURIComponent(id), { signal })
export const getExamHistory = (signal?: AbortSignal) => request<ExamSummary[]>('attempts', { signal })
export const getExamResult = (id: string, signal?: AbortSignal) => request<ExamResult>(`attempts/${encodeURIComponent(id)}`, { signal })
export const saveExam = (input: ExamSubmission, signal?: AbortSignal) => request<ExamResult>('attempts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal })
