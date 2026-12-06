import { validateQuestionBank } from './questionBank'
import { chapterGroups } from './questionFilters'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  Attempt,
  MistakeRecord,
  PracticeSession,
  PracticeSettings,
  Question,
} from '../types/quiz'
import { createDefaultLocalData } from './localData'
import { latestActiveSession, recentPracticeBanks } from './recentPractice'
import {
  abandonPracticeSession,
  countPracticeQuestions,
  createAttempt,
  createPracticeSession,
  finishPracticeSession,
  getActivePracticeSession,
  getPracticeQuestions,
  getPracticeSessionProgress,
  resolveSessionQuestions,
  selectPracticeChoice,
  startPracticeSession,
  submitPracticeAnswer,
  undoPracticeAnswer,
} from './practice'

const baseSettings: PracticeSettings = {
  source: 'all',
  order: 'sequential',
  chapter: '',
  tag: '',
}

const questions: Question[] = [
  {
    id: 'question-1',
    bankId: 'bank-1',
    type: 'single-choice',
    content: 'Question 1',
    choices: [
      { id: 'q1-a', content: 'A' },
      { id: 'q1-b', content: 'B' },
    ],
    answerChoiceIds: ['q1-a'],
    explanation: 'Explanation 1',
    difficulty: 'medium',
    chapter: 'chapter-1',
    tags: ['tag-a'],
  },
  {
    id: 'question-2',
    bankId: 'bank-1',
    type: 'single-choice',
    content: 'Question 2',
    choices: [
      { id: 'q2-a', content: 'A' },
      { id: 'q2-b', content: 'B' },
    ],
    answerChoiceIds: ['q2-a'],
    explanation: 'Explanation 2',
    difficulty: 'easy',
    chapter: 'chapter-1',
    tags: ['tag-b'],
  },
  {
    id: 'question-3',
    bankId: 'bank-1',
    type: 'single-choice',
    content: 'Question 3',
    choices: [
      { id: 'q3-a', content: 'A' },
      { id: 'q3-b', content: 'B' },
    ],
    answerChoiceIds: ['q3-a'],
    explanation: 'Explanation 3',
    difficulty: 'hard',
    chapter: 'chapter-2',
    tags: ['tag-a'],
  },
  {
    id: 'question-4',
    bankId: 'bank-1',
    type: 'single-choice',
    content: 'Question 4',
    choices: [
      { id: 'q4-a', content: 'A' },
      { id: 'q4-b', content: 'B' },
    ],
    answerChoiceIds: ['q4-a'],
    explanation: 'Explanation 4',
    difficulty: 'medium',
    chapter: 'chapter-2',
    tags: ['tag-b'],
  },
]

function makeSettings(
  overrides: Partial<PracticeSettings> = {},
): PracticeSettings {
  return { ...baseSettings, ...overrides }
}

function makeAttempt(
  questionId: string,
  overrides: Partial<Attempt> = {},
): Attempt {
  return {
    id: `attempt-${questionId}`,
    sessionId: 'session-previous',
    bankId: 'bank-1',
    questionId,
    source: 'all',
    order: 'sequential',
    selectedChoiceIds: [`${questionId}-a`],
    isCorrect: true,
    answeredAt: '2026-07-10T01:00:00.000Z',
    ...overrides,
  }
}

function makeMistake(
  questionId: string,
  overrides: Partial<MistakeRecord> = {},
): MistakeRecord {
  return {
    id: `mistake-${questionId}`,
    bankId: 'bank-1',
    questionId,
    mistakeCount: 1,
    lastMistakenAt: '2026-07-10T01:00:00.000Z',
    ...overrides,
  }
}

