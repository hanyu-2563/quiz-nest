import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { networkInterfaces } from 'node:os'
import { randomBytes } from 'node:crypto'
import type { Plugin } from 'vite'

const limit = 34 * 1024 * 1024
const loopback = (ip = '') => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip)
const privateIp = (ip: string) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
async function body(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw Error('传输超过大小限制')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString())
}
function reply(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(value))
}
function payload(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && Buffer.byteLength(value) <= 16 * 1024 * 1024
}

export function lanTransfer(): Plugin {
  return { name: 'quiznest-lan-transfer', configureServer(vite) {
    let active: { owner: string; close: () => void; read: () => unknown } | undefined
    let starting = false
    vite.httpServer?.once('close', () => active?.close())
    vite.middlewares.use('/__quiznest/transfer', async (req, res) => {
      const host = req.headers.host ?? ''
      if (req.method !== 'POST' || !loopback(req.socket.remoteAddress) ||
          !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
          req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json') {
        reply(res, 403, '请从本机 QuizNest 打开'); return
      }
      try {
        const msg = await body(req)
        if (msg.action !== 'start') {
          if (!active || msg.owner !== active.owner) { reply(res, 410, '传输已结束'); return }
          if (msg.action === 'close') { active.close(); reply(res, 200, {}); return }
          reply(res, 200, active.read()); return
        }
        if (starting || active) { reply(res, 409, '已有传输，请关闭或等待五分钟'); return }
        const outgoing = msg.direction === 'send'
        if (!['send','receive'].includes(msg.direction) ||
            (outgoing && !payload(msg.packet))) { reply(res, 400, '无效的传输'); return }
        const addresses = Object.values(networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && privateIp(i.address)).map(i => i!.address)
        if (!addresses.length) { reply(res, 400, '未找到局域网 IPv4 地址，请检查网络'); return }
        let packet: string | null = outgoing ? msg.packet : null
        let delivered = false
        const owner = randomBytes(24).toString('hex')
        const server = createServer({requestTimeout: 30000, headersTimeout: 10000}, async (peer, response) => {
          if (peer.url !== '/backup' || peer.method !== 'POST') {
            reply(response, 403, '传输地址或请求方式不正确'); return
          }
          try {
            const request = await body(peer)
            if (outgoing && request.action === 'get') {
              delivered = true; reply(response, 200, {packet}); return
            }
            if (!outgoing && request.action === 'put' && payload(request.packet) && (!packet || packet === request.packet)) {
              packet = request.packet; reply(response, 200, {}); return
            }
            reply(response, 409, '请核对两端的传输方向，或重新开启传输')
          } catch { reply(response, 400, '无法读取传输内容') }
        })
        starting = true
        try {
          await new Promise<void>((resolve,reject) => {
            server.once('error', reject)
            server.listen(0, '0.0.0.0', () => {server.removeListener('error', reject); resolve()})
          })
          const close = () => { clearTimeout(timer); server.close(); server.closeAllConnections(); active = undefined }
          const timer = setTimeout(close, 300000)
          active = {owner, close, read: () => ({packet: outgoing ? null : packet, delivered})}
          const address = server.address()
          const port = typeof address === 'object' && address?.port
          reply(res, 200, {owner, addresses: addresses.map(ip => ip + ':' + port)})
        } finally { starting = false }
      } catch { reply(res, 400, '无法开启或读取传输，请检查网络及备份大小') }
    })
  }}
}
