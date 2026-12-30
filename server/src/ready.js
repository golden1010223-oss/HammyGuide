import { seedIfEmpty } from '../seed/seed.js'
import { connectDb } from './db.js'

export function ensureReady() {
  if (globalThis.__hammyReady) return globalThis.__hammyReady
  globalThis.__hammyReady = (async () => {
    await connectDb()
    return seedIfEmpty()
  })().catch((error) => {
    globalThis.__hammyReady = null
    throw error
  })
  return globalThis.__hammyReady
}
