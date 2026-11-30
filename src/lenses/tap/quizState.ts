import type { QuizQuestion } from '../../core/pageModel'

export const DEFAULT_ATTEMPTS = 2

export interface QuizState {
  questions: QuizQuestion[]
  /** How many wrong tries a student gets before the answer is shown (a setting). */
  maxAttempts: number
  pos: number
  /** Options already tried (wrongly) for the current question. */
  wrong: number[]
  /** Set once the question is settled: answered correctly, or answer revealed after too many tries. */
  settled: 'correct' | 'revealed' | null
  /** Positions answered correctly on the first try. */
  firstTry: number[]
  /** Positions that needed more than one try. */
  missed: number[]
  /** Positions the student chose to skip. Skipping never counts against them. */
  skipped: number[]
  finished: boolean
}

export type QuizAction = { type: 'choose'; option: number } | { type: 'next' } | { type: 'skip' } | { type: 'restart'; questions: QuizQuestion[] } | { type: 'setAttempts'; maxAttempts: number }

export const initQuiz = (questions: QuizQuestion[], maxAttempts = DEFAULT_ATTEMPTS): QuizState => ({
  questions,
  maxAttempts,
  pos: 0,
  wrong: [],
  settled: null,
  firstTry: [],
  missed: [],
  skipped: [],
  finished: questions.length === 0,
})

export function quizReducer(s: QuizState, a: QuizAction): QuizState {
  switch (a.type) {
    case 'choose': {
      if (s.settled || s.wrong.includes(a.option) || s.finished) return s
      const q = s.questions[s.pos]
      if (a.option === q.correctIndex) {
        const first = s.wrong.length === 0
        return {
          ...s,
          settled: 'correct',
          firstTry: first ? [...s.firstTry, s.pos] : s.firstTry,
          missed: first ? s.missed : [...new Set([...s.missed, s.pos])],
        }
      }
      const wrong = [...s.wrong, a.option]
      if (wrong.length >= s.maxAttempts) {
        return { ...s, wrong, settled: 'revealed', missed: [...new Set([...s.missed, s.pos])] }
      }
      return { ...s, wrong }
    }
    case 'next': {
      if (!s.settled) return s
      const pos = s.pos + 1
      return { ...s, pos, wrong: [], settled: null, finished: pos >= s.questions.length }
    }
    case 'skip': {
      // Not answered, not wrong: just "later". Allowed until the question is settled.
      if (s.settled || s.finished) return s
      const pos = s.pos + 1
      return { ...s, pos, wrong: [], settled: null, skipped: [...new Set([...s.skipped, s.pos])], finished: pos >= s.questions.length }
    }
    case 'restart':
      return initQuiz(a.questions, s.maxAttempts)
    case 'setAttempts':
      return { ...s, maxAttempts: a.maxAttempts }
  }
}
