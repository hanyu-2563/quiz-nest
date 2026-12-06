import { App as AndroidApp } from '@capacitor/app'
import { isAndroid } from '../utils/saveDocument'
import { useEffect, useState } from 'react'
import { WorkspaceIcon } from '../components/WorkspaceIcon'
import { submissionLabels, type AnswerSubmissionMode, type Theme } from '../types/quiz'

const descriptions: Record<AnswerSubmissionMode, string> = {
  manual: '选好答案后，点击「提交答案」或按 Enter。',
  immediate: '选中选项时立即判分。',
  double: '连续点击同一选项两次提交。',
  triple: '连续点击同一选项三次提交。',
}

export function GlobalSettings({ mode, theme, locked, backLabel, onBack, onMode, onTheme }: {
  mode: AnswerSubmissionMode
  theme: Theme
  locked: boolean
  backLabel: string
  onBack: () => void
  onMode: (mode: AnswerSubmissionMode) => void
  onTheme: (theme: Theme) => void
}) {
  const [section, setSection] = useState<'practice' | 'appearance'>('practice')
  const [version, setVersion] = useState('')
  useEffect(() => {
    if (isAndroid) void AndroidApp.getInfo().then(info => setVersion(info.version))
  }, [])
  return <section className="preferences-page">
    <header>
      <button className="text-button" onClick={onBack}>← {backLabel}</button>
      <h1>全局设置</h1>{version && <small>QuizNest {version}</small>}
    </header>
    <nav className="preferences-nav" aria-label="设置分类">
      <button aria-current={section === 'practice' ? 'page' : undefined} onClick={() => setSection('practice')}>
        <WorkspaceIcon name="settings" />答题偏好
      </button>
      <button aria-current={section === 'appearance' ? 'page' : undefined} onClick={() => setSection('appearance')}>
        <WorkspaceIcon name="sun" />外观
      </button>
    </nav>
    {section === 'practice' ? <fieldset disabled={locked}>
      <legend>答案提交方式</legend>
      <p>应用于所有题库的练习和错题复习。</p>
      <div className="preference-choices">
        {(Object.keys(submissionLabels) as AnswerSubmissionMode[]).map(value => <label key={value}>
          <span><strong>{submissionLabels[value]}</strong><small>{descriptions[value]}</small></span>
          <input type="radio" name="submission" checked={mode === value} onChange={() => onMode(value)} />
        </label>)}
      </div>
      {(mode === 'double' || mode === 'triple') && <p>连续点按间隔为 0.5 秒，切换选项后重新计数。也可以按 Enter 提交。</p>}
    </fieldset> : <fieldset disabled={locked}>
      <legend>界面主题</legend>
      <div className="theme-choices">
        {(['light', 'dark'] as const).map(value => <label key={value}>
          <span aria-hidden="true" className={'theme-sample ' + value}><i /><b /></span>
          <span><input type="radio" name="theme" checked={theme === value} onChange={() => onTheme(value)} /> {value === 'light' ? '浅色' : '深色'}</span>
        </label>)}
      </div>
    </fieldset>}
  </section>
}
