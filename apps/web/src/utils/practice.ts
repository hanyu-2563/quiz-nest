import { matchesCategory } from './questionFilters'
import type {
  Attempt,
  BankStatistics,
  Difficulty,
  MistakeRecord,
  PracticeAnswer,
  PracticeSession,
  PracticeSettings,
  Question,
} from '../types/quiz'
import { getQuestionDifficulty } from './difficulty'
import type { QuizNestLocalData } from './storage'

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function shuffleQuestions(questions: Question[]) {
  const shuffled = [...questions]

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const targetIndex = Math.floor(Math.random() * (index + 1))
    const current = shuffled[index]
    shuffled[index] = shuffled[targetIndex]
    shuffled[targetIndex] = current
  }

  return shuffled
}

function practiceQuestionFilter(
  settings: PracticeSettings,
  attempts: Attempt[],
  mistakes: MistakeRecord[],
  favorites: ReadonlySet<string> = new Set(),
) {
  const practiced = settings.source === 'unpracticed'
    ? new Set(attempts.map((attempt) => attempt.questionId))
    : undefined
  const mistakesToReview = settings.source === 'mistakes'
    ? new Set(mistakes.filter((m) => !m.masteredAt).map((m) => m.questionId))
    : undefined

  return (question: Question) => {
    if (!matchesCategory(question, settings.chapter, settings.difficulty)) {
      return false
    }

    if (settings.tag && !question.tags.includes(settings.tag)) {
      return false
    }

    if (settings.source === 'favorites' && !favorites.has(question.id)) return false
    if (practiced?.has(question.id)) return false
    if (mistakesToReview && !mistakesToReview.has(question.id)) return false
    return true
  }
}

export function countPracticeQuestions(
  questions: Question[],
  settings: PracticeSettings,
  attempts: Attempt[],
  mistakes: MistakeRecord[],
  favorites: ReadonlySet<string> = new Set(),
) {
  const matches = practiceQuestionFilter(settings, attempts, mistakes, favorites)
  let count = 0
  for (const question of questions) {
    if (matches(question)) count++
  }
  return settings.order === 'random' && settings.randomLimit ? Math.min(count, settings.randomLimit) : count
}

export function getPracticeQuestions(
  questions: Question[],
  settings: PracticeSettings,
  attempts: Attempt[],
  mistakes: MistakeRecord[],
  favorites: ReadonlySet<string> = new Set(),
) {
  const matches = practiceQuestionFilter(settings, attempts, mistakes, favorites)
  if (settings.order === 'difficulty-ascending') {
    const groups: Record<Difficulty, Question[]> = { easy: [], medium: [], hard: [] }
    questions.forEach((question, index) => {
      if (matches(question)) {
        const difficulty = getQuestionDifficulty(question, index, questions.length)
        groups[difficulty].push(question)
      }
    })
    return groups.easy.concat(groups.medium, groups.hard)
  }
  const filtered = questions.filter(matches)
  if (settings.order !== 'random') return filtered
  return shuffleQuestions(filtered).slice(0, settings.randomLimit)
}

export function resolveSessionQuestions(questions: Question[], questionIds: string[]) {
  const byId = new Map(questions.map((question) => [question.id, question]))
  const ordered: Question[] = []
  for (const id of questionIds) {
    const question = byId.get(id)
    if (question) ordered.push(question)
  }
  return ordered
}

export function createPracticeSession(
  bankId: string,
  questions: Question[],
  settings: PracticeSettings,
  startQuestionId?: string,
): PracticeSession {
  const now = new Date().toISOString()

  return {
    id: createId('session'),
    bankId,
    settings: { ...settings },
    status: 'active',
    questionIds: questions.map((question) => question.id),
    answers: {},
    currentIndex: startQuestionId ? Math.max(0, questions.findIndex(q => q.id === startQuestionId)) : 0,
    startedAt: now,
    updatedAt: now,
  }
}

export function createAttempt(
  session: PracticeSession,
  questionId: string,
  selectedChoiceId: string,
  isCorrect: boolean,
): Attempt {
  return {
    id: createId('attempt'),
    sessionId: session.id,
    bankId: session.bankId,
    questionId,
    source: session.settings.source,
    order: session.settings.order,
    selectedChoiceIds: [selectedChoiceId],
    isCorrect,
    answeredAt: new Date().toISOString(),
  }
}

