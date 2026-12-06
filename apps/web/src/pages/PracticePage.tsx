import { submissionLabels } from '../types/quiz'
import { QuestionIndex } from '../components/QuestionIndex'
import { useEffect, useMemo, useRef, useState } from 'react'
import { OptionButton, type OptionState } from '../components/OptionButton'
import { QuestionCard } from '../components/QuestionCard'
import type {
  AnswerSubmissionMode,
  MistakeRecord,
  PracticeSession,
  Question,
  QuestionBank,
  QuestionAnnotation,
} from '../types/quiz'
import { getPracticeSessionProgress, resolveSessionQuestions } from '../utils/practice'
export interface PracticePageProps {
  bank: QuestionBank
  annotations: QuestionAnnotation[]
  onAnnotate: (id: string, changes: Partial<Pick<QuestionAnnotation, 'favorite' | 'note'>>) => void
  bankQuestions: Question[]
  session: PracticeSession
  mistakes: MistakeRecord[]
  submissionMode: AnswerSubmissionMode
  onSelectChoice: (questionId: string, choiceId: string) => void
  onSubmitAnswer: (question: Question, choiceId: string) => void
  onUndoAnswer: (questionId: string, previousMistake?: MistakeRecord) => void
  onNavigate: (index: number) => void
  onFinish: () => void
  onMarkMastered: (questionId: string) => void
}

