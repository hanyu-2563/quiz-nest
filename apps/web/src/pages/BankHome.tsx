import { submissionLabels } from '../types/quiz'
import { CategoryFilters } from '../components/CategoryFilters'
import { useState } from 'react'
import { Select } from '../components/Select'
import type {
  AnswerSubmissionMode,
  BankStatistics,
  PracticeOrder,
  PracticeSession,
  PracticeSettings,
  PracticeSource,
  Question,
} from '../types/quiz'
import { formatDate } from '../utils/date'
import { getPracticeSessionProgress } from '../utils/practice'
const sources: Record<PracticeSource, string> = {
  all: '全部题目',
  unpracticed: '未练习题',
  mistakes: '错题复习',
  favorites: '收藏题',
}
const orders: Record<PracticeOrder, string> = {
  sequential: '顺序练习',
  random: '随机练习',
  'difficulty-ascending': '难度递增',
}
export interface BankHomeProps {
  questions: Question[]
  statistics: BankStatistics
  settings: PracticeSettings
  availableQuestionCount: number
  activeSession?: PracticeSession
  submissionMode: AnswerSubmissionMode
  onSettingsChange: (settings: PracticeSettings) => void
  onOpenSettings: () => void
  onStartPractice: () => void
  onContinuePractice: () => void
  onOpenMistakes: () => void
}
export function BankHome({
  questions,
  statistics,
  settings,
  availableQuestionCount,
  activeSession,
  submissionMode,
  onSettingsChange,
  onOpenSettings,
  onStartPractice,
  onContinuePractice,
  onOpenMistakes,
}: BankHomeProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const progress = activeSession
    ? getPracticeSessionProgress(activeSession)
    : null
  const tags = [...new Set(questions.flatMap((q) => q.tags))]
  return (
    <div className="bank-home">
      <section className="shelf-resume">
        <div className="resume-copy">
          <h2>{progress ? (progress.isComplete ? '本轮已答完' : '进行中的练习') : '新练习'}</h2>
          {progress && activeSession ? (
            <p>
              {progress.isComplete
                ? `已提交 ${progress.answeredCount} / ${progress.totalCount} 题 · 正确率 ${progress.correctRate}%`
                : `当前第 ${activeSession.currentIndex + 1} / ${progress.totalCount} 题 · 已提交 ${progress.answeredCount} 题`}
            </p>
          ) : (
            <p>{sources[settings.source]} · {orders[settings.order]} · {availableQuestionCount} 道可练习</p>
          )}
          {!progress && !availableQuestionCount && <p>没有匹配的题目，请调整练习设置。</p>}
        </div>
        <div className="bank-actions">
          <button type="button" className="shelf-primary"
            disabled={!progress && !availableQuestionCount}
            onClick={progress ? onContinuePractice : onStartPractice}>
            {progress ? (progress.isComplete ? '查看本轮' : '继续练习') : '开始练习'}
          </button>
          <button type="button" className="shelf-secondary" aria-expanded={settingsOpen}
            aria-controls="bank-practice-settings" onClick={() => setSettingsOpen(!settingsOpen)}>
            {settingsOpen ? '收起设置' : progress ? '开始新练习' : '练习设置'}
          </button>
        </div>
      </section>
      <section id="bank-practice-settings" hidden={!settingsOpen}>
        <h2>练习设置</h2>
        <div className="settings-grid">
          <div>
            <span>题目来源</span>
            <Select
              label="题目来源"
              value={settings.source}
              options={Object.entries(sources).map(([value, label]) => ({
                value,
                label,
              }))}
              onChange={(value) =>
                onSettingsChange({
                  ...settings,
                  source: value as PracticeSource,
                })
              }
            />
          </div>
          <div>
            <span>出题顺序</span>
            <Select
              label="出题顺序"
              value={settings.order}
              options={Object.entries(orders).map(([value, label]) => ({
                value,
                label,
              }))}
              onChange={(value) =>
                onSettingsChange({ ...settings, order: value as PracticeOrder })
              }
            />
          </div>
          {settings.order === 'random' && <label>随机抽题数量
            <input type="number" min="1" step="1" placeholder="全部" list="random-counts"
              value={settings.randomLimit ?? ''} onChange={event => {
                const count = event.target.valueAsNumber
                if (!event.target.value || (Number.isSafeInteger(count) && count > 0))
                  onSettingsChange({ ...settings, randomLimit: event.target.value ? count : undefined })
              }} />
            <datalist id="random-counts"><option value="10" /><option value="20" /></datalist>
          </label>}
          <CategoryFilters questions={questions} chapter={settings.chapter} difficulty={settings.difficulty}
            onChange={(chapter, difficulty) => onSettingsChange({ ...settings, chapter, difficulty })} />
          <div>
            <span>标签</span>
            <Select
              label="标签"
              value={settings.tag}
              options={[
                { value: '', label: '全部标签' },
                ...tags.map((value) => ({ value, label: value })),
              ]}
              onChange={(tag) => onSettingsChange({ ...settings, tag })}
            />
          </div>
        </div>
        <div className="submission-setting">
          <div>
            <h3>提交方式</h3>
            <p>应用于全部题库</p>
          </div>
          <button className="shelf-secondary" onClick={onOpenSettings}>{submissionLabels[submissionMode]} · 全局设置</button>
        </div>
        {progress && (
          <div className="start-practice-row">
            <p aria-live="polite">{availableQuestionCount
              ? `${availableQuestionCount} 道可练习`
              : '没有匹配的题目，请调整筛选条件。'}</p>
            <button type="button" className="shelf-secondary" disabled={!availableQuestionCount}
              onClick={onStartPractice}>开始这轮练习</button>
          </div>
        )}
      </section>
      <section className="bank-records">
        <div className="bank-records-heading">
          <h2>学习记录</h2>
          <button type="button" className="shelf-secondary" onClick={onOpenMistakes}>查看错题</button>
        </div>
        <dl className="record-metrics">
          <div>
            <dt>历史已做</dt>
            <dd>
              {statistics.practicedQuestions}
              <span> / {statistics.totalQuestions}</span>
            </dd>
          </div>
          <div>
            <dt>累计正确率</dt>
            <dd>
              {statistics.attemptCount ? `${statistics.correctRate}%` : '—'}
            </dd>
          </div>
          <div>
            <dt>待复习错题</dt>
            <dd>{statistics.mistakeCount}</dd>
          </div>
          <div>
            <dt>已掌握错题</dt>
            <dd>{statistics.masteredMistakeCount}</dd>
          </div>
        </dl>
        <div className="record-details">
          <p>
            <span>累计作答</span>
            <span>
              <strong>{statistics.attemptCount}</strong> 次
            </span>
          </p>
          <p>
            最近练习{' '}
            <span>{formatDate(statistics.latestPracticeAt, '未开始')}</span>
          </p>
        </div>
      </section>
    </div>
  )
}