function findAnswerableChoice(
  data: QuizNestLocalData,
  sessionId: string,
  questionId: string,
  choiceId: string,
) {
  const session = data.sessions.find((item) => item.id === sessionId)
  if (
    !session ||
    session.status !== 'active' ||
    session.answers[questionId]?.submitted ||
    !session.questionIds.includes(questionId)
  ) {
    return
  }

  const question = data.questions.find(
    (item) => item.id === questionId && item.bankId === session.bankId,
  )
  if (!question || !question.choices.some((choice) => choice.id === choiceId)) {
    return
  }
  return { session, question }
}

export function selectPracticeChoice(
  data: QuizNestLocalData,
  sessionId: string,
  questionId: string,
  choiceId: string,
): QuizNestLocalData {
  const target = findAnswerableChoice(data, sessionId, questionId, choiceId)
  if (!target || target.session.answers[questionId]?.selectedChoiceId === choiceId) {
    return data
  }

  const { session } = target
  const updatedSession: PracticeSession = {
    ...session,
    answers: {
      ...session.answers,
      [questionId]: { selectedChoiceId: choiceId, submitted: false },
    },
    updatedAt: new Date().toISOString(),
  }
  return {
    ...data,
    sessions: data.sessions.map((item) => item === session ? updatedSession : item),
  }
}

export function submitPracticeAnswer(
  data: QuizNestLocalData,
  sessionId: string,
  questionId: string,
  choiceId: string,
): QuizNestLocalData {
  const target = findAnswerableChoice(data, sessionId, questionId, choiceId)
  if (!target) return data
  const { session, question } = target

  const attempt = createAttempt(
    session,
    questionId,
    choiceId,
    question.answerChoiceIds.includes(choiceId),
  )
  const updatedSession: PracticeSession = {
    ...session,
    updatedAt: attempt.answeredAt,
    answers: {
      ...session.answers,
      [questionId]: {
        selectedChoiceId: choiceId,
        submitted: true,
        isCorrect: attempt.isCorrect,
        answeredAt: attempt.answeredAt,
      },
    },
  }
  return {
    ...data,
    attempts: [...data.attempts, attempt],
    mistakes: updateMistakes(data.mistakes, attempt),
    sessions: data.sessions.map((item) =>
      item.id === sessionId ? updatedSession : item,
    ),
  }
}

export function undoPracticeAnswer(
  data: QuizNestLocalData,
  sessionId: string,
  questionId: string,
  previousMistake?: MistakeRecord,
): QuizNestLocalData {
  const session = data.sessions.find(s => s.id === sessionId && s.status === 'active')
  if (!session?.answers[questionId]?.submitted) return data
  const attempt = data.attempts.find(a => a.sessionId === sessionId && a.questionId === questionId)
  if (!attempt) return data

  const answers = { ...session.answers }
  delete answers[questionId]
  const mistakes = data.mistakes.filter(m => m.questionId !== questionId || m.bankId !== session.bankId)
  if (previousMistake) mistakes.push(previousMistake)
  return {
    ...data,
    attempts: data.attempts.filter(a => a !== attempt),
    mistakes,
    sessions: data.sessions.map(s => s === session
      ? { ...s, answers, updatedAt: new Date().toISOString() }
      : s),
  }
}

export interface PracticeSessionProgress {
  totalCount: number
  answeredCount: number
  correctCount: number
  isComplete: boolean
  completionRate: number
  correctRate: number | null
}

export function getPracticeSessionProgress(
  session: PracticeSession,
): PracticeSessionProgress {
  const submittedAnswers = session.questionIds
    .map((questionId) => session.answers[questionId])
    .filter(
      (answer): answer is PracticeAnswer => Boolean(answer?.submitted),
    )
  const totalCount = session.questionIds.length
  const answeredCount = submittedAnswers.length
  const correctCount = submittedAnswers.filter(
    (answer) => answer.isCorrect,
  ).length

  return {
    totalCount,
    answeredCount,
    correctCount,
    isComplete: totalCount > 0 && answeredCount === totalCount,
    completionRate:
      totalCount === 0 ? 0 : Math.round((answeredCount / totalCount) * 100),
    correctRate:
      answeredCount === 0
        ? null
        : Math.round((correctCount / answeredCount) * 100),
  }
}

