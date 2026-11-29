import type { Difficulty, Question } from '../types/quiz'

export const difficultyLabels = { easy: '简单', medium: '中等', hard: '困难', unrated: '未标注' }
export type DifficultyFilter = '' | Difficulty | 'unrated'
export const chapterOf = (question: Question) => question.chapter?.trim() || '第一章'

export function matchesCategory(question: Question, chapter: string, difficulty?: DifficultyFilter) {
  return (!chapter || chapterOf(question) === chapter.trim()) &&
    (!difficulty || (question.difficulty ?? 'unrated') === difficulty)
}

export function chapterGroups(questions: Question[]) {
  const groups = new Map<string, Question[]>()
  for (const question of questions) {
    const chapter = chapterOf(question)
    if (!groups.has(chapter)) groups.set(chapter, [])
    groups.get(chapter)!.push(question)
  }
  return groups
}
