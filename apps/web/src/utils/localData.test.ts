import { describe, expect, it } from 'vitest'
import {
  createDefaultLocalData,
  createBackup,
  migrateV2ToV3,
  parseBackup,
  removeBank,
  validateLocalDataV3,
} from './localData'
import { createDefaultLocalData as createV2 } from './storageSchema'
import {
  exportQuestionBank,
  instantiateQuestionBank,
  parseQuestionBank,
  validateQuestionBank,
} from './questionBank'
import {
  createAttempt,
  createPracticeSession,
  getBankStatistics,
  updateMistakes,
} from './practice'
import {
  defaultPracticeSettings,
  loadStorageState,
  saveLocalData,
  V2_STORAGE_KEY,
  V3_STORAGE_KEY,
} from './storage'

function bankFile() {
  const data = createDefaultLocalData()
  return exportQuestionBank(data.banks[0], data.questions)
}
function practicedData() {
  const data = createDefaultLocalData()
  const question = data.questions[0]
  const session = createPracticeSession(
    question.bankId,
    [question],
    defaultPracticeSettings,
  )
  const choice = question.choices[0].id
  const attempt = createAttempt(session, question.id, choice, false)
  session.answers[question.id] = {
    selectedChoiceId: choice,
    submitted: true,
    isCorrect: false,
    answeredAt: attempt.answeredAt,
  }
  return {
    ...data,
    sessions: [session],
    attempts: [attempt],
    mistakes: updateMistakes([], attempt),
  }
}

describe('JSON question banks', () => {
  it('round-trips exported content including Unicode and BOM', () => {
    const file = bankFile()
    expect(parseQuestionBank('\uFEFF' + JSON.stringify(file))).toEqual(file)
  })
  it('imports independent copies and remaps answer references', () => {
    const file = bankFile()
    const a = instantiateQuestionBank(file)
    const b = instantiateQuestionBank(file)
    expect(a.bank.id).not.toBe(b.bank.id)
    expect(a.questions[0].id).not.toBe(b.questions[0].id)
    expect(
      a.questions[0].choices.find(
        (c) => c.id === a.questions[0].answerChoiceIds[0],
      )?.content,
    ).toBe('液体')
    expect(file.bank.id).toBe('bank-daily-science')
  })
  it('rejects malformed JSON', () =>
    expect(() => parseQuestionBank('{')).toThrow('JSON'))
  it.each([
    'version',
    'type',
    'answer',
    'bank',
    'duplicate',
    'choice',
    'empty',
    'difficulty',
  ])('rejects invalid %s without partial import', (kind) => {
    const file = bankFile()
    if (kind === 'version') file.version = 2 as 1
    if (kind === 'type') file.questions[0].type = 'multiple-choice'
    if (kind === 'answer') file.questions[0].answerChoiceIds = ['missing']
    if (kind === 'bank') file.questions[0].bankId = 'missing'
    if (kind === 'duplicate') file.questions[1].id = file.questions[0].id
    if (kind === 'choice')
      file.questions[0].choices[1].id = file.questions[0].choices[0].id
    if (kind === 'empty') file.questions = []
    if (kind === 'difficulty')
      file.questions[0].difficulty = 'unknown' as 'easy'
    expect(() => validateQuestionBank(file)).toThrow()
  })
})

