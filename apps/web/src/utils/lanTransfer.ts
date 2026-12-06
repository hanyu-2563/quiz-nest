import { CapacitorHttp } from '@capacitor/core'
import { createBackup, type LocalDataV3 } from './localData'

export function backupText(data: LocalDataV3) {
  const text = JSON.stringify(createBackup(data))
  if (new TextEncoder().encode(text).length > 16 * 1024 * 1024) throw Error('备份超过 16 MB，请使用文件迁移')
  return text
}

export async function peerRequest(address: string, data: {action: string; packet?: string}) {
  if (!/^(10\.\d+|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+:\d+$/.test(address)) throw Error('请输入电脑显示的 IPv4 地址和端口')
  const url = new URL('http://' + address)
  if (url.host !== address || !url.port) throw Error('地址格式错误')
  const response = await CapacitorHttp.post({url: url.origin + '/backup', headers: {
    'Content-Type':'application/json',
  }, data, disableRedirects:true, connectTimeout:6000, readTimeout:30000})
  if (response.status !== 200) throw Error(typeof response.data === 'string' ? response.data : '连接失败，请检查电脑地址')
  return response.data
}
