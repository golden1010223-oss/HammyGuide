import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import { z } from 'zod'
import { validLayout } from '../../shared/habitat/bounds.js'
import { evaluateLayout } from '../../shared/habitat/evaluate.js'
import { evaluateHealth } from '../../shared/health/engine.js'
import { activities, decide, enabled } from './companion.js'
import { answerQuestion } from './ai.js'
import { expandCodes, fail, send, sourceMap, escapeRegex } from './http.js'
import { randomBytes } from 'node:crypto'
import { ensureAdmin, hashPassword, isBuiltinAdminAccount, passwordOk, roleOf } from './admin.js'
import { Article, Clinic, Food, HealthRule, Layout, Pet, Product, Source, Species, User } from './models.js'
import { ensureReady } from './ready.js'

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist')

function limiter(limit) {
  return rateLimit({
    windowMs: 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
  })
}

function asyncRoute(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
}

import {cleanName} from '../../shared/habitat/routine.js'
const layoutSchema = z.object({
  name: z.string().max(80).optional(),
  species: z.string().min(1),
  cage: z.object({
    lengthCm: z.number().gt(0).max(400),
    widthCm: z.number().gt(0).max(400),
    heightCm: z.number().gt(0).max(400),
    beddingDepthCm: z.number().min(0).max(200),
    woodDepthCm:z.number().min(0).max(200).optional(),
    paperDepthCm:z.number().min(0).max(200).optional(),
    woodPercent: z.number().min(20).max(75).optional(),
    paperPellets: z.boolean().optional(),
    paperColor: z.enum(['fluff','pastel']).optional(),
    cageType: z.enum(['glass', 'bin', 'box']).optional(),
  }),
  items: z.array(z.object({
    uid: z.string().min(1).max(40),
    type: z.string().min(1).max(40),
    layer: z.enum(['object', 'zone']).optional(),
    xCm: z.number().min(-50).max(500),
    yCm: z.number().min(-50).max(500),
    wCm: z.number().positive().max(400),
    dCm: z.number().positive().max(400),
    hCm: z.number().min(0).max(400).optional(),
    rotationDeg: z.number().min(-360).max(360).optional(),
    props: z.record(z.any()).optional(),
  })).max(40),
})

const healthSchema = z.object({
  species: z.string().optional(),
  newEnvironment: z.boolean().optional(),
  dietChange: z.boolean().optional(),
  coldEnvironment: z.boolean().optional(),
  activity: z.enum(['normal', 'low', 'lethargic']).optional(),
  appetite: z.enum(['normal', 'reduced', 'none']).optional(),
  drinking: z.string().max(40).optional(),
  stool: z.enum(['normal', 'soft', 'watery', 'wetTail']).optional(),
  weight: z.enum(['stable', 'loss', 'gain', 'unknown']).optional(),
  breathing: z.enum(['normal', 'noisy', 'difficulty', 'openMouth']).optional(),
  signs: z.array(z.string().max(40)).max(20).optional(),
  notes: z.string().max(500).optional(),
}).passthrough()

async function evaluateBody(body) {
  const parsed = layoutSchema.parse(body)
  if(!validLayout(parsed.cage,parsed.items))throw Object.assign(new Error('用品超出籠子或高度不符'),{status:400})
  const species = await Species.findOne({ slug: parsed.species }).lean()
  if (!species) {
    const error = new Error('找不到這個品種')
    error.status = 400
    throw error
  }
  const evaluation = evaluateLayout({ cage: parsed.cage, items: parsed.items, species })
  return { parsed, species, evaluation }
}

