import type { Difficulty, Question } from '../types/quiz'

import { chapterOf, difficultyLabels } from '../utils/questionFilters'

export interface QuestionCardProps {
  question: Question
  difficulty?: Difficulty
}

export function QuestionCard({ question, difficulty }: QuestionCardProps) {
  return (
    <article
      className="question-card"
      aria-labelledby="practice-question-title"
    >
      <div className="question-meta">
        <span>单选题</span>
        <span>{chapterOf(question)}</span>
        <span>{difficultyLabels[difficulty ?? 'unrated']}</span>
      </div>
      <h1 id="practice-question-title">{question.content}</h1>
    </article>
  )
}
