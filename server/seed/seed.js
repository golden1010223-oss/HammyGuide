import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { healthRules } from '../../shared/health/rules.js'
import { connectDb, disconnectDb } from '../src/db.js'
import { ensureAdmin } from '../src/admin.js'
import { Article, Clinic, Food, HealthRule, Product, Source, Species } from '../src/models.js'
import { articles } from './articles.js'
import { foods } from './foods.js'
import { products } from './products.js'
import { sources } from './sources.js'
import { species } from './species.js'

export async function seed() {
  await Promise.all([
    Source.deleteMany({}),
    Species.deleteMany({}),
    Article.deleteMany({}),
    Food.deleteMany({}),
    Product.deleteMany({}),
    Clinic.deleteMany({}),
    HealthRule.deleteMany({}),
  ])
  await Source.insertMany(sources)
  await Species.insertMany(species)
  await Article.insertMany(articles)
  await Food.insertMany(foods)
  await Product.insertMany(products)
  await HealthRule.insertMany(healthRules)
  await ensureAdmin()
  return {
    sources: sources.length,
    species: species.length,
    articles: articles.length,
    foods: foods.length,
    products: products.length,
    clinics: 0,
    rules: healthRules.length,
  }
}

export async function seedIfEmpty() {
  const count = await Source.estimatedDocumentCount()
  if (count > 0) {
    await Promise.all(sources.filter((item) => ['S01', 'S03', 'S05'].includes(item.code)).map((item) => Source.updateOne({ code: item.code }, { $set: { notes: item.notes } })))
    await Species.deleteOne({ slug: 'chinese' })
    await Promise.all(species.map((item) => Species.updateOne({ slug: item.slug }, { $set: item }, { upsert: true })))
    const speciesArticle = articles.find((item) => item.slug === 'species')
    if (speciesArticle) await Article.updateOne({ slug: 'species' }, { $set: speciesArticle }, { upsert: true })
    const wheel = products.find((item) => item.slug === 'wheel-type')
    if (wheel) await Product.updateOne({ slug: 'wheel-type' }, { $set: { buyingTips: wheel.buyingTips } })
    await ensureAdmin()
    return null
  }
  return seed()
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  try {
    await connectDb()
    const counts = await seed()
    console.log(JSON.stringify(counts))
    await disconnectDb()
  } catch (error) {
    console.error(error)
    process.exit(1)
  }
}
