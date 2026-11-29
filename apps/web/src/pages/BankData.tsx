import { useState } from 'react'
import type { QuestionBank } from '../types/quiz'
export function BankData({
  bank,
  locked,
  onRename,
  onExport,
  onDelete,
  onReset,
  onClearMistakes,
  onClearProgress,
}: {
  bank: QuestionBank
  locked: boolean
  onRename: (name: string) => void
  onExport: () => void
  onDelete: () => void
  onReset: () => void
  onClearMistakes: () => void
  onClearProgress: () => void
}) {
  const [name, setName] = useState(bank.name)
  return (
    <div>
      <aside className="bank-settings">
        <h2>题库设置</h2>
        <form
          className="rename-form"
          onSubmit={(event) => {
            event.preventDefault()
            if (name.trim()) onRename(name.trim())
          }}
        >
          <label htmlFor="bank-name">名称</label>
          <input
            id="bank-name"
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
          />
          <button
            type="submit"
            className="secondary-button"
            disabled={locked || !name.trim() || name.trim() === bank.name}
          >
            保存名称
          </button>
        </form>
        <div className="bank-setting-group">
          <h3>题库文件</h3>
          <p>题目内容通过 JSON 文件维护。</p>
          <button type="button" className="secondary-button" onClick={onExport}>
            导出题库
          </button>
        </div>
        <div className="bank-setting-group">
          <h3>学习记录</h3>
          <p>以下操作仅影响当前题库。</p>
          <button
            type="button"
            className="text-button"
            disabled={locked}
            onClick={onReset}
          >
            重置作答记录
          </button>
          <button
            type="button"
            className="text-button"
            disabled={locked}
            onClick={onClearMistakes}
          >
            清空错题
          </button>
          <button
            type="button"
            className="text-button"
            disabled={locked}
            onClick={onClearProgress}
          >
            清空全部学习数据
          </button>
        </div>
        <div className="bank-setting-group">
          <h3>删除题库</h3>
          <p>删除题目及全部学习记录。</p>
          <button
            type="button"
            className="danger-button"
            disabled={locked}
            onClick={onDelete}
          >
            删除这个题库
          </button>
        </div>
      </aside>
    </div>
  )
}
