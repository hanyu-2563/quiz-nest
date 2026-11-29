import type { Question, QuestionBank } from '../types/quiz'
import { isRecord } from './storageSchema'

export interface QuestionBankFile {
  format: 'quiznest.question-bank'
  version: 1
  bank: Pick<QuestionBank, 'id' | 'name' | 'description' | 'tags'>
  questions: Question[]
}

const text = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(text)
const unique = (values: string[]) => new Set(values).size === values.length

export function validateQuestionBank(value: unknown): QuestionBankFile {
  if (
    !isRecord(value) ||
    value.format !== 'quiznest.question-bank' ||
    value.version !== 1
  ) {
    throw new Error('不是受支持的题库文件。请使用 QuizNest JSON 格式 v1。')
  }
  const { bank, questions } = value
  if (
    !isRecord(bank) ||
    !text(bank.id) ||
    !text(bank.name) ||
    typeof bank.description !== 'string' ||
    !strings(bank.tags)
  ) {
    throw new Error('题库信息不完整：需要 id、name、description 和 tags。')
  }
  if (
    !Array.isArray(questions) ||
    questions.length === 0 ||
    questions.length > 10000
  ) {
    throw new Error('题库需要包含 1–10000 道题目。')
  }
  const bankId = bank.id
  const validated = questions.map((question, index): Question => {
    const prefix = `第 ${index + 1} 题：`
    if (!isRecord(question) || question.type !== 'single-choice')
      throw new Error(prefix + '目前只支持 single-choice 单选题。')
    if (
      !text(question.id) ||
      question.bankId !== bank.id ||
      !text(question.content) ||
      typeof question.explanation !== 'string' ||
      !strings(question.tags)
    ) {
      throw new Error(
        prefix + '请检查 id、bankId、content、explanation 和 tags。',
      )
    }
    if (
      !Array.isArray(question.choices) ||
      question.choices.length < 2 ||
      question.choices.length > 12
    )
      throw new Error(prefix + '需要 2–12 个选项。')
    const choices = question.choices.map((choice) => {
      if (!isRecord(choice) || !text(choice.id) || !text(choice.content))
        throw new Error(prefix + '选项需要唯一 id 和非空 content。')
      return { id: choice.id, content: choice.content }
    })
    if (!unique(choices.map((choice) => choice.id)))
      throw new Error(prefix + '选项 ID 重复。')
    if (
      !strings(question.answerChoiceIds) ||
      question.answerChoiceIds.length !== 1 ||
      !choices.some(
        (choice) => choice.id === (question.answerChoiceIds as string[])[0],
      )
    ) {
      throw new Error(prefix + '需要一个指向现有选项的正确答案。')
    }
    if (
      question.difficulty !== undefined &&
      !['easy', 'medium', 'hard'].includes(String(question.difficulty))
    )
      throw new Error(prefix + '难度只能是 easy、medium 或 hard。')
    if (
      (question.chapter !== undefined &&
        typeof question.chapter !== 'string') ||
      (question.module !== undefined && typeof question.module !== 'string')
    )
      throw new Error(prefix + 'chapter 和 module 必须是文本。')
    return {
      id: question.id,
      bankId,
      type: 'single-choice',
      content: question.content,
      choices,
      answerChoiceIds: question.answerChoiceIds,
      explanation: question.explanation,
      tags: question.tags,
      difficulty: question.difficulty as Question['difficulty'],
      chapter: question.chapter?.trim() || undefined,
      module: question.module as string | undefined,
    }
  })
  if (!unique(validated.map((question) => question.id)))
    throw new Error('题目 ID 重复，请为每道题设置不同的 ID。')
  return {
    format: 'quiznest.question-bank',
    version: 1,
    bank: {
      id: bank.id,
      name: bank.name.trim(),
      description: bank.description,
      tags: bank.tags,
    },
    questions: validated,
  }
}

export function parseQuestionBank(raw: string) {
  let value: unknown
  try {
    value = JSON.parse(raw.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('JSON 无法解析，请检查引号、逗号和文件编码。')
  }
  return validateQuestionBank(value)
}

export function instantiateQuestionBank(file: QuestionBankFile) {
  const bankId = `bank-${crypto.randomUUID()}`
  const now = new Date().toISOString()
  const questions = file.questions.map((question): Question => {
    const choiceIds = new Map(
      question.choices.map((choice) => [
        choice.id,
        `choice-${crypto.randomUUID()}`,
      ]),
    )
    return {
      ...question,
      id: `question-${crypto.randomUUID()}`,
      bankId,
      choices: question.choices.map((choice) => ({
        ...choice,
        id: choiceIds.get(choice.id)!,
      })),
      answerChoiceIds: question.answerChoiceIds.map((id) => choiceIds.get(id)!),
    }
  })
  const bank: QuestionBank = {
    ...file.bank,
    id: bankId,
    questionCount: questions.length,
    createdAt: now,
    updatedAt: now,
  }
  return { bank, questions }
}

export function exportQuestionBank(
  bank: QuestionBank,
  questions: Question[],
): QuestionBankFile {
  return {
    format: 'quiznest.question-bank',
    version: 1,
    bank: {
      id: bank.id,
      name: bank.name,
      description: bank.description,
      tags: bank.tags,
    },
    questions: questions.filter((question) => question.bankId === bank.id),
  }
}

export function downloadJson(name: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], {
      type: 'application/json;charset=utf-8',
    }),
  )
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name.replace(/[<>:"/\\|?*]/g, '-') + '.json'
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