export function PracticePage({
  annotations,
  onAnnotate,
  bankQuestions,
  session,
  mistakes,
  submissionMode,
  onSelectChoice,
  onSubmitAnswer,
  onUndoAnswer,
  onNavigate,
  onFinish,
  onMarkMastered,
}: PracticePageProps) {
  const { questionIds } = session
  const questions = useMemo(
    () => resolveSessionQuestions(bankQuestions, questionIds),
    [bankQuestions, questionIds],
  )
  const [hiddenExplanation, setHiddenExplanation] = useState<string | null>(
    null,
  )
  const stage = useRef<HTMLDivElement>(null)
  const question = questions[session.currentIndex]
  const annotation = annotations.find(item => item.questionId === question?.id)
  const answer = question ? session.answers[question.id] : undefined
  const progress = getPracticeSessionProgress(session)
  const submitted = Boolean(answer?.submitted)
  const correct = Boolean(answer?.isCorrect)
  const selected = answer?.selectedChoiceId ?? null
  const explanationVisible = submitted && hiddenExplanation !== question?.id
  const currentMistake = mistakes.find((m) => m.questionId === question?.id)
  const sequence = useRef<{ id: string; time: number; count: number } | null>(null)
  const [lastSubmission, setLastSubmission] = useState<{ id: string; previousMistake?: MistakeRecord } | null>(null)
  function submit(id: string) {
    if (!question || submitted) return
    setLastSubmission({ id: question.id, previousMistake: currentMistake })
    onSubmitAnswer(question, id)
  }
  function choose(id: string, pointer = false) {
    if (!question || submitted) return
    let shouldSubmit = submissionMode === 'immediate'
    if (pointer && (submissionMode === 'double' || submissionMode === 'triple')) {
      const now = performance.now()
      const previous = sequence.current
      const count = previous?.id === id && now - previous.time <= 500 ? previous.count + 1 : 1
      shouldSubmit = count >= (submissionMode === 'double' ? 2 : 3)
      sequence.current = shouldSubmit ? null : { id, time: now, count }
    } else {
      sequence.current = null
    }
    if (shouldSubmit) submit(id)
    else onSelectChoice(question.id, id)
  }
  function forward() {
    if (session.currentIndex < questions.length - 1)
      onNavigate(session.currentIndex + 1)
    else if (progress.isComplete) onFinish()
    else {
      const next = questions.findIndex(
        (q, index) =>
          index !== session.currentIndex && !session.answers[q.id]?.submitted,
      )
      if (next >= 0) onNavigate(next)
    }
  }
  useEffect(() => {
    sequence.current = null
    stage.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [session.currentIndex])
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      const target = event.target as HTMLElement
      if (
        document.querySelector('dialog[open]') ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        target.closest('input, textarea, select, summary, [role=listbox]') ||
        target.isContentEditable ||
        (target.closest('button') && !target.closest('.option-button'))
      )
        return
      const key = event.key.toLowerCase()
      const number = /^[1-9]$/.test(key) ? Number(key) - 1 : -1
      const letter = /^[a-l]$/.test(key) ? key.charCodeAt(0) - 97 : -1
      const index = number >= 0 ? number : letter
      if (
        question &&
        !submitted &&
        index >= 0 &&
        index < question.choices.length
      ) {
        event.preventDefault()
        choose(question.choices[index].id)
      } else if (key === 'enter') {
        event.preventDefault()
        if (submitted) forward()
        else if (question && selected && submissionMode !== 'immediate')
          submit(selected)
      } else if (key === 'arrowleft' && session.currentIndex > 0) {
        event.preventDefault()
        onNavigate(session.currentIndex - 1)
      } else if (key === 'arrowright') {
        event.preventDefault()
        forward()
      } else if (key === 'r' && submitted && question) {
        event.preventDefault()
        setHiddenExplanation((current) =>
          current === question.id ? null : question.id,
        )
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })
  if (!question)
    return (
      <div className="empty-state">
        <h1>练习题目不可用</h1>
        <p>请退出本轮后重新开始。</p>
      </div>
    )
  function optionState(id: string): OptionState {
    if (!submitted) return 'default'
    if (question.answerChoiceIds.includes(id)) return 'correct'
    return id === selected ? 'incorrect' : 'dimmed'
  }
  return (
    <div className="practice-layout">
      <div
        key={question.id}
        className="practice-question-stage"
        ref={stage}
        tabIndex={-1}
      >
        <div className="question-position">
          <span>
            第 {session.currentIndex + 1} 题{' '}
            <span className="muted">/ {questions.length}</span>
          </span>
          <span>{submissionLabels[submissionMode]}</span>
        </div>
        <button className="text-button" aria-pressed={Boolean(annotation?.favorite)}
          onClick={() => onAnnotate(question.id, { favorite: !annotation?.favorite })}>
          {annotation?.favorite ? '★ 已收藏' : '☆ 收藏本题'}
        </button>
        <QuestionCard question={question} difficulty={question.difficulty} />
        <div
          className="option-list"
          role="group"
          aria-labelledby="practice-question-title"
        >
          {question.choices.map((choice, index) => (
            <OptionButton
              key={choice.id}
              choice={choice}
              shortcutLabel={String.fromCharCode(65 + index)}
              selected={choice.id === selected}
              disabled={submitted}
              state={optionState(choice.id)}
              onSelect={choose}
            />
          ))}
        </div>
        {submitted && (
          <section
            className={`answer-feedback ${correct ? 'feedback-correct' : 'feedback-incorrect'}`}
            role="status"
          >
            <div className="feedback-heading">
              <h2>{correct ? '回答正确' : '回答错误'}</h2>
              {!correct && (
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
              )}
            </div>
            <div className="explanation-heading">
              <h3>解析</h3>
              <button
                type="button"
                className="text-button"
                aria-expanded={explanationVisible}
                aria-controls={`explanation-${question.id}`}
                onClick={() =>
                  setHiddenExplanation((current) =>
                    current === question.id ? null : question.id,
                  )
                }
              >
                {explanationVisible ? '隐藏解析' : '显示解析'}
              </button>
            </div>
            {explanationVisible && (
              <p className="explanation" id={`explanation-${question.id}`}>
                {question.explanation || '暂无解析'}
              </p>
            )}
            {session.settings.source === 'mistakes' && correct && (
              <button
                type="button"
                className="secondary-button mastered-button"
                disabled={Boolean(currentMistake?.masteredAt)}
                onClick={() => onMarkMastered(question.id)}
              >
                {currentMistake?.masteredAt ? '已标记为掌握' : '标记为已掌握'}
              </button>
            )}
            {lastSubmission?.id === question.id && (
              <button type="button" className="text-button redo-question"
                title="撤回这次作答并重新选择"
                onClick={() => {
                  onUndoAnswer(question.id, lastSubmission.previousMistake)
                  setLastSubmission(null)
                  setHiddenExplanation(null)
                  stage.current?.focus({ preventScroll: true })
                }}>重做本题</button>
            )}
          </section>
        )}

        <details className="question-note">
          <summary>我的笔记{annotation?.note ? ' · 已记录' : ''}</summary>
          <textarea aria-label="我的笔记" placeholder="记录错因或解题思路" rows={3}
            value={annotation?.note ?? ''} onChange={e => onAnnotate(question.id, { note: e.target.value })} />
        </details>
      </div>
      <aside className="answer-sheet">
        <h2>答题进度</h2>
        <div className="session-progress">
          <strong>
            {progress.answeredCount}
            <span> / {progress.totalCount}</span>
          </strong>
          <span>已提交</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="本轮提交进度"
          aria-valuemin={0}
          aria-valuemax={progress.totalCount}
          aria-valuenow={progress.answeredCount}
        >
          <span style={{ width: `${progress.completionRate}%` }} />
        </div>
        <QuestionIndex questions={questions} session={session} onNavigate={onNavigate} />
        <div className="index-legend">
          <span>未答</span>
          <span className="correct-copy">答对</span>
          <span className="danger-text">答错</span>
        </div>
        <dl className="session-results">
          <div>
            <dt>答对</dt>
            <dd>{progress.correctCount}</dd>
          </div>
          <div>
            <dt>答错</dt>
            <dd>{progress.answeredCount - progress.correctCount}</dd>
          </div>
          <div>
            <dt>本轮正确率</dt>
            <dd>
              {progress.correctRate === null ? '—' : `${progress.correctRate}%`}
            </dd>
          </div>
        </dl>
        <p className="keyboard-help">
          1–9 或 A–L 选择
          <br />
          Enter 提交或继续 · ← → 切题
          <br />R 显示或隐藏解析
        </p>
      </aside>
      <nav className="practice-actions" aria-label="题目操作">
        <button type="button" className="secondary-button" disabled={session.currentIndex === 0}
          onClick={event => { if (event.detail < 2) onNavigate(session.currentIndex - 1) }}>上一题</button>
        {!submitted && submissionMode !== 'immediate' ? (
          <button type="button" disabled={!selected}
            onClick={() => selected && submit(selected)}>提交答案</button>
        ) : submitted && session.currentIndex === questions.length - 1 ? (
          <button type="button" onClick={forward}>{progress.isComplete ? '完成练习' : '前往未答题'}</button>
        ) : (
          <span className="practice-page-count" aria-label="当前题号">
            {session.currentIndex + 1} / {questions.length}
          </span>
        )}
        <button type="button" className="secondary-button" disabled={session.currentIndex >= questions.length - 1}
          onClick={event => { if (event.detail < 2) onNavigate(session.currentIndex + 1) }}>下一题</button>
      </nav>
    </div>
  )
}
