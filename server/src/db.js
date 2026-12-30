import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import mongoose from 'mongoose'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
// Never import live database settings into an isolated test run.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.join(root, '.env') })
  dotenv.config({ path: path.join(root, 'server', '.env') })
}

let memory = null

function slot() {
  if (!globalThis.__hammyMongo) globalThis.__hammyMongo = { conn: null, promise: null }
  return globalThis.__hammyMongo
}

async function openConnection() {
  if (process.env.NODE_ENV !== 'test' && process.env.MONGODB_URI) {
    await mongoose.connect(process.env.MONGODB_URI, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 15000,
    })
    return mongoose.connection
  }
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
    const error = new Error('正式環境需要設定 MONGODB_URI（MongoDB Atlas 連線字串）。')
    error.status = 500
    throw error
  }
  const specifier = 'mongodb-memory-server'
  const { MongoMemoryServer } = await import(specifier)
  memory = await MongoMemoryServer.create()
  await mongoose.connect(memory.getUri())
  return mongoose.connection
}

export async function connectDb() {
  if (mongoose.connection.readyState === 1) {
    slot().conn = mongoose.connection
    return mongoose.connection
  }
  const cached = slot()
  if (!cached.promise) {
    cached.promise = openConnection().then((connection) => {
      cached.conn = connection
      return connection
    }).catch((error) => {
      cached.promise = null
      cached.conn = null
      throw error
    })
  }
  return cached.promise
}

export async function disconnectDb() {
  const cached = slot()
  cached.conn = null
  cached.promise = null
  globalThis.__hammyReady = null
  await mongoose.disconnect()
  if (memory) {
    await memory.stop()
    memory = null
  }
}
