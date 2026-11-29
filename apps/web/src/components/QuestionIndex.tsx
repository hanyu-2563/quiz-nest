import { useMemo, useState } from 'react'
import type { PracticeSession, Question } from '../types/quiz'
import { matchesCategory, type DifficultyFilter } from '../utils/questionFilters'
import { CategoryFilters, Pagination } from './CategoryFilters'

export function QuestionIndex({ questions, session, onNavigate }: {
  questions: Question[]
  session: PracticeSession
  onNavigate: (index: number) => void
}) {
  const [chapter, setChapter] = useState('')
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('')
  const [browse, setBrowse] = useState<{ index: number; page: number } | null>(null)
  const matches = useMemo(() => questions.map((q, index) => ({ q, index }))
    .filter(({ q }) => matchesCategory(q, chapter, difficulty)), [questions, chapter, difficulty])
  const position = matches.findIndex(row => row.index === session.currentIndex)
  const page = browse?.index === session.currentIndex ? browse.page : Math.max(0, Math.floor(position / 50))
  return <>
    <details className="index-filters"><summary>筛选题号{chapter || difficulty ? `（${matches.length}）` : ''}</summary>
      <CategoryFilters questions={questions} chapter={chapter} difficulty={difficulty}
        onChange={(c, d) => { setChapter(c); setDifficulty(d); setBrowse(null) }} />
    </details>
    <nav className="question-index" aria-label="题号导航">
      {matches.slice(page * 50, (page + 1) * 50).map(({ q, index }) => {
        const result = session.answers[q.id]
        return (
          <button
            key={q.id}
            type="button"
            className={
              result?.submitted
                ? result.isCorrect
                  ? 'index-correct'
                  : 'index-incorrect'
                : ''
            }
            aria-label={`第 ${index + 1} 题，${result?.submitted ? (result.isCorrect ? '已答对' : '已答错') : '未提交'}`}
            aria-current={
              index === session.currentIndex ? 'step' : undefined
            }
            onClick={() => onNavigate(index)}
          >
            {index + 1}
          </button>
        )
      })}
    </nav>
    {!matches.length && <p className="muted">没有匹配的题号</p>}
    <Pagination page={page} count={matches.length} onChange={p => setBrowse({ index: session.currentIndex, page: p })} />
  </>
}
