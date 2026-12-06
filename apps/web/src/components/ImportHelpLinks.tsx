import { useState } from 'react'
import { createPortal } from 'react-dom'
import { isAndroid, saveJsonDocument } from '../utils/saveDocument'
import { Modal } from './Modal'

export function ImportHelpLinks() {
  const [guide, setGuide] = useState(false)
  const [error, setError] = useState('')
  return <>
    <a href="/samples/example.json" download onClick={async event => {
      if (!isAndroid) return
      event.preventDefault()
      setError('')
      try {
        const response = await fetch('/samples/example.json')
        if (!response.ok) throw new Error('无法读取内置示例')
        await saveJsonDocument('QuizNest-example', await response.json())
      } catch (err) {
        setError(err instanceof Error ? err.message : '无法保存示例')
      }
    }}>下载示例题库</a>
    <span> · </span>
    <a href="/import-guide.html" target="_blank" rel="noreferrer" onClick={event => {
      if (isAndroid) { event.preventDefault(); setGuide(true) }
    }}>AI 转换提示词与格式说明 ↗</a>
    {error && <span role="status">{error}</span>}
    {guide && createPortal(<Modal title="导入说明" onClose={() => setGuide(false)}>
      <iframe title="题库格式说明" src="/import-guide.html" style={{ width: '100%', height: '65vh', border: 0 }} />
    </Modal>, document.body)}
  </>
}
