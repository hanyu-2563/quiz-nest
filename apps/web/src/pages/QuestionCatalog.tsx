import { useState } from 'react'
import { CategoryFilters, Pagination } from '../components/CategoryFilters'
import type { MistakeRecord, Question } from '../types/quiz'
import { chapterGroups, chapterOf, difficultyLabels, matchesCategory, type DifficultyFilter } from '../utils/questionFilters'
import { formatDate } from '../utils/date'

export function QuestionCatalog({ questions, mistakes, onStart }: {
  questions: Question[]
  mistakes?: MistakeRecord[]
  onStart: (result: Question[], startId: string, chapter: string, difficulty: DifficultyFilter) => void
}) {
  const [chapter, setChapter] = useState('')
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('')
  const [query, setQuery] = useState('')
  const [mastered, setMastered] = useState(false)
  const [page, setPage] = useState(0)
  const records = new Map(mistakes?.map(m => [m.questionId, m]))
  const numbers = new Map(questions.map((q, i) => [q.id, i + 1]))
  const search = query.trim().toLowerCase()
  const result = [...chapterGroups(questions).values()].flat().filter(q => {
    const record = records.get(q.id)
    return (!mistakes || (record && Boolean(record.masteredAt) === mastered)) &&
      matchesCategory(q, chapter, difficulty) &&
      (q.content + ' ' + chapterOf(q)).toLowerCase().includes(search)
  })
  const pageIndex = Math.min(page, Math.max(0, Math.ceil(result.length / 50) - 1))
  const groups = chapterGroups(result.slice(pageIndex * 50, (pageIndex + 1) * 50))
  const masteredCount = mistakes?.filter(m => m.masteredAt).length ?? 0
  function changeCategory(nextChapter: string, nextDifficulty: DifficultyFilter) {
    setChapter(nextChapter)
    setDifficulty(nextDifficulty)
    setPage(0)
  }
  function start(question: Question) {
    onStart(result, question.id, chapter, difficulty)
  }
  return <section className="catalog">
    <header className="catalog-heading"><h2>{mistakes ? '错题复习' : '题目目录'}</h2>
      <button className="shelf-primary" disabled={!result.length} onClick={() => start(result[0])}>
        {mistakes ? '复习筛选结果' : '练习筛选结果'}（{result.length}）
      </button>
    </header>
    {mistakes && <div className="shelf-tabs" role="group" aria-label="错题状态">
      {[false, true].map(state => <button key={String(state)} aria-pressed={mastered === state}
        onClick={() => { setMastered(state); setPage(0) }}>
        {state ? '已掌握' : '待复习'}（{state ? masteredCount : mistakes.length - masteredCount}）
      </button>)}
    </div>}
    <div className="catalog-filters">
      <CategoryFilters questions={questions} chapter={chapter} difficulty={difficulty} onChange={changeCategory} />
      <label>关键词<input type="search" placeholder="搜索题干或章节" value={query}
        onChange={e => { setQuery(e.target.value); setPage(0) }} /></label>
    </div>
    {[...groups].map(([name, rows]) => <section key={name} className="catalog-group">
      <h3>{name}</h3>
      {rows.map(q => {
        const record = records.get(q.id)
        return <div className="catalog-row" key={q.id}>
          <details><summary><span className="catalog-meta">第 {numbers.get(q.id)} 题 · {difficultyLabels[q.difficulty ?? 'unrated']}
            {record && ` · 错误 ${record.mistakeCount} 次 · 最近错误 ${formatDate(record.lastMistakenAt, '未知')}`}</span>
            <span className="catalog-stem">{q.content}</span></summary>
            <ol>{q.choices.map(choice => <li key={choice.id}>{choice.content}{q.answerChoiceIds.includes(choice.id) && '（正确答案）'}</li>)}</ol>
            <p>{q.explanation || '暂无解析'}</p>
          </details>
          <button className="shelf-secondary" onClick={() => start(q)}>从这题开始</button>
        </div>
      })}
    </section>)}
    {!result.length && <div className="shelf-empty"><h3>{search || chapter || difficulty ? '没有匹配的题目' :
      mistakes ? (mastered ? '暂无已掌握错题' : '没有待复习错题') : '暂无题目'}</h3>
      {(query || chapter || difficulty) && <button className="shelf-secondary" onClick={() => {
        changeCategory('', ''); setQuery('')
      }}>清除筛选</button>}
    </div>}
    <Pagination page={pageIndex} count={result.length} onChange={setPage} />
  </section>
}
