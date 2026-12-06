import { lanTransfer } from './lanTransfer.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    lanTransfer(),
    {
      name: 'quiznest-service-check',
      configureServer(server) {
        const root = realpathSync(fileURLToPath(new URL('.', import.meta.url)))
        server.middlewares.use(
          '/__quiznest/service',
          (request, response, next) => {
            if (request.method !== 'GET') return next()
            response.setHeader(
              'Content-Type',
              'application/json; charset=utf-8',
            )
            response.setHeader('Cache-Control', 'no-store')
            response.end(JSON.stringify({ app: 'quiznest', root }))
          },
        )
      },
    },
  ],
})
