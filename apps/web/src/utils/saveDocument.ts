import { Capacitor, registerPlugin } from '@capacitor/core'

export const isAndroid = Capacitor.getPlatform() === 'android'
const documents = registerPlugin<{
  save(options: { name: string; text: string }): Promise<void>
}>('QuizNestDocuments')

export async function saveJsonDocument(name: string, value: unknown) {
  const filename = name.replace(/[<>:"/\\|?*]/g, '-') + '.json'
  const text = JSON.stringify(value, null, 2)
  if (isAndroid) {
    await documents.save({ name: filename, text })
    return
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
