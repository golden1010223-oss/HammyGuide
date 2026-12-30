import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { User } from './models.js'

// Server-only bootstrap. Leave unset when the database already has an owner.
const owner = 'sacn0223'
export function builtinAdmins() {
  const legacy = String(process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase() || 'admin'
  const rows = [{account:owner,password:process.env.OWNER_ADMIN_PASSWORD}]
  if (legacy !== owner) rows.push({account:legacy,password:process.env.ADMIN_PASSWORD})
  if (!rows.some(r=>r.account==='admin')) rows.push({account:'admin'})
  return rows
}

export function isBuiltinAdminAccount(account) {
  const key = String(account || '').trim().toLowerCase()
  return builtinAdmins().some((row) => row.account === key)
}

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 32).toString('hex') }
}

export function passwordOk(password, salt, hash) {
  const given = scryptSync(password, salt, 32)
  const saved = Buffer.from(String(hash || ''), 'hex')
  return given.length === saved.length && timingSafeEqual(given, saved)
}

export function roleOf(user) {
  return user?.role === 'admin' ? 'admin' : 'member'
}

async function ensureOne(account, password) {
  let user = await User.findOne({ account })
  if (!user) {
    const { salt, hash } = hashPassword(password)
    return User.create({ account, salt, passwordHash: hash, role: 'admin' })
  }
  // Never elevate an existing member or reset an existing password at login.
  return user
}

export async function ensureAdmin() {
  let primary = null
  for (const row of builtinAdmins()) {
    if (!row.password || row.password.length < 12) continue
    const user = await ensureOne(row.account, row.password)
    if (row.account === owner) primary = user
  }
  return primary
}