function restoreRewrittenApiUrl(req, _res, next) {
  const pathOnly = String(req.url || '/').split('?')[0]
  if (pathOnly !== '/api' && pathOnly !== '/api/') return next()
  const header = req.headers['x-forwarded-uri'] || req.headers['x-vercel-original-url'] || req.headers['x-invoke-path'] || req.headers['x-rewrite-url']
  const value = Array.isArray(header) ? header[0] : header
  if (typeof value === 'string' && value.startsWith('/api/')) {
    const query = String(req.url || '').includes('?') ? String(req.url).slice(String(req.url).indexOf('?')) : ''
    req.url = value.includes('?') ? value : `${value}${query}`
  }
  next()
}

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)
  app.use(restoreRewrittenApiUrl)
  if (process.env.VERCEL) {
    app.use((req, res, next) => {
      Promise.resolve(ensureReady()).then(() => next()).catch(next)
    })
  }
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org'],
        connectSrc: ["'self'", 'https://*.tile.openstreetmap.org'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }))
  const origin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((item) => item.trim())
  app.use(cors({ origin }))
  app.use(express.json({ limit: '300kb' }))

  app.get('/api/v1/health', asyncRoute(async (_req, res) => {
    const mongoose = (await import('mongoose')).default
    const db = mongoose.connection.readyState === 1
    send(res, { ok: db, service: 'hammyguide' }, null, db ? 200 : 503)
  }))

  app.get('/api/v1/sources', asyncRoute(async (_req, res) => {
    send(res, await Source.find().sort({ code: 1 }).lean())
  }))

  app.get('/api/v1/stats', asyncRoute(async (_req, res) => {
    const [foods, articles, sources, species, products, clinics] = await Promise.all([
      Food.countDocuments(),
      Article.countDocuments(),
      Source.countDocuments({ verified: true }),
      Species.countDocuments(),
      Product.countDocuments(),
      Clinic.countDocuments(),
    ])
    send(res, { foods, articles, sources, species, products, clinics })
  }))

  app.get('/api/v1/species', asyncRoute(async (_req, res) => {
    send(res, await Species.find().sort({ scientificName: 1 }).lean())
  }))

  app.get('/api/v1/species/:slug', asyncRoute(async (req, res) => {
    const row = await Species.findOne({ slug: req.params.slug }).lean()
    if (!row) return fail(res, 404, '找不到品種', 'NOT_FOUND')
    send(res, row)
  }))

  app.get('/api/v1/articles', asyncRoute(async (req, res) => {
    const filter = {}
    if (req.query.category) filter.category = String(req.query.category)
    if (req.query.q) {
      const re = new RegExp(escapeRegex(req.query.q), 'i')
      filter.$or = [{ title: re }, { summary: re }]
    }
    const sort = req.query.sort === 'views' ? { views: -1, chapter: 1 } : { chapter: 1 }
    const rows = await Article.find(filter).sort(sort).select('-blocks').lean()
    send(res, rows)
  }))

  app.get('/api/v1/articles/:slug', asyncRoute(async (req, res) => {
    const row = await Article.findOne({ slug: req.params.slug }).lean()
    if (!row) return fail(res, 404, '找不到文章', 'NOT_FOUND')
    const map = await sourceMap()
    row.sources = expandCodes([...new Set(row.blocks.flatMap((block) => block.sourceCodes || []))], map)
    send(res, row)
  }))

  app.post('/api/v1/articles/:slug/view', asyncRoute(async (req, res) => {
    const row = await Article.findOneAndUpdate({ slug: req.params.slug }, { $inc: { views: 1 } }, { new: true }).select('slug views')
    if (!row) return fail(res, 404, '找不到文章', 'NOT_FOUND')
    send(res, row)
  }))

  app.get('/api/v1/checklist', asyncRoute(async (_req, res) => {
    const rows = await Article.find().sort({ chapter: 1 }).select('slug title checklistItems').lean()
    const items = rows.flatMap((row) => (row.checklistItems || []).map((item) => ({
      ...item,
      articleSlug: row.slug,
      articleTitle: row.title,
    })))
    send(res, items)
  }))

  app.get('/api/v1/foods', asyncRoute(async (req, res) => {
    const filter = {}
    if (req.query.category) filter.category = { $in: String(req.query.category).split(',') }
    if (req.query.safety) filter.safety = { $in: String(req.query.safety).split(',') }
    if (req.query.q) {
      const re = new RegExp(escapeRegex(req.query.q), 'i')
      filter.$or = [{ 'name.zhTW': re }, { 'name.en': re }, { 'name.aliases': re }]
    }
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(80, Math.max(1, Number(req.query.limit) || 60))
    const rows = await Food.find(filter).lean()
    const species = String(req.query.species || '')
    const withSafety = rows.map((food) => {
      const override = species ? (food.safetyBySpecies || []).find((item) => item.species === species) : null
      return { ...food, displaySafety: override?.safety || food.safety, displayNote: override?.note || '' }
    })
    if (req.query.sort === 'safety') {
      const rank = { avoid: 0, caution: 1, unknown: 2, safe: 3 }
      withSafety.sort((a, b) => rank[a.displaySafety] - rank[b.displaySafety] || a.name.zhTW.localeCompare(b.name.zhTW, 'zh-Hant'))
    } else {
      withSafety.sort((a, b) => a.name.zhTW.localeCompare(b.name.zhTW, 'zh-Hant'))
    }
    const total = withSafety.length
    const data = withSafety.slice((page - 1) * limit, page * limit)
    send(res, data, { page, limit, total })
  }))

  app.get('/api/v1/foods/:slug', asyncRoute(async (req, res) => {
    const food = await Food.findOne({ slug: req.params.slug }).lean()
    if (!food) return fail(res, 404, '找不到這個食物', 'NOT_FOUND')
    const map = await sourceMap()
    food.sources = expandCodes(food.sourceCodes, map)
    send(res, food)
  }))

  app.get('/api/v1/products', asyncRoute(async (req, res) => {
    const filter = {}
    if (req.query.category) filter.category = String(req.query.category)
    const rows = await Product.find(filter).lean()
    const species = String(req.query.species || '')
    const data = species
      ? rows.filter((row) => !row.suitableSpecies?.length || row.suitableSpecies.includes(species))
      : rows
    send(res, data)
  }))

  app.get('/api/v1/products/:slug', asyncRoute(async (req, res) => {
    const row = await Product.findOne({ slug: req.params.slug }).lean()
    if (!row) return fail(res, 404, '找不到這個用品類型', 'NOT_FOUND')
    const map = await sourceMap()
    row.buyingTips = (row.buyingTips || []).map((tip) => ({ ...tip, sources: expandCodes(tip.sourceCodes, map) }))
    send(res, row)
  }))

  app.get('/api/v1/clinics', asyncRoute(async (req, res) => {
    const filter = {}
    if (req.query.county) filter.county = String(req.query.county)
    if (req.query.district) filter.district = String(req.query.district)
    if (req.query.treatsHamsters) filter.treatsHamsters = String(req.query.treatsHamsters)
    if (req.query.exoticService) filter.exoticService = String(req.query.exoticService)
    const rows = await Clinic.find(filter).lean()
    send(res, rows, { total: rows.length, note: rows.length ? null : '尚未收錄經查證的動物醫院' })
  }))

  app.get('/api/v1/health-rules', asyncRoute(async (_req, res) => {
    send(res, await HealthRule.find({ active: true }).sort({ urgency: -1, code: 1 }).lean())
  }))

  app.post('/api/v1/health-check/evaluate', limiter(30), asyncRoute(async (req, res) => {
    const input = healthSchema.parse(req.body || {})
    const rules = await HealthRule.find({ active: true }).lean()
    const result = evaluateHealth(input, rules)
    const map = await sourceMap()
    result.sources = expandCodes(result.sourceCodes, map)
    result.stored = false
    send(res, result)
  }))

  app.post('/api/v1/layouts', limiter(20), asyncRoute(async (req, res) => {
    const { nanoid } = await import('nanoid')
    const { createHash } = await import('node:crypto')
    const { parsed, evaluation } = await evaluateBody(req.body || {})
    const shareId = nanoid(10)
    const editToken = nanoid(24)
    await Layout.create({
      shareId,
      editTokenHash: createHash('sha256').update(editToken).digest('hex'),
      name: parsed.name || '未命名配置',
      species: parsed.species,
      cage: parsed.cage,
      items: parsed.items,
      evaluation,
    })
    send(res, { shareId, editToken, evaluation }, null, 201)
  }))

  app.get('/api/v1/layouts/:shareId', asyncRoute(async (req, res) => {
    const row = await Layout.findOne({ shareId: req.params.shareId }).select('-editTokenHash').lean()
    if (!row) return fail(res, 404, '找不到這個配置', 'NOT_FOUND')
    send(res, row)
  }))

  app.put('/api/v1/layouts/:shareId', limiter(20), asyncRoute(async (req, res) => {
    await assertToken(req)
    const { parsed, evaluation } = await evaluateBody(req.body || {})
    const row = await Layout.findOneAndUpdate(
      { shareId: req.params.shareId },
      { name: parsed.name, species: parsed.species, cage: parsed.cage, items: parsed.items, evaluation },
      { new: true },
    ).select('-editTokenHash')
    send(res, row)
  }))

  app.delete('/api/v1/layouts/:shareId', limiter(20), asyncRoute(async (req, res) => {
    await assertToken(req)
    await Layout.deleteOne({ shareId: req.params.shareId })
    send(res, { deleted: true })
  }))

  app.post('/api/v1/layouts/:shareId/evaluate', asyncRoute(async (req, res) => {
    const existing = await Layout.findOne({ shareId: req.params.shareId }).lean()
    if (!existing) return fail(res, 404, '找不到這個配置', 'NOT_FOUND')
    const species = await Species.findOne({ slug: existing.species }).lean()
    const evaluation = evaluateLayout({ cage: existing.cage, items: existing.items, species })
    send(res, evaluation)
  }))

  const weakPasswords = new Set(['123456', '1234567', '12345678', 'password', 'qwerty', '111111', '000000', 'abc123'])
  function publicUser(user) {
    return {
      id: String(user._id),
      account: user.account,
      displayName: user.displayName || '',
      role: roleOf(user),
      primary: isBuiltinAdminAccount(user.account),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    }
  }
  function petSummary(pet) {
    if (!pet) return null
    const cage = pet.layout?.cage
    return {
      name: pet.name || '',
      choiceId: pet.choiceId || '',
      speciesSlug: pet.speciesSlug || '',
      carePoints: pet.care?.carePoints ?? null,
      trust: pet.care?.trust ?? null,
      cage: cage ? {
        lengthCm: cage.lengthCm,
        widthCm: cage.widthCm,
        heightCm: cage.heightCm,
      } : null,
      updatedAt: pet.updatedAt || null,
    }
  }
  async function userFrom(req) {
    const header = String(req.get('authorization') || '')
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) return null
    return User.findOne({ token })
  }
  async function requireAdmin(req, res) {
    const user = await userFrom(req)
    if (!user) {
      fail(res, 401, '還沒登入', 'AUTH')
      return null
    }
    if (roleOf(user) !== 'admin') {
      fail(res, 403, '只有管理員可以管理帳號', 'FORBIDDEN')
      return null
    }
    return user
  }
  function isPrimaryAdmin(user) {
    return isBuiltinAdminAccount(user?.account)
  }

  app.post('/api/v1/auth/register', limiter(12), asyncRoute(async (req, res) => {
    const body = z.object({
      account: z.string().trim().min(2).max(80),
      password: z.string().min(1).max(80),
    }).parse(req.body || {})
    if (body.password.length < 6 || weakPasswords.has(body.password.toLowerCase())) {
      return fail(res, 400, '密碼太短或太常見，至少 6 個字，不要用 123456 這種。', 'WEAK_PASSWORD')
    }
    await ensureAdmin()
    const account = body.account.toLowerCase()
    if (isBuiltinAdminAccount(account)) {
      return fail(res, 409, '這個帳號已經有人用了', 'TAKEN')
    }
    if (await User.findOne({ account })) {
      return fail(res, 409, '這個帳號已經有人用了', 'TAKEN')
    }
    const { salt, hash } = hashPassword(body.password)
    const token = randomBytes(24).toString('hex')
    const user = await User.create({ account, salt, passwordHash: hash, token, role: 'member' })
    send(res, { token, user: publicUser(user) }, null, 201)
  }))

  app.post('/api/v1/auth/login', limiter(20), asyncRoute(async (req, res) => {
    const body = z.object({
      account: z.string().trim().min(1).max(80),
      password: z.string().min(1).max(80),
    }).parse(req.body || {})
    await ensureAdmin()
    const user = await User.findOne({ account: body.account.toLowerCase() })
    if (!user || !passwordOk(body.password, user.salt, user.passwordHash)) {
      return fail(res, 401, '帳號或密碼不對', 'AUTH')
    }
    user.token = randomBytes(24).toString('hex')
    await user.save()
    send(res, { token: user.token, user: publicUser(user) })
  }))

  app.get('/api/v1/auth/me', asyncRoute(async (req, res) => {
    const user = await userFrom(req)
    if (!user) return fail(res, 401, '還沒登入', 'AUTH')
    send(res, { user: publicUser(user) })
  }))

  app.patch('/api/v1/auth/profile', asyncRoute(async (req, res) => {
    const user = await userFrom(req)
    if (!user) return fail(res, 401, '還沒登入', 'AUTH')
    const body = z.object({
      displayName: z.string().trim().max(40).optional(),
      account: z.string().trim().min(2).max(80).optional(),
    }).parse(req.body || {})
    if (body.displayName === undefined && body.account === undefined) {
      return fail(res, 400, '沒有要更新的項目', 'VALIDATION')
    }
    if (body.displayName !== undefined) user.displayName = body.displayName
    if (body.account !== undefined) {
      const nextAccount = body.account.toLowerCase()
      if (isBuiltinAdminAccount(user.account) && nextAccount !== user.account) {
        return fail(res, 403, '主要管理員帳號不能改名', 'PROTECTED')
      }
      if (nextAccount !== user.account) {
        if (isBuiltinAdminAccount(nextAccount) || await User.findOne({ account: nextAccount })) {
          return fail(res, 409, '這個帳號已經有人用了', 'TAKEN')
        }
        user.account = nextAccount
      }
    }
    await user.save()
    send(res, { user: publicUser(user) })
  }))

  app.patch('/api/v1/auth/password', asyncRoute(async (req, res) => {
    const user = await userFrom(req)
    if (!user) return fail(res, 401, '還沒登入', 'AUTH')
    const body = z.object({
      currentPassword: z.string().min(1).max(80),
      newPassword: z.string().min(1).max(80),
    }).parse(req.body || {})
    if (!passwordOk(body.currentPassword, user.salt, user.passwordHash)) {
      return fail(res, 401, '目前密碼不對', 'AUTH')
    }
    if (body.newPassword.length < 6 || weakPasswords.has(body.newPassword.toLowerCase())) {
      return fail(res, 400, '密碼太短或太常見，至少 6 個字，不要用 123456 這種。', 'WEAK_PASSWORD')
    }
    const next = hashPassword(body.newPassword)
    user.salt = next.salt
    user.passwordHash = next.hash
    user.token = randomBytes(24).toString('hex')
    await user.save()
    send(res, { token: user.token, user: publicUser(user) })
  }))

  app.delete('/api/v1/auth/account', asyncRoute(async (req, res) => {
    const user = await userFrom(req)
    if (!user) return fail(res, 401, '還沒登入', 'AUTH')
    if (isBuiltinAdminAccount(user.account)) {
      return fail(res, 403, '主要管理員帳號不能刪除', 'PROTECTED')
    }
    const body = z.object({
      password: z.string().min(1).max(80),
    }).parse(req.body || {})
    if (!passwordOk(body.password, user.salt, user.passwordHash)) {
      return fail(res, 401, '密碼不對', 'AUTH')
    }
    await Pet.deleteOne({ userId: user._id })
    await user.deleteOne()
    send(res, { ok: true })
  }))

  app.get('/api/v1/admin/users', asyncRoute(async (req, res) => {
    const admin = await requireAdmin(req, res)
    if (!admin) return
    const users = await User.find().sort({ createdAt: -1 }).lean()
    const pets = await Pet.find({ userId: { $in: users.map((user) => user._id) } }).lean()
    const petByUser = new Map(pets.map((pet) => [String(pet.userId), pet]))
    const rows = users.map((user) => ({
      ...publicUser(user),
      primary: isPrimaryAdmin(user),
      pet: petSummary(petByUser.get(String(user._id))),
    }))
    send(res, {
      users: rows,
      metrics: {
        accounts: rows.length,
        adopted: rows.filter((row) => row.pet?.name).length,
        admins: rows.filter((row) => row.role === 'admin').length,
      },
    })
  }))

  app.patch('/api/v1/admin/users/:id', asyncRoute(async (req, res) => {
    const admin = await requireAdmin(req, res)
    if (!admin) return
    const body = z.object({
      role: z.enum(['admin', 'member']).optional(),
      resetPet: z.boolean().optional(),
      displayName: z.string().trim().max(40).optional(),
      password: z.string().min(1).max(80).optional(),
    }).parse(req.body || {})
    if (!body.role && !body.resetPet && body.displayName === undefined && !body.password) {
      return fail(res, 400, '沒有要更新的項目', 'VALIDATION')
    }
    if (!/^[a-f0-9]{24}$/i.test(String(req.params.id || ''))) return fail(res, 404, '找不到這個帳號', 'NOT_FOUND')
    const user = await User.findById(req.params.id)
    if (!user) return fail(res, 404, '找不到這個帳號', 'NOT_FOUND')
    if (body.role && isPrimaryAdmin(user) && body.role !== 'admin') {
      return fail(res, 403, '主要管理員帳號不能降為會員', 'PROTECTED')
    }
    if (body.password) {
      if (isPrimaryAdmin(user)) return fail(res, 403, '主要管理員帳號請用自己的修改密碼', 'PROTECTED')
      if (body.password.length < 6 || weakPasswords.has(body.password.toLowerCase())) {
        return fail(res, 400, '密碼太短或太常見，至少 6 個字，不要用 123456 這種。', 'WEAK_PASSWORD')
      }
      const next = hashPassword(body.password)
      user.salt = next.salt
      user.passwordHash = next.hash
      user.token = null
    }
    if (body.displayName !== undefined) user.displayName = body.displayName
    if (body.role) user.role = body.role
    if (body.role || body.password || body.displayName !== undefined) await user.save()
    if (body.resetPet) await Pet.deleteOne({ userId: user._id })
    const pet = await Pet.findOne({ userId: user._id }).lean()
    send(res, { user: { ...publicUser(user), primary: isPrimaryAdmin(user), pet: petSummary(pet) } })
  }))

  app.delete('/api/v1/admin/users/:id', asyncRoute(async (req, res) => {
    const admin = await requireAdmin(req, res)
    if (!admin) return
    if (!/^[a-f0-9]{24}$/i.test(String(req.params.id || ''))) return fail(res, 404, '找不到這個帳號', 'NOT_FOUND')
    const user = await User.findById(req.params.id)
    if (!user) return fail(res, 404, '找不到這個帳號', 'NOT_FOUND')
    if (isPrimaryAdmin(user)) return fail(res, 403, '主要管理員帳號不能刪除', 'PROTECTED')
    await Pet.deleteOne({ userId: user._id })
    await user.deleteOne()
    send(res, { ok: true, id: String(user._id) })
  }))

  app.get('/api/v1/pet', asyncRoute(async (req, res) => {
    const user = await userFrom(req)
    if (!user) return fail(res, 401, '還沒登入', 'AUTH')
    const pet = await Pet.findOne({ userId: user._id }).lean()
    send(res, pet ? { name: pet.name, choiceId: pet.choiceId, speciesSlug: pet.speciesSlug, care: pet.care || {}, layout: pet.layout || null } : null)
  }))

  app.post('/api/v1/pet/reset', limiter(10), asyncRoute(async(req,res)=>{
    const user=await userFrom(req)
    if(!user)return fail(res,401,'還沒登入','AUTH')
    const {reason,seed}=z.object({reason:z.enum(['practice','mistake','new','other']),seed:z.string().max(64)}).parse(req.body||{})
    const current=await Pet.findOne({userId:user._id}).lean()
    if(current){
      if(current.care?.seed && current.care.seed!==seed)return fail(res,409,'存檔有更新，請重新整理','CONFLICT')
      await User.updateOne({_id:user._id},{$set:{lastResetReason:reason}})
      await Pet.deleteOne({_id:current._id,userId:user._id})
    }
    send(res,{reset:true})
  }))
  app.put('/api/v1/pet', asyncRoute(async (req, res) => {
    const user = await userFrom(req)
    if (!user) return fail(res, 401, '還沒登入', 'AUTH')
    const body = z.object({
      name: z.string().transform(cleanName).pipe(z.string().min(1).max(20)),
      choiceId: z.string().min(1).max(40),
      speciesSlug: z.string().min(1).max(40),
      newAdoption: z.boolean().optional(),
      care: z.record(z.any()).optional(),
      layout: z.any().optional(),
    }).parse(req.body || {})
    const current=await Pet.findOne({userId:user._id}).select('choiceId speciesSlug care.seed').lean()
    if(current && (current.choiceId!==body.choiceId||current.speciesSlug!==body.speciesSlug))
      return fail(res,409,'領養後不能更換品種或毛色','PET_LOCKED')
    if(body.layout?.items!=null){
      const checked=layoutSchema.parse({...body.layout,species:body.speciesSlug})
      if(!validLayout(checked.cage,checked.items))return fail(res,400,'用品超出籠子或高度不符','BOUNDS')
      body.layout=checked
    }
    delete body.newAdoption
    body.care={...body.care,seed:current?.care?.seed||randomBytes(8).toString('hex')}
    const pet = await Pet.findOneAndUpdate(
      { userId:user._id, ...(current?{_id:current._id}:{choiceId:body.choiceId,speciesSlug:body.speciesSlug}) },
      { ...body, userId: user._id },
      { new: true, upsert: !current },
    ).lean()
    send(res, { name: pet.name, choiceId: pet.choiceId, speciesSlug: pet.speciesSlug, care: pet.care || {}, layout: pet.layout || null })
  }))

  app.post('/api/v1/ai/intent',limiter(16),asyncRoute(async (req,res)=>{
    const n=z.number().int().min(0).max(100), action=z.enum(activities)
    const input=z.object({
      choices:z.array(action).min(1).max(11),traits:z.array(n).length(4),
      energy:n,hunger:n,thirst:n,trust:n,recent:z.array(action).max(4),blocked:z.array(action).max(11),
    }).parse(req.body)
    send(res,await decide(input))
  }))

  app.post('/api/v1/ai/chat', limiter(20), asyncRoute(async (req, res) => {
    const schema = z.object({ message: z.string().min(1).max(500), topic:z.string().regex(/^[a-z]{1,18}$/).optional(), species: z.string().max(40).optional() })
    const body = schema.parse(req.body || {})
    const data = await answerQuestion(body)
    const map = await sourceMap()
    data.sources = expandCodes(data.sourceCodes, map)
    // On Vercel the OIDC token arrives per request in x-vercel-oidc-token, not as an env var.
    data.configuredKey = enabled() || Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL)
    send(res, data)
  }))

  app.use('/api', (req, res) => fail(res, 404, '找不到這個 API', 'NOT_FOUND'))

  if (process.env.NODE_ENV === 'production' && !process.env.VERCEL) {
    app.use(express.static(dist))
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next()
      res.sendFile(path.join(dist, 'index.html'), (error) => error && next(error))
    })
  }

  app.use((error, _req, res, _next) => {
    if (error instanceof z.ZodError) {
      return fail(res, 400, '輸入格式不正確', 'VALIDATION')
    }
    const status = error.status || 500
    if (status >= 500) console.error(error)
    return fail(res, status, error.message || '伺服器發生錯誤', error.code || 'ERROR')
  })

  return app
}

async function assertToken(req) {
  const { createHash, timingSafeEqual } = await import('node:crypto')
  const row = await Layout.findOne({ shareId: req.params.shareId })
  const token = String(req.get('x-edit-token') || '')
  if (!row || !token) {
    const error = new Error('需要這個配置的編輯憑證')
    error.status = 401
    throw error
  }
  const given = createHash('sha256').update(token).digest()
  const saved = Buffer.from(row.editTokenHash, 'hex')
  if (given.length !== saved.length || !timingSafeEqual(given, saved)) {
    const error = new Error('編輯憑證不正確')
    error.status = 403
    throw error
  }
}
