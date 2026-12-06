import { App as AndroidApp } from '@capacitor/app'
import { isAndroid, saveJsonDocument } from './utils/saveDocument'
import { GlobalSettings } from './pages/GlobalSettings'
import { useEffect, useMemo, useState } from 'react'
import './App.css'
import './workspace.css'
import { WorkspaceShell } from './components/WorkspaceShell'
import {
  BankWorkspace,
  type WorkspaceSection,
} from './components/BankWorkspace'
import { FileManager } from './components/FileManager'
import { Modal } from './components/Modal'
import { useLocalStorage } from './hooks/useLocalStorage'
import { BankHome } from './pages/BankHome'
import { BankLobby } from './pages/BankLobby'
import { BankData } from './pages/BankData'
import { LanTransfer } from './components/LanTransfer'
import type { LocalDataV3 } from './utils/localData'
import { LibraryData } from './pages/LibraryData'
import { QuestionCatalog } from './pages/QuestionCatalog'
import type { DifficultyFilter } from './utils/questionFilters'
import { PracticePage } from './pages/PracticePage'
import type {
  AnswerSubmissionMode,
  PracticeSettings,
  Question,
} from './types/quiz'
import {
  abandonPracticeSession,
  countPracticeQuestions,
  createPracticeSession,
  finishPracticeSession,
  getActivePracticeSession,
  getBankStatistics,
  getPracticeQuestions,
  selectPracticeChoice,
  startPracticeSession,
  submitPracticeAnswer,
  undoPracticeAnswer,
} from './utils/practice'
import { defaultPracticeSettings, readRawStorage } from './utils/storage'
import { createBackup, removeBank } from './utils/localData'
import {
  exportQuestionBank,
  instantiateQuestionBank,
  type QuestionBankFile,
} from './utils/questionBank'

type View = 'settings' | 'lobby' | 'library-data' | 'bank-home' | 'mistakes' | 'practice'
type Confirmation = { title: string; message: string; action: () => void }

