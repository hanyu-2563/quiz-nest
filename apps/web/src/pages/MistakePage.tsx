import { useState } from 'react'
import type { MistakeRecord, Question, QuestionBank } from '../types/quiz'
import { formatDate } from '../utils/date'
export interface MistakePageProps {
  bank: QuestionBank
  questions: Question[]
  mistakes: MistakeRecord[]
  onStartReview: () => void
}
export function MistakePage({
  questions,
  mistakes,
  onStartReview,
}: MistakePageProps) {
  const [filter, setFilter] = useState<'pending' | 'mastered'>('pending')
  const [query, setQuery] = useState('')
  const pending = mistakes.filter((m) => !m.masteredAt).length
  const visible = [...mistakes]
    .sort((a, b) => b.lastMistakenAt.localeCompare(a.lastMistakenAt))
    .map((mistake) => ({
      mistake,
      question: questions.find((q) => q.id === mistake.questionId),
    }))
    .filter((item): item is { mistake: MistakeRecord; question: Question } =>
      Boolean(item.question),
    )
    .filter(
      ({ mistake, question }) =>
        Boolean(mistake.masteredAt) === (filter === 'mastered') &&
        question.content.includes(query),
    )
  return (
    <section className="mistake-page">
      <div className="list-toolbar">
        <div className="filter-tabs" role="group" aria-label="错题状态">
          <button
            type="button"
            aria-pressed={filter === 'pending'}
            onClick={() => setFilter('pending')}
          >
            待复习<span>{pending}</span>
          </button>
          <button
            type="button"
            aria-pressed={filter === 'mastered'}
            onClick={() => setFilter('mastered')}
          >
            已掌握<span>{mistakes.length - pending}</span>
          </button>
        </div>
        <div className="toolbar-actions">
          <input
            type="search"
            aria-label="搜索错题"
            placeholder="搜索题干"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="button" disabled={!pending} onClick={onStartReview}>
            开始错题复习
          </button>
        </div>
      </div>
      <div className="mistake-rows">
        {visible.map(({ mistake, question }) => (
          <details className="mistake-row" key={mistake.id}>
            <summary>
              <div>
                <h2>{question.content}</h2>
                <p>
                  {question.chapter || '未分类'} · 错误 {mistake.mistakeCount}{' '}
                  次 · 最近错误{' '}
                  {formatDate(mistake.lastMistakenAt, '', {
                    month: 'numeric',
                    day: 'numeric',
                  })}
                </p>
              </div>
              <span className="text-button">查看解析</span>
            </summary>
            <div className="mistake-detail">
              <p>
                正确答案：
                <strong>
                  {
                    question.choices.find((c) =>
                      question.answerChoiceIds.includes(c.id),
                    )?.content
                  }
                </strong>
              </p>
              <p>{question.explanation || '暂无解析'}</p>
            </div>
          </details>
        ))}
      </div>
      {!visible.length && (
        <div className="empty-state">
          <h2>
            {query
              ? '没有匹配的错题'
              : filter === 'pending'
                ? '没有待复习错题'
                : '暂无已掌握错题'}
          </h2>
          <p>
            {query
              ? '试试其他搜索词。'
              : filter === 'pending'
                ? '答错的题目会自动收集到这里。'
                : '在错题复习中答对后，可以标记为已掌握。'}
          </p>
        </div>
      )}
    </section>
  )
}