export function getActivePracticeSession(
  sessions: PracticeSession[],
  bankId: string,
) {
  return sessions.find(
    (session) => session.bankId === bankId && session.status === 'active',
  )
}

export function startPracticeSession(
  sessions: PracticeSession[],
  nextSession: PracticeSession,
  abandonedAt = new Date().toISOString(),
) {
  const previousSessions = sessions
    .filter((session) => session.id !== nextSession.id)
    .map((session) =>
      session.bankId === nextSession.bankId && session.status === 'active'
        ? {
            ...session,
            status: 'abandoned' as const,
            updatedAt: abandonedAt,
            finishedAt: undefined,
            abandonedAt,
          }
        : session,
    )

  return [
    ...previousSessions,
    {
      ...nextSession,
      status: 'active' as const,
      finishedAt: undefined,
      abandonedAt: undefined,
    },
  ]
}

export function finishPracticeSession(
  sessions: PracticeSession[],
  sessionId: string,
  finishedAt = new Date().toISOString(),
) {
  return sessions.map((session) =>
    session.id === sessionId && session.status === 'active'
      ? {
          ...session,
          status: 'finished' as const,
          updatedAt: finishedAt,
          finishedAt,
          abandonedAt: undefined,
        }
      : session,
  )
}

export function abandonPracticeSession(
  sessions: PracticeSession[],
  sessionId: string,
  abandonedAt = new Date().toISOString(),
) {
  return sessions.map((session) =>
    session.id === sessionId && session.status === 'active'
      ? {
          ...session,
          status: 'abandoned' as const,
          updatedAt: abandonedAt,
          finishedAt: undefined,
          abandonedAt,
        }
      : session,
  )
}

export function updateMistakes(
  mistakes: MistakeRecord[],
  attempt: Attempt,
) {
  if (attempt.isCorrect) {
    return mistakes
  }

  const existing = mistakes.find(
    (mistake) =>
      mistake.bankId === attempt.bankId &&
      mistake.questionId === attempt.questionId,
  )

  if (!existing) {
    return [
      ...mistakes,
      {
        id: createId('mistake'),
        bankId: attempt.bankId,
        questionId: attempt.questionId,
        latestAttemptId: attempt.id,
        mistakeCount: 1,
        lastMistakenAt: attempt.answeredAt,
      },
    ]
  }

  return mistakes.map((mistake) =>
    mistake.id === existing.id
      ? {
          ...mistake,
          latestAttemptId: attempt.id,
          mistakeCount: mistake.mistakeCount + 1,
          lastMistakenAt: attempt.answeredAt,
          masteredAt: undefined,
        }
      : mistake,
  )
}

export function getBankStatistics(
  bankId: string,
  totalQuestions: number,
  attempts: Attempt[],
  mistakes: MistakeRecord[],
): BankStatistics {
  const bankAttempts = attempts.filter(
    (attempt) => attempt.bankId === bankId,
  )
  const bankMistakes = mistakes.filter(
    (mistake) => mistake.bankId === bankId,
  )
  const practicedQuestions = new Set(
    bankAttempts.map((attempt) => attempt.questionId),
  ).size
  const correctAttempts = bankAttempts.filter(
    (attempt) => attempt.isCorrect,
  ).length
  const latestPracticeAt = [...bankAttempts]
    .sort((left, right) =>
      right.answeredAt.localeCompare(left.answeredAt),
    )
    .at(0)?.answeredAt

  return {
    totalQuestions,
    practicedQuestions,
    mistakeCount: bankMistakes.filter((mistake) => !mistake.masteredAt)
      .length,
    masteredMistakeCount: bankMistakes.filter(
      (mistake) => mistake.masteredAt,
    ).length,
    attemptCount: bankAttempts.length,
    correctRate:
      bankAttempts.length === 0
        ? 0
        : Math.round((correctAttempts / bankAttempts.length) * 100),
    latestPracticeAt,
  }
}