function makeSession(
  overrides: Partial<PracticeSession> = {},
): PracticeSession {
  const { settings = baseSettings, ...sessionOverrides } = overrides

  return {
    id: 'session-1',
    bankId: 'bank-1',
    status: 'active',
    questionIds: ['question-1', 'question-2'],
    answers: {},
    currentIndex: 0,
    startedAt: '2026-07-10T01:00:00.000Z',
    updatedAt: '2026-07-10T01:00:00.000Z',
    ...sessionOverrides,
    settings: {
      ...baseSettings,
      ...settings,
    },
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('recent practice', () => {
  it('chooses the latest active round by time regardless of array order or timezone', () => {
    const newest = makeSession({ updatedAt: '2026-07-10T04:00:00Z' })
    const older = makeSession({ updatedAt: '2026-07-10T08:00:00+08:00' })
    const finished = makeSession({ status: 'finished', updatedAt: '2026-07-11T00:00:00Z' })
    expect(latestActiveSession([newest, finished, older])).toBe(newest)
    expect(latestActiveSession([finished])).toBeUndefined()
  })

  it('lists the five most recently used distinct banks including finished rounds', () => {
    const [sample] = createDefaultLocalData().banks
    const banks = Array.from({ length: 7 }, (_, i) => ({ ...sample, id: String(i) }))
    const sessions = banks.map((bank, i) => makeSession({
      bankId: bank.id, updatedAt: new Date(i * 1000).toISOString(),
    }))
    sessions.push(makeSession({ bankId: '0', status: 'finished' }))
    expect(recentPracticeBanks(banks, sessions).map(bank => bank.id)).toEqual(['0', '6', '5', '4', '3'])
  })
})

describe('getPracticeQuestions', () => {
  it('uses original bank positions for inferred difficulty after filtering', () => {
    const bank = [
      questions[0], questions[1],
      { ...questions[2], difficulty: undefined },
      { ...questions[3], difficulty: 'easy' as const },
    ]
    const settings = makeSettings({ chapter: 'chapter-2', order: 'difficulty-ascending' })
    expect(getPracticeQuestions(bank, settings, [], [])).toEqual([bank[3], bank[2]])
  })

  it('counts eligible questions without generating a random order', () => {
    const random = vi.spyOn(Math, 'random')
    try {
      const settings = makeSettings({ source: 'unpracticed', order: 'random', tag: 'tag-a' })
      expect(countPracticeQuestions(questions, settings, [], [])).toBe(2)
      expect(countPracticeQuestions(questions, settings, [makeAttempt('question-1')], [])).toBe(1)
      expect(random).not.toHaveBeenCalled()
    } finally {
      random.mockRestore()
    }
  })

  it('resolves a saved order using the supplied bank and skips missing IDs', () => {
    expect(resolveSessionQuestions(questions, ['question-3', 'missing', 'question-1']))
      .toEqual([questions[2], questions[0]])
  })

  it('keeps all questions in sequential order for source all', () => {
    const result = getPracticeQuestions(
      questions,
      makeSettings(),
      [],
      [],
    )

    expect(result.map((question) => question.id)).toEqual(
      questions.map((question) => question.id),
    )
  })

  it('randomizes a copy while preserving the question set and input array', () => {
    const originalIds = questions.map((question) => question.id)

    const result = getPracticeQuestions(
      questions,
      makeSettings({ order: 'random' }),
      [],
      [],
    )

    expect(result).not.toBe(questions)
    expect(result.map((question) => question.id).sort()).toEqual(
      [...originalIds].sort(),
    )
    expect(questions.map((question) => question.id)).toEqual(originalIds)
  })

  it('selects only questions without an attempt for source unpracticed', () => {
    const result = getPracticeQuestions(
      questions,
      makeSettings({ source: 'unpracticed' }),
      [makeAttempt('question-1'), makeAttempt('question-3')],
      [],
    )

    expect(result.map((question) => question.id)).toEqual([
      'question-2',
      'question-4',
    ])
  })

  it('selects only active mistakes for source mistakes', () => {
    const result = getPracticeQuestions(
      questions,
      makeSettings({ source: 'mistakes' }),
      [],
      [
        makeMistake('question-2'),
        makeMistake('question-3', {
          masteredAt: '2026-07-10T02:00:00.000Z',
        }),
      ],
    )

    expect(result.map((question) => question.id)).toEqual(['question-2'])
  })

  it('does not apply mistake filtering unless source is mistakes', () => {
    const mistakes = [makeMistake('question-2')]

    const allResult = getPracticeQuestions(
      questions,
      makeSettings({ source: 'all' }),
      [],
      mistakes,
    )
    const mistakeResult = getPracticeQuestions(
      questions,
      makeSettings({ source: 'mistakes' }),
      [],
      mistakes,
    )

    expect(allResult).toHaveLength(questions.length)
    expect(mistakeResult.map((question) => question.id)).toEqual([
      'question-2',
    ])
  })

  it('combines chapter and tag filters', () => {
    const result = getPracticeQuestions(
      questions,
      makeSettings({ chapter: 'chapter-1', tag: 'tag-a' }),
      [],
      [],
    )

    expect(result.map((question) => question.id)).toEqual(['question-1'])
  })

  it('orders questions by ascending difficulty without mutating input', () => {
    const originalIds = questions.map((question) => question.id)

    const result = getPracticeQuestions(
      questions,
      makeSettings({ order: 'difficulty-ascending' }),
      [],
      [],
    )

    expect(result.map((question) => question.id)).toEqual([
      'question-2',
      'question-1',
      'question-4',
      'question-3',
    ])
    expect(questions.map((question) => question.id)).toEqual(originalIds)
  })
})

describe('practice answer selection and submission', () => {
  const questionId = 'question-1'
  function makeData(session = makeSession()) {
    return { ...createDefaultLocalData(), questions, sessions: [session] }
  }

  it('undoes an accidental submission and counts only the replacement', () => {
    const data = makeData()
    const wrong = submitPracticeAnswer(data, 'session-1', questionId, 'q1-b')
    const undone = undoPracticeAnswer(wrong, 'session-1', questionId)
    expect(undone.attempts).toEqual([])
    expect(undone.mistakes).toEqual([])
    expect(undone.sessions[0].answers[questionId]).toBeUndefined()
    expect(undoPracticeAnswer(undone, 'session-1', questionId)).toBe(undone)
    const corrected = submitPracticeAnswer(undone, 'session-1', questionId, 'q1-a')
    expect(corrected.attempts.map(a => a.isCorrect)).toEqual([true])
  })

  it('restores a previously mastered mistake after an accidental wrong answer', () => {
    const first = submitPracticeAnswer(makeData(), 'session-1', questionId, 'q1-b')
    const previous = { ...first.mistakes[0], masteredAt: first.attempts[0].answeredAt }
    const session = makeSession({ id: 'session-2' })
    const data = { ...first, mistakes: [previous], sessions: [...first.sessions, session] }
    const wrong = submitPracticeAnswer(data, session.id, questionId, 'q1-b')
    const undone = undoPracticeAnswer(wrong, session.id, questionId, previous)
    expect(undone.mistakes).toEqual([previous])
    expect(undone.attempts).toEqual(first.attempts)
  })

  it('keeps the latest draft without grading or writing a repeated selection', () => {
    const data = makeData()
    const first = selectPracticeChoice(data, 'session-1', questionId, 'q1-a')
    const second = selectPracticeChoice(first, 'session-1', questionId, 'q1-b')

    expect(first.sessions[0].answers[questionId].selectedChoiceId).toBe('q1-a')
    expect(second.sessions[0].answers[questionId]).toEqual({
      selectedChoiceId: 'q1-b', submitted: false,
    })
    expect(second.attempts).toBe(data.attempts)
    expect(second.mistakes).toBe(data.mistakes)
    expect(selectPracticeChoice(second, 'session-1', questionId, 'q1-b')).toBe(second)
  })

  it('keeps a submitted answer locked when another option is selected', () => {
    const data = submitPracticeAnswer(makeData(), 'session-1', questionId, 'q1-a')
    expect(selectPracticeChoice(data, 'session-1', questionId, 'q1-b')).toBe(data)
  })

  it('grades and locks a selected answer in one update', () => {
    const session = makeSession({
      answers: { [questionId]: { selectedChoiceId: 'q1-a', submitted: false } },
    })
    const data = makeData(session)
    const next = submitPracticeAnswer(data, session.id, questionId, 'q1-a')

    expect(next.attempts).toHaveLength(1)
    const [attempt] = next.attempts
    expect(attempt).toMatchObject({
      sessionId: session.id, questionId, selectedChoiceIds: ['q1-a'], isCorrect: true,
    })
    expect(next.sessions[0].answers[questionId]).toEqual({
      selectedChoiceId: 'q1-a', submitted: true, isCorrect: true, answeredAt: attempt.answeredAt,
    })
    expect(next.sessions[0].updatedAt).toBe(attempt.answeredAt)
    expect(next.mistakes).toEqual([])
    expect(data.attempts).toHaveLength(0)
    expect(session.answers[questionId].submitted).toBe(false)
  })

  it('records an immediate wrong answer once even if another choice is submitted', () => {
    const data = makeData()
    const next = submitPracticeAnswer(data, 'session-1', questionId, 'q1-b')
    expect(next.attempts).toHaveLength(1)
    const [attempt] = next.attempts
    expect(attempt.isCorrect).toBe(false)
    expect(next.mistakes).toHaveLength(1)
    expect(next.mistakes[0]).toMatchObject({
      questionId, mistakeCount: 1, latestAttemptId: attempt.id, lastMistakenAt: attempt.answeredAt,
    })
    expect(next.sessions[0].answers[questionId]).toMatchObject({
      selectedChoiceId: 'q1-b', submitted: true, isCorrect: false,
    })
    expect(submitPracticeAnswer(next, 'session-1', questionId, 'q1-a')).toBe(next)
  })

  it('increments the same mistake when another session gets the question wrong', () => {
    const first = submitPracticeAnswer(makeData(), 'session-1', questionId, 'q1-b')
    const second = makeSession({ id: 'session-2' })
    const data = { ...first, sessions: startPracticeSession(first.sessions, second) }
    const next = submitPracticeAnswer(data, second.id, questionId, 'q1-b')

    expect(next.attempts).toHaveLength(2)
    expect(next.mistakes).toHaveLength(1)
    expect(next.mistakes[0]).toMatchObject({
      id: first.mistakes[0].id, mistakeCount: 2, latestAttemptId: next.attempts[1].id,
    })
    expect(next.sessions[0]).toBe(data.sessions[0])
  })

  it.each([
    ['invalid choice', makeSession(), 'session-1', questionId, 'q2-a'],
    ['missing session', makeSession(), 'missing', questionId, 'q1-a'],
    ['question outside the session', makeSession(), 'session-1', 'question-3', 'q3-a'],
    ['question from another bank', makeSession({ bankId: 'bank-2' }), 'session-1', questionId, 'q1-a'],
    ['finished session', makeSession({ status: 'finished' }), 'session-1', questionId, 'q1-a'],
    ['abandoned session', makeSession({ status: 'abandoned' }), 'session-1', questionId, 'q1-a'],
  ] as const)('returns the original state for %s', (_, session, sessionId, question, choice) => {
    const data = makeData(session)
    expect(submitPracticeAnswer(data, sessionId, question, choice)).toBe(data)
    expect(selectPracticeChoice(data, sessionId, question, choice)).toBe(data)
  })
})

describe('practice session creation and progress', () => {
  it('creates an active session with a settings snapshot and no persisted counters', () => {
    const settings = makeSettings({
      source: 'mistakes',
      order: 'random',
      chapter: 'chapter-1',
      tag: 'tag-a',
    })

    const session = createPracticeSession('bank-1', questions, settings)

    expect(session).toMatchObject({
      bankId: 'bank-1',
      settings,
      status: 'active',
      questionIds: questions.map((question) => question.id),
      answers: {},
      currentIndex: 0,
    })
    expect(session.settings).not.toBe(settings)
    expect(session).not.toHaveProperty('totalCount')
    expect(session).not.toHaveProperty('answeredCount')
    expect(session).not.toHaveProperty('correctCount')
    expect(session).not.toHaveProperty('orderStrategy')
  })

  it('creates an attempt with source and order snapshots from its session', () => {
    const session = makeSession({
      settings: makeSettings({ source: 'mistakes', order: 'random' }),
    })

    const attempt = createAttempt(
      session,
      'question-1',
      'q1-a',
      true,
    )

    expect(attempt).toMatchObject({
      sessionId: session.id,
      bankId: session.bankId,
      questionId: 'question-1',
      source: 'mistakes',
      order: 'random',
      selectedChoiceIds: ['q1-a'],
      isCorrect: true,
    })
    expect(attempt).not.toHaveProperty('mode')
  })

  const progressSession = makeSession({
    questionIds: ['question-1', 'question-2', 'question-3'],
    answers: {
      'question-1': {
        selectedChoiceId: 'q1-a',
        submitted: true,
        isCorrect: true,
        answeredAt: '2026-07-10T01:01:00.000Z',
      },
      'question-2': {
        selectedChoiceId: 'q2-a',
        submitted: false,
      },
      'question-3': {
        selectedChoiceId: 'q3-b',
        submitted: true,
        isCorrect: false,
        answeredAt: '2026-07-10T01:02:00.000Z',
      },
      'not-in-session': {
        selectedChoiceId: 'ignored',
        submitted: true,
        isCorrect: true,
        answeredAt: '2026-07-10T01:03:00.000Z',
      },
    },
  })

  it('derives total question count from questionIds', () => {
    expect(getPracticeSessionProgress(progressSession).totalCount).toBe(3)
  })

  it('derives submitted answer count from answers for session questions', () => {
    expect(getPracticeSessionProgress(progressSession).answeredCount).toBe(2)
  })

  it('derives correct answer count from submitted answers', () => {
    expect(getPracticeSessionProgress(progressSession).correctCount).toBe(1)
  })

  it('derives incomplete state while any session question is unanswered', () => {
    expect(getPracticeSessionProgress(progressSession).isComplete).toBe(false)
  })

  it('derives completion and current correct rates', () => {
    expect(getPracticeSessionProgress(progressSession)).toMatchObject({
      completionRate: 67,
      correctRate: 50,
    })
  })

  it('derives complete state when every session question is submitted', () => {
    const session = makeSession({
      questionIds: ['question-1', 'question-2'],
      answers: {
        'question-1': {
          selectedChoiceId: 'q1-a',
          submitted: true,
          isCorrect: true,
          answeredAt: '2026-07-10T01:01:00.000Z',
        },
        'question-2': {
          selectedChoiceId: 'q2-b',
          submitted: true,
          isCorrect: false,
          answeredAt: '2026-07-10T01:02:00.000Z',
        },
      },
    })

    expect(getPracticeSessionProgress(session).isComplete).toBe(true)
  })
})

describe('practice session lifecycle', () => {
  it('finds only an active session for the requested bank', () => {
    const sessions = [
      makeSession({ id: 'finished', status: 'finished' }),
      makeSession({ id: 'abandoned', status: 'abandoned' }),
      makeSession({ id: 'other-bank', bankId: 'bank-2' }),
      makeSession({ id: 'active' }),
    ]

    expect(getActivePracticeSession(sessions, 'bank-1')?.id).toBe('active')
    expect(getActivePracticeSession(sessions, 'missing-bank')).toBeUndefined()
  })

  it('abandons every previous active session for the bank when starting a new one', () => {
    vi.useFakeTimers()
    vi.setSystemTime('2026-07-10T03:00:00.000Z')
    const previousSessions = [
      makeSession({ id: 'old-active-1' }),
      makeSession({ id: 'old-active-2' }),
      makeSession({ id: 'old-finished', status: 'finished' }),
      makeSession({ id: 'other-bank', bankId: 'bank-2' }),
    ]
    const nextSession = makeSession({ id: 'new-active' })

    const result = startPracticeSession(previousSessions, nextSession)

    expect(
      result.filter(
        (session) =>
          session.bankId === 'bank-1' && session.status === 'active',
      ),
    ).toEqual([nextSession])
    expect(
      result
        .filter((session) => session.id.startsWith('old-active'))
        .every(
          (session) =>
            session.status === 'abandoned' &&
            session.abandonedAt === '2026-07-10T03:00:00.000Z',
        ),
    ).toBe(true)
    expect(result.find((session) => session.id === 'old-finished')).toBe(
      previousSessions[2],
    )
    expect(result.find((session) => session.id === 'other-bank')).toBe(
      previousSessions[3],
    )
    expect(previousSessions[0].status).toBe('active')
  })

  it('keeps at most one active session per bank after starting practice', () => {
    const result = startPracticeSession(
      [
        makeSession({ id: 'old-1' }),
        makeSession({ id: 'old-2' }),
      ],
      makeSession({ id: 'new' }),
    )

    expect(
      result.filter(
        (session) =>
          session.bankId === 'bank-1' && session.status === 'active',
      ),
    ).toHaveLength(1)
  })

  it('finishes a session without deleting it or breaking attempt references', () => {
    vi.useFakeTimers()
    vi.setSystemTime('2026-07-10T04:00:00.000Z')
    const session = makeSession({
      questionIds: ['question-1'],
      answers: {
        'question-1': {
          selectedChoiceId: 'q1-a',
          submitted: true,
          isCorrect: true,
          answeredAt: '2026-07-10T03:59:00.000Z',
        },
      },
    })
    const attempt = makeAttempt('question-1', { sessionId: session.id })

    const result = finishPracticeSession([session], session.id)
    const finished = result.find((item) => item.id === session.id)

    expect(finished).toMatchObject({
      status: 'finished',
      finishedAt: '2026-07-10T04:00:00.000Z',
      updatedAt: '2026-07-10T04:00:00.000Z',
      questionIds: session.questionIds,
      answers: session.answers,
    })
    expect(result.some((item) => item.id === attempt.sessionId)).toBe(true)
    expect(session.status).toBe('active')
  })

  it('abandons an active session without deleting its history', () => {
    vi.useFakeTimers()
    vi.setSystemTime('2026-07-10T05:00:00.000Z')
    const session = makeSession()

    const result = abandonPracticeSession([session], session.id)

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({
      id: session.id,
      status: 'abandoned',
      abandonedAt: '2026-07-10T05:00:00.000Z',
      updatedAt: '2026-07-10T05:00:00.000Z',
      questionIds: session.questionIds,
      answers: session.answers,
    })
  })
})

describe('目录筛选和跳转', () => {
  const mixed = questions.slice(0, 3).map((q, i) => ({
    ...q, chapter: [undefined, ' 第二章 ', ' 第一章 '][i], difficulty: i === 1 ? q.difficulty : undefined,
  }))
  it('按首次出现的章节归并未填写和明确填写的第一章', () => {
    expect([...chapterGroups(mixed).keys()]).toEqual(['第一章', '第二章'])
    expect(chapterGroups(mixed).get('第一章')).toEqual([mixed[0], mixed[2]])
  })
  it('组合筛选和预览只使用明确标注的难度', () => {
    const settings = { ...baseSettings, chapter: '第一章', difficulty: 'unrated' as const }
    expect(getPracticeQuestions(mixed, settings, [], [])).toEqual([mixed[0], mixed[2]])
    expect(countPracticeQuestions(mixed, settings, [], [])).toBe(2)
  })
  it('从筛选结果中间开始仍保存完整题序', () => {
    const session = createPracticeSession('bank-1', [mixed[0], mixed[2]], baseSettings, mixed[2].id)
    expect(session.questionIds).toEqual([mixed[0].id, mixed[2].id])
    expect(session.currentIndex).toBe(1)
  })
})

it('旧版无章节与混合章节导入后均支持分类', () => {
  const bank = { id: 'bank-1', name: '旧题库', description: '', tags: [] }
  const file = { format: 'quiznest.question-bank', version: 1, bank,
    questions: questions.map(q => ({ ...q, chapter: undefined, difficulty: undefined })) }
  expect([...chapterGroups(validateQuestionBank(file).questions).keys()]).toEqual(['第一章'])
  const sample = validateQuestionBank({ ...file, questions: [
    file.questions[0], { ...file.questions[1], chapter: ' 第二章 ' }, { ...file.questions[2], chapter: '  ' },
  ] }).questions
  expect(sample[1].chapter).toBe('第二章')
  expect([...chapterGroups(sample).keys()]).toEqual(['第一章', '第二章'])
})

it('samples favorite questions after filtering and caps the displayed count', () => {
  const favorites = new Set(questions.map(q => q.id))
  const settings = makeSettings({ source: 'favorites', order: 'random', randomLimit: 1 })
  const result = getPracticeQuestions(questions, settings, [], [], favorites)
  expect(result).toHaveLength(1)
  expect(countPracticeQuestions(questions, settings, [], [], favorites)).toBe(1)
  favorites.clear()
  expect(getPracticeQuestions(questions, settings, [], [], favorites)).toEqual([])
  favorites.add(questions[0].id)
  expect(getPracticeQuestions(questions, { ...settings, randomLimit: 20 }, [], [], favorites)).toEqual([questions[0]])
})