function App() {
  const { data, setData, clearData, error, locked, retrySave, replaceData } =
    useLocalStorage()
  const [view, setView] = useState<View>('lobby')
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null)
  const [bankSection, setBankSection] =
    useState<Exclude<WorkspaceSection, 'mistakes'>>('practice')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [lanOpen, setLanOpen] = useState(false)
  const [received, setReceived] = useState<LocalDataV3 | null>(null)
  const [fileMode, setFileMode] = useState<'import' | 'restore' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => {
    document.documentElement.dataset.theme = data.theme
  }, [data.theme])
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [view, selectedBankId, bankSection])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])
  const selectedBank = data.banks.find((bank) => bank.id === selectedBankId)
  const selectedQuestions = useMemo(
    () => data.questions.filter((q) => q.bankId === selectedBankId),
    [data.questions, selectedBankId],
  )
  const favorites = new Set(data.annotations.filter(item => item.favorite).map(item => item.questionId))
  const bankAttempts = data.attempts.filter((a) => a.bankId === selectedBankId)
  const bankMistakes = data.mistakes.filter((m) => m.bankId === selectedBankId)
  const activeSession = selectedBank
    ? getActivePracticeSession(data.sessions, selectedBank.id)
    : undefined
  const practiceSettings = {
    ...defaultPracticeSettings,
    ...(selectedBankId ? data.practiceSettings[selectedBankId] : {}),
  }
  function getLobbyItems() {
    return data.banks.map((bank) => ({
      bank,
      statistics: getBankStatistics(
        bank.id, bank.questionCount, data.attempts, data.mistakes,
      ),
      activeSession: getActivePracticeSession(data.sessions, bank.id),
    }))
  }

  function openBank(id: string) {
    setSelectedBankId(id)
    setBankSection('practice')
    setView('bank-home')
  }
  function returnToLobby() {
    setSelectedBankId(null)
    setBankSection('practice')
    setView('lobby')
  }
  function navigateWorkspace(section: WorkspaceSection) {
    if (section === 'mistakes') setView('mistakes')
    else {
      setBankSection(section)
      setView('bank-home')
    }
  }
  function confirm(title: string, message: string, action: () => void) {
    if (!locked) setConfirmation({ title, message, action })
  }
  function updatePracticeSettings(settings: PracticeSettings) {
    if (selectedBank && !locked)
      setData((current) => ({
        ...current,
        practiceSettings: {
          ...current.practiceSettings,
          [selectedBank.id]: settings,
        },
      }))
  }
  function startPractice(settings = practiceSettings, subset?: Question[], startId?: string) {
    if (!selectedBank || locked) return
    const questions = subset ?? getPracticeQuestions(
      selectedQuestions,
      settings,
      bankAttempts,
      bankMistakes,
      favorites,
    )
    if (!questions.length) {
      setNotice('没有匹配的题目，请调整练习范围。')
      return
    }
    const start = () => {
      const session = createPracticeSession(
        selectedBank.id,
        questions,
        settings,
        startId,
      )
      setData((current) => ({
        ...current,
        sessions: startPracticeSession(current.sessions, session),
      }))
      setView('practice')
    }
    if (activeSession)
      confirm(
        '开始新练习？',
        '当前未完成的练习将结束，已提交的作答和错题记录会保留。',
        start,
      )
    else start()
  }
  function startCatalogPractice(result: Question[], startId: string, chapter: string, difficulty: DifficultyFilter) {
    startPractice({ ...defaultPracticeSettings, source: view === 'mistakes' ? 'mistakes' : 'all',
      chapter, difficulty, order: 'sequential' }, result, startId)
  }
  function selectChoice(questionId: string, choiceId: string) {
    if (!activeSession || locked) return
    setData((current) =>
      selectPracticeChoice(current, activeSession.id, questionId, choiceId),
    )
  }
  function submitAnswer(question: Question, choiceId: string) {
    if (!activeSession || locked) return
    setData((current) =>
      submitPracticeAnswer(current, activeSession.id, question.id, choiceId),
    )
  }
  function navigatePractice(index: number) {
    if (activeSession && !locked)
      setData((current) => ({
        ...current,
        sessions: current.sessions.map((s) =>
          s.id === activeSession.id &&
          s.status === 'active' &&
          index >= 0 &&
          index < s.questionIds.length
            ? { ...s, currentIndex: index, updatedAt: new Date().toISOString() }
            : s,
        ),
      }))
  }
  function markMistakeMastered(questionId: string) {
    if (
      !locked &&
      activeSession?.answers[questionId]?.submitted &&
      activeSession.answers[questionId].isCorrect
    )
      setData((current) => ({
        ...current,
        mistakes: current.mistakes.map((m) =>
          m.bankId === selectedBankId && m.questionId === questionId
            ? { ...m, masteredAt: new Date().toISOString() }
            : m,
        ),
      }))
  }
  function finishPractice() {
    if (!activeSession || locked) return
    setData((current) => ({
      ...current,
      sessions: finishPracticeSession(current.sessions, activeSession.id),
    }))
    setBankSection('practice')
    setView('bank-home')
    setNotice('本轮练习已完成，记录已保留。')
  }
  function resetCurrentBankPractice() {
    if (!selectedBank) return
    confirm(
      '重置作答记录？',
      '删除当前题库的累计作答并结束未完成练习。错题与会话历史保留。',
      () =>
        setData((current) => {
          const session = getActivePracticeSession(
            current.sessions,
            selectedBank.id,
          )
          return {
            ...current,
            attempts: current.attempts.filter(
              (a) => a.bankId !== selectedBank.id,
            ),
            mistakes: current.mistakes.map((m) =>
              m.bankId === selectedBank.id
                ? { ...m, latestAttemptId: undefined }
                : m,
            ),
            sessions: session
              ? abandonPracticeSession(current.sessions, session.id)
              : current.sessions,
          }
        }),
    )
  }
  function clearCurrentBankMistakes() {
    if (!selectedBank) return
    confirm(
      '清空错题？',
      '删除当前题库的全部错题记录；正在进行的错题复习也会结束。',
      () =>
        setData((current) => {
          const session = getActivePracticeSession(
            current.sessions,
            selectedBank.id,
          )
          return {
            ...current,
            mistakes: current.mistakes.filter(
              (m) => m.bankId !== selectedBank.id,
            ),
            sessions:
              session?.settings.source === 'mistakes'
                ? abandonPracticeSession(current.sessions, session.id)
                : current.sessions,
          }
        }),
    )
  }
  function clearCurrentBankData() {
    if (!selectedBank) return
    confirm(
      '清空学习数据？',
      `删除“${selectedBank.name}”的作答、收藏、笔记、错题、会话和练习设置，题目内容保留。`,
      () =>
        setData((current) => {
          const cleaned = removeBank(current, selectedBank.id)
          return {
            ...cleaned,
            banks: current.banks,
            questions: current.questions,
          }
        }),
    )
  }
  async function backup() {
    try {
      await saveJsonDocument(
        `QuizNest-${locked ? '原始数据' : '完整备份'}-${new Date().toISOString().slice(0, 10)}`,
        locked ? readRawStorage() : createBackup(data),
      )
      return true
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '无法保存文件，请重试。')
      return false
    }
  }
  function importBank(file: QuestionBankFile) {
    const imported = instantiateQuestionBank(file)
    setData((current) => ({
      ...current,
      banks: [...current.banks, imported.bank],
      questions: [...current.questions, ...imported.questions],
    }))
    openBank(imported.bank.id)
    setNotice(
      `已导入“${imported.bank.name}”，共 ${imported.questions.length} 题。`,
    )
  }
  const [settingsOrigin, setSettingsOrigin] = useState<Exclude<View, 'settings'>>('lobby')
  useEffect(() => {
    if (!isAndroid) return
    const listener = AndroidApp.addListener('backButton', () => {
      const dialog = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1)
      if (dialog) {
        if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
      } else if (view === 'settings') setView(settingsOrigin)
      else if (view === 'practice') {
        setBankSection('practice')
        setView('bank-home')
      } else if (view !== 'lobby') returnToLobby()
      else void AndroidApp.minimizeApp()
    })
    return () => { void listener.then(handle => handle.remove()) }
  }, [view, settingsOrigin])
  function openSettings() {
    if (view === 'settings') return
    setSettingsOrigin(view)
    setView('settings')
  }
  function updateAnswerSubmissionMode(mode: AnswerSubmissionMode) {
    if (!locked)
      setData((current) => ({ ...current, answerSubmissionMode: mode }))
  }

  return (
    <WorkspaceShell
      banks={data.banks}
      sessions={data.sessions}
      selectedBankId={view === 'settings' ? null : selectedBankId}
      answering={view === 'practice'}
      settingsPage={view === 'settings'}
      dataPage={view === 'library-data'}
      theme={data.theme}
      locked={locked}
      onSettings={openSettings}
      onLibrary={returnToLobby}
      onBank={openBank}
      onData={() => {
        setSelectedBankId(null)
        setView('library-data')
      }}
      onTheme={() => setData(current => ({
        ...current,
        theme: current.theme === 'light' ? 'dark' : 'light',
      }))}
    >
      {error && (
        <div className="storage-warning" role="alert">
          <p>{error}</p>
          <div>
            <button
              type="button"
              className="secondary-button"
              onClick={retrySave}
            >
              {locked ? '重新读取' : '重试保存'}
            </button>
            <button type="button" className="secondary-button" onClick={backup}>
              {locked ? '下载原始数据' : '导出完整备份'}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setFileMode('restore')}
            >
              恢复备份
            </button>
          </div>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button
            type="button"
            aria-label="关闭提示"
            onClick={() => setNotice(null)}
          >
            ×
          </button>
        </div>
      )}
      <main
        className={`app-content ${selectedBank && view !== 'lobby' ? 'workspace-content' : ''}`}
      >
        {view === 'lobby' && (
          <BankLobby
            items={getLobbyItems()}
            locked={locked}
            onSelectBank={openBank}
            onContinuePractice={(id) => {
              setSelectedBankId(id)
              setView('practice')
            }}
            onImport={() => setFileMode('import')}
          />
        )}
        {view === 'settings' && <GlobalSettings
          mode={data.answerSubmissionMode} theme={data.theme} locked={locked}
          backLabel={selectedBank?.name ?? (settingsOrigin === 'library-data' ? '数据管理' : '我的题库')}
          onBack={() => setView(settingsOrigin)} onMode={updateAnswerSubmissionMode}
          onTheme={theme => setData(current => ({ ...current, theme }))}
        />}
        {view === 'library-data' && (
          <LibraryData
            onTransfer={() => setLanOpen(true)}
            bankCount={data.banks.length}
            questionCount={data.questions.length}
            locked={locked}
            onBackup={backup}
            onRestore={() => setFileMode('restore')}
            onClear={() =>
              confirm(
                '清空全部本地数据？',
                '全部题库、题目、学习记录和外观设置将被删除。请先下载完整备份。',
                () => {
                  if (clearData()) {
                    returnToLobby()
                    setNotice('全部数据已清空，可以导入新的题库。')
                  }
                },
              )
            }
          />
        )}
        {selectedBank &&
          view !== 'lobby' &&
          view !== 'settings' && view !== 'library-data' && (
            <BankWorkspace
              bank={selectedBank}
              activeSection={
                view === 'mistakes'
                  ? 'mistakes'
                  : view === 'practice'
                    ? 'practice'
                    : bankSection
              }
              answering={view === 'practice'}
              onBack={returnToLobby}
              onNavigate={navigateWorkspace}
              onExitPractice={() => {
                setBankSection('practice')
                setView('bank-home')
              }}
            >
              {view === 'bank-home' &&
                (bankSection === 'catalog' ? (
                  <QuestionCatalog key={selectedBank.id} questions={selectedQuestions} onStart={startCatalogPractice} />
                ) : bankSection === 'data' ? (
                  <BankData
                    key={selectedBank.id}
                    bank={selectedBank}
                    locked={locked}
                    onRename={(name) => {
                      setData((current) => ({
                        ...current,
                        banks: current.banks.map((b) =>
                          b.id === selectedBank.id
                            ? {
                                ...b,
                                name,
                                updatedAt: new Date().toISOString(),
                              }
                            : b,
                        ),
                      }))
                      setNotice('题库名称已更新。')
                    }}
                    onExport={() =>
                      saveJsonDocument(
                        selectedBank.name,
                        exportQuestionBank(selectedBank, data.questions),
                      ).catch(error => setNotice(error instanceof Error ? error.message : '无法保存文件'))
                    }
                    onDelete={() =>
                      confirm(
                        '删除这个题库？',
                        `“${selectedBank.name}”的题目与全部学习记录将被删除，其他题库不受影响。`,
                        () => {
                          setData((current) =>
                            removeBank(current, selectedBank.id),
                          )
                          returnToLobby()
                          setNotice('题库已删除。')
                        },
                      )
                    }
                    onReset={resetCurrentBankPractice}
                    onClearMistakes={clearCurrentBankMistakes}
                    onClearProgress={clearCurrentBankData}
                  />
                ) : (
                  <BankHome
                    key={selectedBank.id}
                    questions={selectedQuestions}
                    statistics={getBankStatistics(
                      selectedBank.id, selectedQuestions.length, bankAttempts, bankMistakes,
                    )}
                    settings={practiceSettings}
                    availableQuestionCount={countPracticeQuestions(
                      selectedQuestions, practiceSettings, bankAttempts, bankMistakes, favorites,
                    )}
                    activeSession={activeSession}
                    submissionMode={data.answerSubmissionMode}
                    onSettingsChange={updatePracticeSettings}
                    onOpenSettings={openSettings}
                    onStartPractice={() => startPractice()}
                    onContinuePractice={() => setView('practice')}
                    onOpenMistakes={() => navigateWorkspace('mistakes')}
                  />
                ))}
              {view === 'mistakes' && (
                <QuestionCatalog key={selectedBank.id} questions={selectedQuestions}
                  mistakes={bankMistakes} onStart={startCatalogPractice}
                />
              )}
              {view === 'practice' && activeSession && (
                <PracticePage
                  key={activeSession.id}
                  bank={selectedBank}
                  bankQuestions={selectedQuestions}
                  annotations={data.annotations}
                  onAnnotate={(questionId, changes) => {
                    if (locked) return
                    setData(current => {
                      const prior = current.annotations.find(item => item.questionId === questionId)
                      const updated = { questionId, favorite: false, note: '', ...prior, ...changes }
                      const annotations = current.annotations.filter(item => item.questionId !== questionId)
                      if (updated.favorite || updated.note) annotations.push(updated)
                      return { ...current, annotations }
                    })
                  }}
                  session={activeSession}
                  mistakes={bankMistakes}
                  submissionMode={data.answerSubmissionMode}
                  onSelectChoice={selectChoice}
                  onSubmitAnswer={submitAnswer}
                  onUndoAnswer={(id, previousMistake) => {
                    if (!locked) setData(current => undoPracticeAnswer(current, activeSession.id, id, previousMistake))
                  }}
                  onNavigate={navigatePractice}
                  onFinish={finishPractice}
                  onMarkMastered={markMistakeMastered}
                />
              )}
            </BankWorkspace>
          )}
      </main>
      {confirmation && (
        <Modal title={confirmation.title} onClose={() => setConfirmation(null)}>
          <p>{confirmation.message}</p>
          <div className="modal-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setConfirmation(null)}
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                confirmation.action()
                setConfirmation(null)
              }}
            >
              确认
            </button>
          </div>
        </Modal>
      )}
      {lanOpen && <LanTransfer data={data} locked={locked} onClose={() => setLanOpen(false)}
        onPreview={incoming => { setReceived(incoming); setLanOpen(false); setFileMode('restore') }} />}
      {fileMode && (
        <FileManager
          mode={fileMode}
          locked={locked}
          incoming={received}
          onClose={() => { setReceived(null); setFileMode(null) }}
          onImport={importBank}
          onBackup={backup}
          onRestore={(next) => {
            if (!replaceData(next)) return false
            returnToLobby()
            setNotice('完整备份已恢复。')
            return true
          }}
        />
      )}
    </WorkspaceShell>
  )
}
export default App
