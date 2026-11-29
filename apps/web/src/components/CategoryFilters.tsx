import { Select } from './Select'
import type { Question } from '../types/quiz'
import { chapterOf, difficultyLabels, type DifficultyFilter } from '../utils/questionFilters'

export function CategoryFilters({ questions, chapter, difficulty = '', onChange }: {
  questions: Question[]
  chapter: string
  difficulty?: DifficultyFilter
  onChange: (chapter: string, difficulty: DifficultyFilter) => void
}) {
  const chapters = [...new Set(questions.map(chapterOf))]
  return <>
    <div><span>章节</span><Select label="章节" value={chapter}
      options={[{ value: '', label: '全部章节' }, ...chapters.map(value => ({ value, label: value }))]}
      onChange={value => onChange(value, difficulty)} /></div>
    <div><span>难度</span><Select label="难度" value={difficulty}
      options={[{ value: '', label: '全部难度' }, ...Object.entries(difficultyLabels).map(([value, label]) => ({ value, label }))]}
      onChange={value => onChange(chapter, value as DifficultyFilter)} /></div>
  </>
}

export function Pagination({ page, count, onChange }: { page: number; count: number; onChange: (page: number) => void }) {
  const pages = Math.ceil(count / 50)
  return pages > 1 && <nav className="catalog-pages" aria-label="分页">
    <button className="shelf-secondary" disabled={page === 0} onClick={() => onChange(page - 1)}>上一页</button>
    <span>{page + 1} / {pages}</span>
    <button className="shelf-secondary" disabled={page + 1 >= pages} onClick={() => onChange(page + 1)}>下一页</button>
  </nav>
}
