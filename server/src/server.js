import { createApp } from './app.js'
import { ensureReady } from './ready.js'

const seeded = await ensureReady()
if (seeded) console.log('seeded empty database', seeded)

const port = Number(process.env.PORT) || 3000
const app = createApp()
const server = app.listen(port, () => {
  console.log(`HammyGuide API http://localhost:${port}`)
})

async function shutdown() {
  server.close()
  const { disconnectDb } = await import('./db.js')
  await disconnectDb()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
