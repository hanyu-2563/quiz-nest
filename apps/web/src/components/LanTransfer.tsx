import { useEffect, useRef, useState } from 'react'
import { Modal } from './Modal'
import { isAndroid } from '../utils/saveDocument'
import { backupText, peerRequest } from '../utils/lanTransfer'
import { parseBackup, type LocalDataV3 } from '../utils/localData'

async function control(data: object) {
  const res = await fetch('/__quiznest/transfer', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)})
  if (!res.headers.get('content-type')?.includes('application/json')) throw Error('请用电脑上的 start.bat 打开 QuizNest')
  const result = await res.json()
  if (!res.ok) throw Error(String(result))
  return result
}

export function LanTransfer({data, locked, onPreview, onClose}: {
  data: LocalDataV3; locked: boolean; onPreview: (data: LocalDataV3) => void; onClose: () => void
}) {
  const [address,setAddress] = useState('')
  const [addresses,setAddresses] = useState<string[]>([])
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const session = useRef<{owner:string; sending:boolean} | null>(null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (session.current) void control({action:'close',owner:session.current.owner}).catch(() => {})
    }
  }, [])
  async function run(action: () => Promise<void>) {
    setBusy(true); setMessage('')
    try { await action() }
    catch (error) { setMessage(error instanceof Error ? error.message : '连接失败，请检查同一 Wi-Fi、地址和防火墙') }
    finally { setBusy(false) }
  }
  async function start(sending: boolean) {
    const result = await control({action:'start',direction:sending?'send':'receive',packet:sending?backupText(data):null})
    if (!mounted.current) { await control({action:'close',owner:result.owner}); return }
    session.current = {owner:result.owner,sending}
    setAddresses(result.addresses)
  }
  async function check() {
    const current = session.current!
    const result = await control({action:'read',owner:current.owner})
    if (result.packet) {
      const received = parseBackup(result.packet)
      if (mounted.current) onPreview(received)
    } else setMessage(current.sending ? (result.delivered?'手机已获取备份':'等待手机获取备份') : '等待手机发送备份')
  }
  async function connect(sending: boolean) {
    const result = await peerRequest(address.trim(),sending ? {action:'put',packet:backupText(data)} : {action:'get'})
    if (sending) setMessage('已发送，请在电脑点击「检查传输」')
    else {
      const received = parseBackup(result.packet)
      if (mounted.current) onPreview(received)
    }
  }
  return <Modal title="局域网传输" onClose={onClose}>
    <p>手机与电脑连接同一 Wi-Fi。接收方预览并确认后，完整备份将替换其本地学习数据。</p>
    {isAndroid ? <>
      <label>电脑地址<input placeholder="192.168.1.2:端口" autoCapitalize="none" value={address} onChange={e=>setAddress(e.target.value)} /></label>
      <div className="modal-actions">
        <button disabled={busy} onClick={()=>run(()=>connect(false))}>从电脑接收</button>
        <button disabled={locked || busy} onClick={()=>run(()=>connect(true))}>发送到电脑</button>
      </div>
    </> : addresses.length > 0 ? <>
      <p>在手机端输入电脑的 Wi-Fi 地址。传输开放五分钟，关闭弹窗可提前结束。</p>
      <p>电脑地址 {addresses.join(' / ')}</p>
      <button disabled={busy} onClick={()=>run(check)}>检查传输</button>
    </> : <div className="modal-actions">
      <button disabled={locked || busy} onClick={()=>run(()=>start(true))}>发送到手机</button>
      <button disabled={busy} onClick={()=>run(()=>start(false))}>从手机接收</button>
    </div>}
    {message && <p role="status">{message}</p>}
  </Modal>
}
