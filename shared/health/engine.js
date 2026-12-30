export const DISCLAIMER =
  '本評估僅依你輸入的資訊與公開的獸醫／動物福利資料提供初步風險提醒，不是診斷，也不提供任何藥物建議，不能取代獸醫診療。倉鼠體型小、病程可能進展很快，有疑慮請盡快聯繫能診治倉鼠的獸醫。'

export const URGENCY = [
  { level: 0, label: '未發現警訊', summary: '目前輸入未觸發警訊，但這不代表健康；如有疑慮請諮詢獸醫。' },
  { level: 1, label: '觀察', summary: '請持續觀察並記錄；狀況有任何變化或出現警訊，請聯繫獸醫。' },
  { level: 2, label: '盡快就醫', summary: '請盡快預約能診治倉鼠的獸醫。' },
  { level: 3, label: '緊急', summary: '請立即聯繫能診治倉鼠的獸醫，並在出發前先電話確認。' },
]

function matchOne(input, cond) {
  const value = input?.[cond.field]
  if (cond.op === 'eq') return value === cond.value
  if (cond.op === 'in') return Array.isArray(cond.value) && cond.value.includes(value)
  if (cond.op === 'includes') return Array.isArray(value) && value.includes(cond.value)
  return false
}

export function matchRule(input, conditions = {}) {
  const all = conditions.all || []
  const any = conditions.any || []
  if (!all.length && !any.length) return false
  if (all.length && !all.every((cond) => matchOne(input, cond))) return false
  if (any.length && !any.some((cond) => matchOne(input, cond))) return false
  return true
}

function unique(list) {
  return [...new Set(list.filter(Boolean))]
}

function present(rule) {
  return {
    code: rule.code,
    title: rule.title,
    urgency: rule.urgency,
    isRedFlag: !!rule.isRedFlag,
    overridesContext: !!rule.overridesContext,
    factors: rule.factors || [],
    observe: rule.observe || [],
    careTips: rule.careTips || [],
    sourceCodes: rule.sourceCodes || [],
  }
}

/**
 * Red-flag rules set the ceiling. Context rules (new home, diet change)
 * never reduce urgency; they only add an explanation when other rules matched.
 */
export function evaluateHealth(input, rules = []) {
  const active = rules.filter((rule) => rule.active !== false)
  const matched = active.filter((rule) => matchRule(input, rule.conditions))
  const symptoms = matched.filter((rule) => !rule.contextOnly)
  const context = matched.filter((rule) => rule.contextOnly)
  const applied = symptoms.map((rule) => ({ ...present(rule), counted: true }))
  let urgency = symptoms.reduce((max, rule) => Math.max(max, Number(rule.urgency) || 0), 0)

  const contextNotes = []
  for (const rule of context) {
    if (!symptoms.length) {
      applied.push({ ...present(rule), counted: true })
      urgency = Math.max(urgency, Number(rule.urgency) || 0)
    } else {
      applied.push({ ...present(rule), counted: false })
      contextNotes.push(`${rule.title}：${(rule.factors || []).join(' ')}`)
    }
  }

  urgency = Math.max(0, Math.min(3, urgency))
  const counted = applied.filter((rule) => rule.counted)
  const level = URGENCY[urgency]
  return {
    urgency,
    label: level.label,
    summary: level.summary,
    redFlag: counted.some((rule) => rule.isRedFlag),
    matched: applied,
    factors: unique(counted.flatMap((rule) => rule.factors)),
    observe: unique(counted.flatMap((rule) => rule.observe)),
    careTips: unique(counted.flatMap((rule) => rule.careTips)),
    contextNotes,
    sourceCodes: unique(counted.flatMap((rule) => rule.sourceCodes)),
    disclaimer: DISCLAIMER,
  }
}
