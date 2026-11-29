import { useRef, useState, type SetStateAction } from 'react'
import {
  createDefaultLocalData,
  loadStorageState,
  saveLocalData,
  type QuizNestLocalData,
} from '../utils/storage'

export function useLocalStorage() {
  const [initial] = useState(loadStorageState)
  const [data, setState] = useState(initial.data)
  const [error, setError] = useState(initial.error)
  const [locked, setLocked] = useState(initial.locked)
  const currentData = useRef(initial.data)
  function setData(update: SetStateAction<QuizNestLocalData>) {
    if (locked) return
    const next =
      typeof update === 'function' ? update(currentData.current) : update
    if (next === currentData.current) return
    currentData.current = next
    setState(next)
    setError(
      saveLocalData(next)
        ? null
        : '保存失败，当前修改仅保留在内存中。请重试或导出完整备份后再关闭页面。',
    )
  }
  function retrySave() {
    if (locked) {
      window.location.reload()
      return
    }
    if (saveLocalData(currentData.current)) setError(null)
    else setError('仍无法保存。请检查浏览器存储空间或权限，并导出完整备份。')
  }
  function replaceData(next: QuizNestLocalData) {
    if (!saveLocalData(next)) {
      setError('恢复未完成：无法写入浏览器存储，当前数据已保留。')
      return false
    }
    currentData.current = next
    setState(next)
    setLocked(false)
    setError(null)
    return true
  }
  function clearData() {
    return replaceData({
      ...createDefaultLocalData(),
      banks: [],
      questions: [],
    })
  }
  return { data, setData, clearData, error, locked, retrySave, replaceData }
}
