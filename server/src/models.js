import mongoose from 'mongoose'

const Source = mongoose.model('Source', new mongoose.Schema({
  code: { type: String, unique: true, required: true },
  title: String,
  organization: String,
  url: String,
  type: { type: String, enum: ['welfare', 'veterinary', 'government', 'paper', 'ngo', 'other'] },
  language: String,
  accessedAt: Date,
  verified: Boolean,
  notes: String,
}))

const Species = mongoose.model('HamsterSpecies', new mongoose.Schema({
  slug: { type: String, unique: true, required: true },
  scientificName: { type: String, required: true },
  names: { zhTW: [String], en: [String] },
  group: { type: String, enum: ['syrian', 'dwarf', 'chinese'] },
  lifespanText: String,
  social: { text: String, sourceCodes: [String] },
  summary: String,
  star: { name: String, note: String, photoIds: [String] },
  photoIds: [String],
  husbandry: mongoose.Schema.Types.Mixed,
  status: { type: String, default: 'reviewed' },
}))

const Article = mongoose.model('CareArticle', new mongoose.Schema({
  slug: { type: String, unique: true, required: true },
  title: String,
  chapter: Number,
  category: String,
  summary: String,
  tidbit: String,
  keywords: [String],
  blocks: [mongoose.Schema.Types.Mixed],
  checklistItems: [mongoose.Schema.Types.Mixed],
  views: { type: Number, default: 0 },
  status: { type: String, default: 'reviewed' },
}))

const Food = mongoose.model('Food', new mongoose.Schema({
  slug: { type: String, unique: true, required: true },
  name: { zhTW: String, en: String, aliases: [String] },
  category: String,
  safety: { type: String, enum: ['safe', 'caution', 'avoid', 'unknown'], default: 'unknown' },
  safetyBySpecies: [mongoose.Schema.Types.Mixed],
  feedingMethod: String,
  portion: mongoose.Schema.Types.Mixed,
  cautions: [String],
  sourceConflict: { hasConflict: Boolean, summary: String },
  sourceCodes: [String],
  photoId: String,
  status: { type: String, default: 'reviewed' },
}))

const Product = mongoose.model('Product', new mongoose.Schema({
  slug: { type: String, unique: true, required: true },
  name: String,
  category: String,
  purpose: String,
  suitableSpecies: [String],
  buyingTips: [mongoose.Schema.Types.Mixed],
  links: [mongoose.Schema.Types.Mixed],
  priceRef: mongoose.Schema.Types.Mixed,
  isGenericType: { type: Boolean, default: true },
  status: { type: String, default: 'reviewed' },
}))

const Clinic = mongoose.model('Clinic', new mongoose.Schema({
  name: String,
  county: String,
  district: String,
  address: String,
  phone: String,
  openingHours: [mongoose.Schema.Types.Mixed],
  treatsHamsters: { type: String, enum: ['yes', 'no', 'unknown'], default: 'unknown' },
  exoticService: { type: String, enum: ['yes', 'no', 'unknown'], default: 'unknown' },
  verification: mongoose.Schema.Types.Mixed,
  location: mongoose.Schema.Types.Mixed,
  website: String,
  status: String,
}))

const HealthRule = mongoose.model('HealthRule', new mongoose.Schema({
  code: { type: String, unique: true, required: true },
  title: String,
  isRedFlag: Boolean,
  overridesContext: Boolean,
  contextOnly: Boolean,
  conditions: mongoose.Schema.Types.Mixed,
  urgency: Number,
  factors: [String],
  observe: [String],
  careTips: [String],
  sourceCodes: [String],
  version: Number,
  active: { type: Boolean, default: true },
}))

const Layout = mongoose.model('Layout', new mongoose.Schema({
  shareId: { type: String, unique: true, required: true },
  editTokenHash: String,
  name: String,
  species: String,
  cage: mongoose.Schema.Types.Mixed,
  items: [mongoose.Schema.Types.Mixed],
  evaluation: mongoose.Schema.Types.Mixed,
}, { timestamps: true }))

const User = mongoose.model('HammyUser', new mongoose.Schema({
  lastResetReason: String,
  account: { type: String, unique: true, required: true },
  salt: { type: String, required: true },
  passwordHash: { type: String, required: true },
  token: { type: String, unique: true, sparse: true },
  role: { type: String, enum: ['admin', 'member'], default: 'member' },
  displayName: { type: String, default: '' },
}, { timestamps: true }))

const Pet = mongoose.model('HammyPet', new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  name: String,
  choiceId: String,
  speciesSlug: String,
  care: mongoose.Schema.Types.Mixed,
  layout: mongoose.Schema.Types.Mixed,
}, { timestamps: true }))

export { Article, Clinic, Food, HealthRule, Layout, Pet, Product, Source, Species, User }
