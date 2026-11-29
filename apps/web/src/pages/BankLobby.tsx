import { useState } from 'react'
import type { BankStatistics, PracticeSession, QuestionBank } from '../types/quiz'
import { WorkspaceIcon } from '../components/WorkspaceIcon'
import { getPracticeSessionProgress } from '../utils/practice'
import { latestActiveSession } from '../utils/recentPractice'

export interface LobbyBankItem {
  bank: QuestionBank
  statistics: BankStatistics
  activeSession?: PracticeSession
}

export function BankLobby({ items, locked, onSelectBank, onContinuePractice, onImport }: {
  items: LobbyBankItem[]
  locked: boolean
  onSelectBank: (id: string) => void
  onContinuePractice: (id: string) => void
  onImport: () => void
}) {
  const [query, setQuery] = useState('')
  const [activeOnly, setActiveOnly] = useState(false)
  const active = items.flatMap(item => item.activeSession ? [item.activeSession] : [])
  const latest = latestActiveSession(active)
  const resumeBank = latest && items.find(item => item.bank.id === latest.bankId)?.bank
  const progress = latest && getPracticeSessionProgress(latest)
  const term = query.trim().toLowerCase()
  const visible = items.filter(({ bank, activeSession }) =>
    (!activeOnly || activeSession) && [bank.name, ...bank.tags].some(value => value.toLowerCase().includes(term))
  )
  return <section className="shelf">
    <header className="shelf-heading">
      <div><h1>我的题库</h1><p>{items.length} 个题库<span>·</span>{items.reduce((n, item) => n + item.bank.questionCount, 0)} 道题</p></div>
      <button className={latest ? 'shelf-secondary' : 'shelf-primary'} disabled={locked} onClick={onImport}><WorkspaceIcon name="plus" />导入题库</button>
    </header>

    {latest && resumeBank && progress && <section className="shelf-resume" aria-label="上次练习">
      <div className="resume-copy">
        <span className="resume-label"><WorkspaceIcon name="history" />上次练习</span>
        <h2>{resumeBank.name}</h2>
        <p>第 {latest.currentIndex + 1} 题<span>·</span>已提交 {progress.answeredCount} / {progress.totalCount}</p>
      </div>
      <button className="shelf-primary" onClick={() => onContinuePractice(resumeBank.id)}>{progress.isComplete ? '查看本轮' : '继续练习'}<WorkspaceIcon name="arrow" /></button>
    </section>}

    {items.length > 0 && <div className="shelf-tools">
      <div role="group" aria-label="题库筛选" className="shelf-tabs">
        <button aria-pressed={!activeOnly} onClick={() => setActiveOnly(false)}>全部</button>
        <button aria-pressed={activeOnly} onClick={() => setActiveOnly(true)}>进行中 <span>{active.length}</span></button>
      </div>
      <label className="shelf-search"><WorkspaceIcon name="search" /><input aria-label="搜索题库" type="search" placeholder="搜索名称或标签" value={query} onChange={event => setQuery(event.target.value)} /></label>
    </div>}

    {visible.length > 0 ? <ul className="shelf-list" aria-label="题库列表">
      {visible.map(({bank, statistics, activeSession}) => <li key={bank.id}>
        <span className="shelf-book"><WorkspaceIcon name="book" /></span>
        <div className="shelf-identity">
          <button className="shelf-name" onClick={() => onSelectBank(bank.id)}>{bank.name}</button>
          {bank.description && <p>{bank.description}</p>}
        </div>
        <div className="shelf-meta">
          <span>已练 {statistics.practicedQuestions} / {statistics.totalQuestions}</span>
          {statistics.mistakeCount > 0 && <small>待复习 {statistics.mistakeCount}</small>}
        </div>
        {activeSession && activeSession.id !== latest?.id && <button className="shelf-link" onClick={() => onContinuePractice(bank.id)}>
          {getPracticeSessionProgress(activeSession).isComplete ? '查看本轮' : '继续练习'}<WorkspaceIcon name="arrow" />
        </button>}
      </li>)}
    </ul> : <div className="shelf-empty">
      <h2>{items.length ? '没有匹配的题库' : '还没有题库'}</h2>
      {items.length ? <button className="shelf-secondary" onClick={() => { setQuery(''); setActiveOnly(false) }}>清除筛选</button>
        : <p>导入 JSON 题库后就可以开始练习。</p>}
    </div>}
    <footer className="shelf-footer"><a href="/samples/example.json" download>下载导入示例</a><a href="/import-guide.html" target="_blank" rel="noreferrer">AI 转换提示词与格式说明 ↗</a></footer>
  </section>
}
