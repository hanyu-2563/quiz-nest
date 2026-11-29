import { useState } from 'react'
import { Modal } from './Modal'
import { parseQuestionBank, type QuestionBankFile } from '../utils/questionBank'
import { parseBackup, type LocalDataV3 } from '../utils/localData'

export function FileManager({
  mode,
  onClose,
  onImport,
  onRestore,
  onBackup,
  locked,
}: {
  mode: 'import' | 'restore'
  onClose: () => void
  onImport: (file: QuestionBankFile) => void
  onRestore: (data: LocalDataV3) => boolean
  onBackup: () => boolean
  locked: boolean
}) {
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<QuestionBankFile | LocalDataV3 | null>(
    null,
  )
  const [fileName, setFileName] = useState('')
  const [backedUp, setBackedUp] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const restore = mode === 'restore'
  return (
    <Modal title={restore ? '恢复完整备份' : '导入题库'} onClose={onClose}>
      <p className="muted">
        {restore
          ? '恢复会替换当前浏览器中的全部题库、学习记录和设置。'
          : '选择 QuizNest JSON 题库文件。每次导入都会创建独立副本。'}
      </p>
      <label className="file-drop">
        <span className="file-icon" aria-hidden="true">
          ↑
        </span>
        <strong>{fileName || '选择 JSON 文件'}</strong>
        <span>单个文件不超过 10 MB</span>
        <input
          type="file"
          accept=".json,application/json"
          aria-label={restore ? '选择完整备份文件' : '选择题库 JSON 文件'}
          disabled={loading || (locked && !restore)}
          onChange={async (event) => {
            const file = event.target.files?.[0]
            setPreview(null)
            setError(null)
            setBackedUp(false)
            setDownloaded(false)
            if (!file) return
            setFileName(file.name)
            if (file.size > 10 * 1024 * 1024) {
              setError('文件超过 10 MB，请拆分题库后重试。')
              return
            }
            setLoading(true)
            try {
              const raw = await file.text()
              setPreview(restore ? parseBackup(raw) : parseQuestionBank(raw))
            } catch (err) {
              setError(err instanceof Error ? err.message : '无法读取文件。')
            } finally {
              setLoading(false)
            }
          }}
        />
      </label>
      {!restore && (
        <p className="file-help">
          <a href="/samples/example.json" download>
            下载示例题库
          </a>
          <span> · </span>
          <a href="/import-guide.html" target="_blank" rel="noreferrer">
            AI 转换提示词与格式说明 ↗
          </a>
        </p>
      )}
      {loading && <p role="status">正在校验文件…</p>}
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      {locked && !restore && (
        <p className="inline-error">
          本地数据读取异常，请先下载原始数据并恢复有效备份。
        </p>
      )}
      {preview && (
        <section className="file-preview">
          <span className="status-badge mastered">校验通过</span>
          <h3>
            {'bank' in preview
              ? preview.bank.name
              : `${preview.banks.length} 个题库`}
          </h3>
          <p>
            {preview.questions.length} 道单选题
            {'attempts' in preview
              ? ` · ${preview.attempts.length} 次作答 · ${preview.mistakes.length} 道错题记录`
              : ''}
          </p>
          {'bank' in preview && (
            <p className="muted">{preview.bank.description}</p>
          )}
        </section>
      )}
      {restore && preview && (
        <div className="backup-step">
          <p>
            先下载{locked ? '当前原始数据' : '当前完整备份'}
            ，保存成功后再执行替换。
          </p>
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              if (onBackup()) setDownloaded(true)
            }}
          >
            {downloaded ? '重新下载当前备份' : '下载当前备份'}
          </button>
          {downloaded && (
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={backedUp}
                onChange={(event) => setBackedUp(event.target.checked)}
              />
              我已确认当前备份文件保存成功
            </label>
          )}
        </div>
      )}
      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          取消
        </button>
        <button
          type="button"
          disabled={!preview || loading || (restore ? !backedUp : locked)}
          onClick={() => {
            if (!preview) return
            if ('bank' in preview) {
              onImport(preview)
              onClose()
            } else if (onRestore(preview)) onClose()
            else setError('恢复失败：无法保存到浏览器。当前数据未被替换。')
          }}
        >
          {restore ? '替换并恢复' : '导入这个题库'}
        </button>
      </div>
    </Modal>
  )
}
