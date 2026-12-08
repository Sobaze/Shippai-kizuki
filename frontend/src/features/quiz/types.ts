export type QuizMode = 'meaning' | 'reading' | 'sentence'
export type QuizAttemptKind = 'full' | 'retry'
export type QuizLevel = 'N5' | 'N4' | 'N2'
export type ExerciseCategory = 'kanji' | 'comprehension'

export type VocabularyExample = {
  written: string
  reading: string
  meaning: string
}

export type QuizQuestion = {
  id: string
  mode: QuizMode
  prompt: string
  answer: string
  choices: string[]
  example: VocabularyExample
  estimatedLevel?: QuizLevel
  exerciseId?: string
  task?: 'reading' | 'spelling' | 'comprehension'
  context?: { before: string; after: string }
  passage?: { title: string; text: string }
  explanation?: string
  evidence?: string
}

export type QuizPool = {
  mode: QuizMode
  level: QuizLevel
  questions: QuizQuestion[]
  version: number
  checkedAt: string
  sources: Record<string, string>
  exerciseId?: string
  title?: string
  category?: ExerciseCategory
  original?: boolean
}

export type ExerciseSummary = {
  id: string
  title: string
  level: QuizLevel
  questionCount: number
  readingCount: number
  spellingCount: number
  comprehensionCount?: number
  category?: ExerciseCategory
  original?: boolean
}

export type QuizAnswer = {
  questionId: string
  selectedAnswer: string
}

export type QuizQuestionCoverage = {
  questionId: string
  attempts: number
  lastPracticedAt: string | null
}

export type QuizCoverage = {
  mode: QuizMode
  level: QuizLevel
  total: number
  attempted: number
  unseen: number
  questions: QuizQuestionCoverage[]
  exerciseId?: string
}

export type QuizCandidate = {
  question: QuizQuestion
  streak: number
  lastPracticedAt: string
}

export type QuizResultItem<Question = QuizQuestion> = {
  question: Question
  selectedAnswer: string | null
  correct: boolean
}

export type QuizResult<Question = QuizQuestion> = {
  correctCount: number
  total: number
  items: QuizResultItem<Question>[]
}

export type QuizState<Question = QuizQuestion> =
  | { status: 'ready' }
  | { status: 'playing'; questions: Question[]; answers: QuizAnswer[] }
  | { status: 'results'; result: QuizResult<Question> }

export type QuizRun = {
  id: string
  mode: QuizMode
  kind: QuizAttemptKind
  startedAt: string
  parentAttemptId?: string
}

export type QuizAttemptSubmission = QuizRun & {
  completedAt: string
  questions: QuizQuestion[]
  answers: QuizAnswer[]
}

export type QuizAttemptSummary = {
  id: string
  mode: QuizMode
  kind: QuizAttemptKind
  completedAt: string
  correctCount: number
  total: number
  exerciseId?: string
}

export type SavedQuizAttempt = QuizAttemptSummary & {
  startedAt: string
  parentAttemptId?: string
  result: QuizResult
}
