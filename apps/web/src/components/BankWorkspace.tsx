import type { QuestionBank } from '../types/quiz'
import type { ReactNode } from 'react'

export type WorkspaceSection = 'practice' | 'catalog' | 'mistakes' | 'data'
export interface BankWorkspaceProps {
  bank: QuestionBank
  activeSection: WorkspaceSection
  answering?: boolean
  onBack: () => void
  onNavigate: (section: WorkspaceSection) => void
  onExitPractice?: () => void
  children: ReactNode
}
const tabs: Array<{ id: WorkspaceSection; label: string }> = [
  { id: 'practice', label: '练习' },
  { id: 'catalog', label: '题目目录' },
  { id: 'mistakes', label: '错题' },
  { id: 'data', label: '设置' },
]
export function BankWorkspace({
  bank,
  activeSection,
  answering,
  onBack,
  onNavigate,
  onExitPractice,
  children,
}: BankWorkspaceProps) {
  return (
    <section
      className={`bank-workspace ${answering ? 'answering-workspace' : ''}`}
    >
      <div className="workspace-topline">
        <div className="breadcrumb">
          <button type="button" className="text-button" onClick={onBack}>
            题库
          </button>
          <span aria-hidden="true">/</span>
          <span>{bank.name}</span>
        </div>
        {answering && (
          <button
            type="button"
            className="secondary-button"
            aria-label="保存并退出本轮练习"
            onClick={onExitPractice}
          >
            保存并退出
          </button>
        )}
      </div>
      {!answering && (
        <>
          <header className="bank-heading">
            <div>
              <h1>{bank.name}</h1>
              <p>{bank.description}</p>
            </div>
            <span>{bank.questionCount} 道单选题</span>
          </header>
          <nav className="workspace-tabs" aria-label="题库工作区导航">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-current={activeSection === tab.id ? 'page' : undefined}
                onClick={() => onNavigate(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </>
      )}
      <div className="workspace-main">{children}</div>
    </section>
  )
}