describe('v3 storage and backups', () => {
  it('preserves incomplete legacy payloads rather than replacing them with defaults', () => {
    const storage = {
      getItem: (key: string) =>
        key === V2_STORAGE_KEY ? '{"version":2}' : null,
      setItem: () => {
        throw new Error('must not write')
      },
      removeItem: () => undefined,
    }
    expect(loadStorageState(storage).locked).toBe(true)
  })
  it('migrates settings and history while preserving example IDs', () => {
    const data = practicedData()
    const v2 = {
      ...createV2(),
      sessions: data.sessions,
      attempts: data.attempts,
      mistakes: data.mistakes,
      theme: 'dark' as const,
    }
    const result = migrateV2ToV3(v2)
    expect(validateLocalDataV3(result)).toEqual(result)
    expect(result.questions[0].id).toBe(data.questions[0].id)
    expect(result.theme).toBe('dark')
  })
  it('round-trips full practice and an imported bank without losing references', () => {
    const data = practicedData()
    const imported = instantiateQuestionBank(bankFile())
    data.banks.push(imported.bank)
    data.questions.push(...imported.questions)
    expect(parseBackup(JSON.stringify(createBackup(data)))).toEqual(data)
  })
  it('deleting a bank removes only its content, settings and history', () => {
    const data = practicedData()
    data.practiceSettings[data.banks[0].id] = defaultPracticeSettings
    const result = removeBank(data, data.banks[0].id)
    expect(result.banks).toEqual([data.banks[1]])
    expect(result.questions.every((q) => q.bankId === data.banks[1].id)).toBe(
      true,
    )
    expect(result.attempts).toEqual([])
    expect(result.sessions).toEqual([])
    expect(result.mistakes).toEqual([])
    expect(result.practiceSettings).toEqual({})
    expect(data.banks).toHaveLength(2)
  })
  it.each([
    'question',
    'answer',
    'index',
    'session',
    'duplicate',
    'latest',
    'date',
    'format',
  ])('rejects broken backup %s', (kind) => {
    const backup = createBackup(practicedData())
    if (kind === 'question')
      backup.data.questions = backup.data.questions.slice(1)
    if (kind === 'answer')
      backup.data.sessions[0].answers['science-1'].selectedChoiceId = 'missing'
    if (kind === 'index') backup.data.sessions[0].currentIndex = 99
    if (kind === 'session') backup.data.attempts[0].sessionId = 'missing'
    if (kind === 'duplicate')
      backup.data.sessions.push(structuredClone(backup.data.sessions[0]))
    if (kind === 'latest') backup.data.mistakes[0].latestAttemptId = 'missing'
    if (kind === 'date') backup.data.sessions[0].updatedAt = 'yesterday'
    if (kind === 'format') backup.format = 'wrong' as 'quiznest.backup'
    expect(() => parseBackup(JSON.stringify(backup))).toThrow()
  })
  it('blocks writes when stored data is corrupted or unsupported', () => {
    for (const raw of ['{bad', '{"version":4}']) {
      const storage = {
        getItem: (key: string) => (key === V3_STORAGE_KEY ? raw : null),
        setItem: () => {
          throw new Error('should not write')
        },
        removeItem: () => undefined,
      }
      expect(loadStorageState(storage).locked).toBe(true)
    }
  })
  it('reports migration save failure and retains legacy contents', () => {
    const raw = JSON.stringify(createV2())
    const writes: string[] = []
    const storage = {
      getItem: (key: string) => (key === V2_STORAGE_KEY ? raw : null),
      setItem: (key: string) => {
        writes.push(key)
        throw new Error('quota')
      },
      removeItem: () => {
        throw new Error('should not remove')
      },
    }
    const loaded = loadStorageState(storage)
    expect(loaded.locked).toBe(false)
    expect(loaded.error).toBeTruthy()
    expect(loaded.data.version).toBe(3)
    expect(writes).toEqual([V3_STORAGE_KEY])
    expect(storage.getItem(V2_STORAGE_KEY)).toBe(raw)
    expect(saveLocalData(loaded.data, storage)).toBe(false)
  })
  it('does not reseed an intentionally empty library on reload', () => {
    const data = { ...createDefaultLocalData(), banks: [], questions: [] }
    expect(validateLocalDataV3(data).banks).toEqual([])
  })
})

describe('mistakes and statistics', () => {
  it('counts repeated errors once as a question and reopens mastered mistakes', () => {
    const data = practicedData()
    const mastered = {
      ...data.mistakes[0],
      masteredAt: new Date().toISOString(),
    }
    const next = updateMistakes([mastered], {
      ...data.attempts[0],
      id: 'new-attempt',
    })
    expect(next).toHaveLength(1)
    expect(next[0].mistakeCount).toBe(2)
    expect(next[0].masteredAt).toBeUndefined()
    expect(next[0].latestAttemptId).toBe('new-attempt')
  })
  it('keeps mistake records after a correct answer and isolates bank totals', () => {
    const data = practicedData()
    const correct = { ...data.attempts[0], id: 'correct', isCorrect: true }
    expect(updateMistakes(data.mistakes, correct)).toBe(data.mistakes)
    expect(
      getBankStatistics(
        data.banks[0].id,
        4,
        [data.attempts[0], correct],
        data.mistakes,
      ),
    ).toMatchObject({
      practicedQuestions: 1,
      mistakeCount: 1,
      attemptCount: 2,
      correctRate: 50,
    })
    expect(
      getBankStatistics(data.banks[1].id, 4, data.attempts, data.mistakes),
    ).toMatchObject({
      practicedQuestions: 0,
      mistakeCount: 0,
      attemptCount: 0,
    })
  })
})

it('keeps annotations in backups, excludes them from shared banks and clears them with their bank', () => {
  const data = createDefaultLocalData()
  const question = data.questions[0]
  data.annotations.push({ questionId: question.id, favorite: true, note: 'sample note' })
  data.practiceSettings[question.bankId] = { ...defaultPracticeSettings, source: 'favorites', order: 'random', randomLimit: 10 }
  expect(parseBackup(JSON.stringify(createBackup(data)))).toEqual(data)
  expect(JSON.stringify(exportQuestionBank(data.banks[0], data.questions))).not.toContain('sample note')
  expect(removeBank(data, question.bankId).annotations).toEqual([])
  expect(validateLocalDataV3({ ...data, annotations: undefined }).annotations).toEqual([])
  expect(() => validateLocalDataV3({ ...data, annotations: [{ ...data.annotations[0], questionId: 'missing' }] })).toThrow()
})
