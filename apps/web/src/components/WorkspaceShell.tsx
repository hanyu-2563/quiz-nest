import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { PracticeSession, QuestionBank, Theme } from '../types/quiz'
import { recentPracticeBanks } from '../utils/recentPractice'
import { WorkspaceIcon } from './WorkspaceIcon'

interface ShellProps {
  children: ReactNode
  banks: QuestionBank[]
  sessions: PracticeSession[]
  selectedBankId: string | null
  answering: boolean
  settingsPage: boolean
  dataPage: boolean
  theme: Theme
  locked: boolean
  onLibrary: () => void
  onSettings: () => void
  onData: () => void
  onBank: (id: string) => void
  onTheme: () => void
}

export function WorkspaceShell(props: ShellProps) {
  const [collapsed, setCollapsed] = useState(false)
  const compact = collapsed || props.answering
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const collapseButton = useRef<HTMLButtonElement>(null)
  const recent = useMemo(() => recentPracticeBanks(props.banks, props.sessions), [props.banks, props.sessions])

  useEffect(() => {
    const width = window.matchMedia('(max-width: 799px)')
    const close = () => dialog.current?.close()
    width.addEventListener('change', close)
    return () => width.removeEventListener('change', close)
  }, [])

  function navigate(action: () => void) {
    if (dialog.current?.open) dialog.current.close()
    action()
  }

  function navigation(drawer: boolean) {
    return <>
      <div className="ws-brandbar">
        <button className="ws-brand" onClick={() => navigate(props.onLibrary)} aria-label="QuizNest 首页">
          <span className="ws-mark"><WorkspaceIcon name="library" /></span>QuizNest
        </button>
        <button ref={drawer ? undefined : collapseButton} className="ws-icon" aria-label={drawer ? '关闭导航' : '收起侧栏'} title={drawer ? '关闭导航' : '收起侧栏'}
          onClick={() => { if (drawer) dialog.current?.close(); else { setCollapsed(true); requestAnimationFrame(() => opener.current?.focus()) } }}>
          <WorkspaceIcon name="sidebar" />
        </button>
      </div>
      <nav className="ws-menu" aria-label="主导航">
        <button aria-current={!props.settingsPage && !props.selectedBankId && !props.dataPage ? 'page' : undefined} onClick={() => navigate(props.onLibrary)}>
          <WorkspaceIcon name="library" />我的题库
        </button>
        {recent.length > 0 && <div className="ws-recents">
          <h2>最近练习</h2>
          {recent.map(bank => <button key={bank.id} title={bank.name} aria-current={props.selectedBankId === bank.id ? 'page' : undefined}
            onClick={() => navigate(() => props.onBank(bank.id))}>
            <WorkspaceIcon name="book" /><span>{bank.name}</span>
          </button>)}
        </div>}
      </nav>
      <div className="ws-bottom">
        <button aria-current={props.settingsPage ? 'page' : undefined} onClick={() => navigate(props.onSettings)}><WorkspaceIcon name="settings" />全局设置</button>
        <button aria-current={props.dataPage ? 'page' : undefined} onClick={() => navigate(props.onData)}><WorkspaceIcon name="data" />数据管理</button>
        <button disabled={props.locked} onClick={props.onTheme}><WorkspaceIcon name={props.theme === 'light' ? 'moon' : 'sun'} />{props.theme === 'light' ? '深色模式' : '浅色模式'}</button>
      </div>
    </>
  }

  return <div className={'ws-shell' + (compact ? ' ws-compact' : '')}>
    <aside className="ws-side">{navigation(false)}</aside>
    <div className="ws-body">
      <div className="ws-top">
        <button ref={opener} className="ws-icon" aria-label="打开导航" title="打开导航" onClick={() => {
          if (window.matchMedia('(max-width: 799px)').matches || props.answering) dialog.current?.showModal()
          else {
            setCollapsed(false)
            requestAnimationFrame(() => collapseButton.current?.focus())
          }
        }}><WorkspaceIcon name="sidebar" /></button>
        <span>QuizNest</span>
      </div>
      {props.children}
    </div>
    <dialog ref={dialog} className="ws-drawer" aria-label="工作区导航"
      onClose={() => opener.current?.focus()}
      onKeyDown={event => {
        if (event.key !== 'Tab') return
        const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
        const first = buttons[0], last = buttons[buttons.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }}
      onClick={event => {
        if (event.target === dialog.current && event.clientX >= event.currentTarget.getBoundingClientRect().right) dialog.current.close()
      }}>
      <div className="ws-drawer-inner">{navigation(true)}</div>
    </dialog>
  </div>
}
