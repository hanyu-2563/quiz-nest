import { isSubmissionMode } from '../types/quiz'
import { mockQuestionBanks, mockQuestions } from '../data/mockData'
import type { Question, QuestionAnnotation, QuestionBank } from '../types/quiz'
import {
  createDefaultLocalData as createV2,
  isRecord,
  normalizeLocalDataV2,
  type QuizNestLocalData as LocalDataV2,
} from './storageSchema'
import { validateQuestionBank } from './questionBank'

export interface LocalDataV3 extends Omit<LocalDataV2, 'version'> {
  version: 3
  banks: QuestionBank[]
  questions: Question[]
  annotations: QuestionAnnotation[]
}

export function migrateV2ToV3(data: LocalDataV2): LocalDataV3 {
  return {
    ...data,
    version: 3,
    annotations: [],
    banks: structuredClone(mockQuestionBanks),
    questions: structuredClone(mockQuestions),
  }
}

export function createDefaultLocalData(): LocalDataV3 {
  return migrateV2ToV3(createV2())
}

const date = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value))

export function validateLocalDataV3(value: unknown): LocalDataV3 {
  const invalid = () => {
    throw new Error(
      '本地数据或备份不完整，已保留当前数据。请检查文件版本和记录关联。',
    )
  }
  if (
    !isRecord(value) ||
    value.version !== 3 ||
    !Array.isArray(value.banks) ||
    !Array.isArray(value.questions)
  )
    return invalid()
  const banks: QuestionBank[] = []
  const questions: Question[] = []
  for (const bank of value.banks) {
    if (!isRecord(bank) || !date(bank.createdAt) || !date(bank.updatedAt))
      return invalid()
    const file = validateQuestionBank({
      format: 'quiznest.question-bank',
      version: 1,
      bank,
      questions: value.questions.filter(
        (q) => isRecord(q) && q.bankId === bank.id,
      ),
    })
    if (bank.questionCount !== file.questions.length) return invalid()
    banks.push({
      ...file.bank,
      createdAt: bank.createdAt,
      updatedAt: bank.updatedAt,
      questionCount: file.questions.length,
    })
    questions.push(...file.questions)
  }
  if (
    new Set(banks.map((bank) => bank.id)).size !== banks.length ||
    new Set(questions.map((q) => q.id)).size !== questions.length ||
    questions.length !== value.questions.length
  )
    return invalid()
  if (
    !Array.isArray(value.attempts) ||
    !Array.isArray(value.sessions) ||
    !Array.isArray(value.mistakes) ||
    !isRecord(value.practiceSettings) ||
    !['light', 'dark'].includes(String(value.theme)) ||
    !isSubmissionMode(value.answerSubmissionMode)
  )
    return invalid()
  const normalized = normalizeLocalDataV2({ ...value, version: 2 })!
  if (
    normalized.attempts.length !== value.attempts.length ||
    normalized.sessions.length !== value.sessions.length ||
    normalized.mistakes.length !== value.mistakes.length ||
    Object.keys(normalized.practiceSettings).length !==
      Object.keys(value.practiceSettings).length
  )
    return invalid()
  const bankIds = new Set(banks.map((bank) => bank.id))
  const questionById = new Map(questions.map((q) => [q.id, q]))
  const rawAnnotations = value.annotations === undefined ? [] : value.annotations
  if (!Array.isArray(rawAnnotations)) return invalid()
  const annotations: QuestionAnnotation[] = []
  const annotatedIds = new Set<string>()
  for (const item of rawAnnotations) {
    if (!isRecord(item) || typeof item.questionId !== 'string' ||
        !questionById.has(item.questionId) || annotatedIds.has(item.questionId) ||
        typeof item.favorite !== 'boolean' || typeof item.note !== 'string') return invalid()
    annotatedIds.add(item.questionId)
    annotations.push({ questionId: item.questionId, favorite: item.favorite, note: item.note })
  }
  const sessionById = new Map(
    normalized.sessions.map((session) => [session.id, session]),
  )
  for (const raw of value.sessions) {
    if (
      !isRecord(raw) ||
      !isRecord(raw.answers) ||
      !Array.isArray(raw.questionIds)
    )
      return invalid()
    const session = sessionById.get(String(raw.id))
    if (
      !session ||
      session.status !== raw.status ||
      session.currentIndex !== raw.currentIndex ||
      session.questionIds.length !== raw.questionIds.length ||
      Object.keys(session.answers).length !== Object.keys(raw.answers).length
    )
      return invalid()
  }
  for (const session of normalized.sessions) {
    if (
      !bankIds.has(session.bankId) ||
      !date(session.startedAt) ||
      !date(session.updatedAt) ||
      (session.finishedAt !== undefined && !date(session.finishedAt)) ||
      (session.abandonedAt !== undefined && !date(session.abandonedAt))
    )
      return invalid()
    for (const id of session.questionIds) {
      const question = questionById.get(id)
      const answer = session.answers[id]
      if (
        !question ||
        question.bankId !== session.bankId ||
        (answer?.selectedChoiceId &&
          !question.choices.some((c) => c.id === answer.selectedChoiceId)) ||
        (answer?.submitted &&
          (!date(answer.answeredAt) ||
            answer.isCorrect !==
              question.answerChoiceIds.includes(answer.selectedChoiceId!)))
      )
        return invalid()
    }
  }
  for (const attempt of normalized.attempts) {
    const question = questionById.get(attempt.questionId)
    if (
      !question ||
      question.bankId !== attempt.bankId ||
      !sessionById.get(attempt.sessionId)?.questionIds.includes(question.id) ||
      attempt.selectedChoiceIds.length !== 1 ||
      !question.choices.some((c) => c.id === attempt.selectedChoiceIds[0]) ||
      attempt.isCorrect !==
        question.answerChoiceIds.includes(attempt.selectedChoiceIds[0]) ||
      !date(attempt.answeredAt)
    )
      return invalid()
  }
  if (
    new Set(normalized.mistakes.map((m) => m.id)).size !==
      normalized.mistakes.length ||
    new Set(normalized.mistakes.map((m) => `${m.bankId}/${m.questionId}`))
      .size !== normalized.mistakes.length
  )
    return invalid()
  for (const mistake of normalized.mistakes) {
    if (
      questionById.get(mistake.questionId)?.bankId !== mistake.bankId ||
      !date(mistake.lastMistakenAt) ||
      (mistake.masteredAt !== undefined && !date(mistake.masteredAt)) ||
      (mistake.nextReviewAt !== undefined && !date(mistake.nextReviewAt))
    )
      return invalid()
  }
  const attemptById = new Map(normalized.attempts.map((a) => [a.id, a]))
  for (const raw of value.mistakes) {
    if (!isRecord(raw)) return invalid()
    if (raw.latestAttemptId !== undefined) {
      const attempt = attemptById.get(String(raw.latestAttemptId))
      if (
        !attempt ||
        attempt.bankId !== raw.bankId ||
        attempt.questionId !== raw.questionId ||
        attempt.isCorrect
      )
        return invalid()
    }
  }
  if (Object.keys(normalized.practiceSettings).some((id) => !bankIds.has(id)))
    return invalid()
  return { ...normalized, version: 3, banks, questions, annotations }
}

export function createBackup(data: LocalDataV3) {
  return {
    format: 'quiznest.backup' as const,
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  }
}

export function parseBackup(raw: string) {
  let value: unknown
  try {
    value = JSON.parse(raw.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('备份 JSON 无法解析。')
  }
  if (
    !isRecord(value) ||
    value.format !== 'quiznest.backup' ||
    value.version !== 1
  )
    throw new Error('不是受支持的 QuizNest 完整备份。')
  return validateLocalDataV3(value.data)
}

export function removeBank(data: LocalDataV3, bankId: string): LocalDataV3 {
  const practiceSettings = { ...data.practiceSettings }
  const removedIds = new Set(data.questions.filter(q => q.bankId === bankId).map(q => q.id))
  delete practiceSettings[bankId]
  return {
    ...data,
    annotations: data.annotations.filter(item => !removedIds.has(item.questionId)),
    banks: data.banks.filter((bank) => bank.id !== bankId),
    questions: data.questions.filter((q) => q.bankId !== bankId),
    attempts: data.attempts.filter((a) => a.bankId !== bankId),
    sessions: data.sessions.filter((s) => s.bankId !== bankId),
    mistakes: data.mistakes.filter((m) => m.bankId !== bankId),
    practiceSettings,
  }
}
