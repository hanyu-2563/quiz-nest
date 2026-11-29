import { realpathSync } from 'node:fs'
import { createConnection } from 'node:net'
import { fileURLToPath } from 'node:url'

const url = 'http://localhost:5173'
const root = realpathSync(
  fileURLToPath(new URL('../apps/web', import.meta.url)),
)

const occupied = await new Promise((resolve) => {
  const socket = createConnection({ host: 'localhost', port: 5173 })
  const finish = (result) => {
    socket.destroy()
    resolve(result)
  }
  socket.setTimeout(1500)
  socket.once('connect', () => finish(true))
  socket.once('error', (error) => finish(error.code !== 'ECONNREFUSED'))
  socket.once('timeout', () => finish(true))
})

// Exit 2: start a new server; exit 0: reuse this project's server; exit 1: stop.
if (!occupied) process.exit(2)

let sameProject = false
try {
  const response = await fetch(`${url}/__quiznest/service`, {
    signal: AbortSignal.timeout(2000),
    redirect: 'error',
  })
  if (response.ok) {
    const service = await response.json()
    sameProject = service.app === 'quiznest' && service.root === root
  }
} catch {
  // A non-HTTP service or another project must not be stopped or reused.
}

if (!sameProject) {
  console.error(
    '[QuizNest] Port 5173 is occupied by another or unrecognized service.',
  )
  console.error('[QuizNest] Close that service, then run start.bat again.')
  process.exit(1)
}

console.log(`[QuizNest] This project is already running at ${url}`)
console.log(
  '[QuizNest] Opening the existing service. No second server is needed.',
)
