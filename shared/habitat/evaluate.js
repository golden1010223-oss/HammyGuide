import { collisionPairs, isOutOfBounds, itemLayer, outOfBoundsIds, remainingFloor } from './geometry.js'
import { SCORE_WEIGHTS, WEIGHT_NOTE, catalogEntry } from './catalog.js'

function check(partial) {
  const level = partial.level
  return {
    pass: level === 'good' || level === 'ok',
    required: partial.required !== false,
    sources: partial.sources || [],
    weight: partial.weight ?? 0,
    ...partial,
  }
}

function pickBand(value, bands = []) {
  for (const band of bands) {
    if (band.maxExclusive == null || value < band.maxExclusive) return band
  }
  return bands[bands.length - 1] || { level: 'unknown', detail: '沒有門檻資料。', sources: [] }
}

function wheelDiameter(item) {
  const fromProps = Number(item.props?.diameterCm)
  if (Number.isFinite(fromProps) && fromProps > 0) return fromProps
  return Number(item.wCm) || 0
}

function meetsAlternate(diameter, alt) {
  if (alt.op === 'gt') return diameter > alt.cm
  return diameter >= alt.cm
}

/**
 * @param {{ cage: object, items: object[], species: object }} input
 * species.husbandry carries the sourced thresholds and band copy.
 */
export function evaluateLayout({ cage, items = [], species }) {
  const husbandry = species?.husbandry
  if (!husbandry) {
    const error = new Error('缺少品種的空間門檻')
    error.status = 400
    throw error
  }

  const lengthCm = Number(cage.lengthCm) || 0
  const widthCm = Number(cage.widthCm) || 0
  const heightCm = Number(cage.heightCm) || 0
  const beddingCm = Number(cage.beddingDepthCm) || 0
  const area = Math.round(lengthCm * widthCm)
  const floorStats = remainingFloor({ lengthCm, widthCm }, items)
  const oob = outOfBoundsIds(items, lengthCm, widthCm)
  const collisions = collisionPairs(items)
  const checks = []

  const floorBand = pickBand(area, husbandry.floorAreaCm2?.bands)
  checks.push(check({
    code: 'floor',
    title: '底面積',
    level: floorBand.level || 'unknown',
    detail: `目前 ${area.toLocaleString('zh-TW')} cm²。${floorBand.detail || ''}`,
    sources: floorBand.sources || husbandry.floorAreaCm2?.sourceRefs || [],
    weight: SCORE_WEIGHTS.floor,
    required: true,
  }))

  const bedding = husbandry.beddingDepthCm || {}
  let beddingLevel = 'unknown'
  let beddingDetail = '這個品種沒有墊料深度門檻。'
  if (bedding.minimum) {
    if (bedding.poorBelow && beddingCm < bedding.poorBelow) {
      beddingLevel = 'bad'
      beddingDetail = `低於來源裡較低的一組數字（${bedding.poorBelow} cm）。`
    } else if (beddingCm < bedding.minimum) {
      beddingLevel = 'warn'
      beddingDetail = `未達到本站評分採用的 ${bedding.minimum} cm（Blue Cross、TVT）。`
    } else if (bedding.recommended && beddingCm < bedding.recommended) {
      beddingLevel = 'ok'
      beddingDetail = `已達 ${bedding.minimum} cm。PDSA 建議至少 ${bedding.recommended} cm。`
    } else {
      beddingLevel = 'good'
      beddingDetail = bedding.recommended
        ? `已達 PDSA 建議的 ${bedding.recommended} cm。MSD 另提到 40–80 cm 有助黃金鼠福利。`
        : `已達 ${bedding.minimum} cm。`
    }
  }
  checks.push(check({
    code: 'bedding',
    title: '墊料深度',
    level: beddingLevel,
    detail: `目前 ${beddingCm} cm。${beddingDetail}`,
    sources: bedding.sourceRefs || [],
    weight: SCORE_WEIGHTS.bedding,
    required: true,
  }))

  let heightLevel = 'bad'
  let heightDetail = '請輸入大於墊料深度的籠高。'
  const heightMin = husbandry.cageHeightCm?.minimum
  if (heightCm > beddingCm && heightCm > 0) {
    const tooTall = items.filter((item) => itemLayer(item) === 'object' && Number(item.hCm) > heightCm)
    if (heightMin && heightCm < heightMin) {
      heightLevel = 'warn'
      heightDetail = `籠高 ${heightCm} cm，低於來源建議的 ${heightMin} cm，但仍高於墊料。`
    } else if (tooTall.length) {
      heightLevel = 'warn'
      heightDetail = '有物件高度超過籠高。'
    } else {
      heightLevel = 'good'
      heightDetail = heightMin ? `籠高已達 ${heightMin} cm，也高於墊料深度。` : '籠高高於墊料深度。'
    }
  } else if (beddingCm >= heightCm) {
    heightDetail = '墊料深度已經達到或超過籠高，倉鼠沒有活動空間。'
  }
  checks.push(check({
    code: 'height',
    title: '籠高',
    level: heightLevel,
    detail: heightDetail,
    sources: husbandry.cageHeightCm?.sourceRefs || [],
    weight: SCORE_WEIGHTS.height,
    required: true,
  }))

  const wheels = items.filter((item) => item.type === 'wheel')
  const wheelRule = husbandry.wheelDiameterCm || {}
  let wheelLevel = 'bad'
  let wheelDetail = '尚未放置跑輪。多個來源把跑輪列為應提供的設備。'
  let wheelSources = wheelRule.sourceRefs || []
  if (wheels.length) {
    const diameter = Math.max(...wheels.map(wheelDiameter))
    if (wheelRule.minimum == null) {
      wheelLevel = 'unknown'
      wheelDetail = wheelRule.unknownDetail || '這個品種沒有查到明確的跑輪直徑數字。'
      wheelSources = wheelRule.sourceRefs || []
    } else if (diameter >= wheelRule.minimum) {
      wheelLevel = 'good'
      wheelDetail = `最大跑輪直徑 ${diameter} cm，已達本站採用的 ${wheelRule.minimum} cm。`
    } else {
      const met = (wheelRule.alternates || []).filter((alt) => meetsAlternate(diameter, alt))
      if (met.length) {
        wheelLevel = 'warn'
        wheelDetail = `最大跑輪 ${diameter} cm，尚未達到 ${wheelRule.minimum} cm。已達到較低的一組來源：${met.map((alt) => `${alt.label} ${alt.op === 'gt' ? '>' : '≥'}${alt.cm} cm`).join('、')}。`
        wheelSources = [...wheelSources, ...met.flatMap((alt) => alt.sources || [])]
      } else {
        wheelLevel = 'bad'
        wheelDetail = `最大跑輪 ${diameter} cm，低於已查到的各組數字（本站採用 ≥${wheelRule.minimum} cm）。`
      }
    }
  }
  checks.push(check({
    code: 'wheel',
    title: '跑輪直徑',
    level: wheelLevel,
    detail: wheelDetail,
    sources: [...new Set(wheelSources)],
    weight: wheelLevel === 'unknown' ? 0 : SCORE_WEIGHTS.wheel,
    required: true,
  }))

  if (!wheels.length) {
    checks.push(check({
      code: 'wheelSurface',
      title: '跑輪形式',
      level: 'bad',
      detail: '還沒有跑輪可檢查跑面。',
      sources: ['S01', 'S08'],
      weight: SCORE_WEIGHTS.wheelSurface,
      required: true,
    }))
  } else {
    const open = wheels.filter((item) => item.props?.solidSurface === false || item.props?.closedBack === false)
    const unset = wheels.filter((item) => item.props?.solidSurface == null)
    checks.push(check({
      code: 'wheelSurface',
      title: '跑輪形式',
      level: open.length ? 'warn' : unset.length ? 'warn' : 'good',
      detail: open.length
        ? '有跑輪被標成非實心跑面或沒有封閉背板。PDSA 與 TVT 建議實心跑面；TVT 並建議封閉背板。'
        : unset.length
          ? '還有跑輪沒有標明是否為實心跑面。'
          : '已標為實心跑面與封閉背板。',
      sources: ['S01', 'S08', 'S05'],
      weight: SCORE_WEIGHTS.wheelSurface,
      required: true,
    }))
  }

  const hides = items.filter((item) => item.type === 'hide' || item.type === 'multiChamber')
  checks.push(check({
    code: 'hide',
    title: '躲避處',
    level: hides.length >= 2 ? 'good' : hides.length === 1 ? 'ok' : 'bad',
    detail: hides.length === 0
      ? '至少需要一個躲避處。TVT 建議多個躲藏處。'
      : hides.length === 1
        ? '已有 1 個躲避處。TVT 建議準備多個。'
        : `已有 ${hides.length} 個躲避或巢箱。`,
    sources: ['S08', 'S10', 'S01'],
    weight: SCORE_WEIGHTS.hide,
    required: true,
  }))

  const waters = items.filter((item) => item.type === 'waterBottle').length
  checks.push(check({
    code: 'water',
    title: '飲水',
    level: waters >= 1 ? 'good' : 'bad',
    detail: waters >= 1 ? '已放置水壺。請讓飲水口不要被墊料埋住。' : '需要至少一個水壺。',
    sources: ['S04', 'S06', 'S08'],
    weight: SCORE_WEIGHTS.water,
    required: true,
  }))

  const foods = items.filter((item) => item.type === 'foodBowl' || item.type === 'forageZone').length
  checks.push(check({
    code: 'food',
    title: '食物',
    level: foods >= 1 ? 'good' : 'bad',
    detail: foods >= 1 ? '已有食盆或覓食區。' : '需要食盆，或劃出一個覓食區。',
    sources: ['S04', 'S06', 'S01'],
    weight: SCORE_WEIGHTS.food,
    required: true,
  }))

  const sand = items.filter((item) => item.type === 'sandBath').length
  const sandMode = husbandry.sandBath || 'optional'
  let sandLevel = 'unknown'
  let sandDetail = '沒有查到這個品種必須設置沙盆的同等依據。TVT 的沙浴建議是針對黃金鼠。'
  if (sand >= 1) {
    sandLevel = 'good'
    sandDetail = '已放置沙盆。'
  } else if (sandMode === 'recommended') {
    sandLevel = 'warn'
    sandDetail = 'TVT 建議黃金鼠要有沙浴。目前還沒有沙盆。'
  }
  checks.push(check({
    code: 'sand',
    title: '沙浴',
    level: sandLevel,
    detail: sandDetail,
    sources: ['S08', 'S11'],
    weight: sandLevel === 'unknown' ? 0 : SCORE_WEIGHTS.sand,
    required: false,
  }))

  const digs = items.filter((item) => item.type === 'digZone').length
  checks.push(check({
    code: 'dig',
    title: '深挖區',
    level: digs ? 'good' : 'warn',
    detail: digs ? '已標出深挖區。' : '可以標一塊較深的墊料區。這裡不設百分比門檻，因為沒有可靠來源。',
    sources: ['S01', 'S06'],
    weight: SCORE_WEIGHTS.dig,
    required: false,
  }))

  const forages = items.filter((item) => item.type === 'forageZone').length
  checks.push(check({
    code: 'forage',
    title: '覓食區',
    level: forages ? 'good' : 'warn',
    detail: forages ? '已標出覓食區。' : 'PDSA 建議把食物散放或埋進墊料，讓倉鼠尋找。',
    sources: ['S01'],
    weight: SCORE_WEIGHTS.forage,
    required: false,
  }))

  const discouraged = items.filter((item) => catalogEntry(item.type)?.discouraged || item.discouraged)
  checks.push(check({
    code: 'discouraged',
    title: '不建議的物件',
    level: discouraged.length ? 'warn' : 'good',
    detail: discouraged.length
      ? '配置裡有塑膠管道或倉鼠球。Blue Cross 提醒複雜管道通風差、不適合黃金鼠也不利侏儒爬坡；TVT 建議避免倉鼠球與塑膠管道。'
      : '沒有放入來源不建議的物件。',
    sources: ['S05', 'S08'],
    weight: 0,
    required: false,
  }))

  const geometryBad = oob.length > 0 || collisions.length > 0
  checks.push(check({
    code: 'geometry',
    title: '位置',
    level: geometryBad ? 'bad' : 'good',
    detail: geometryBad
      ? `${oob.length ? `${oob.length} 個物件超出籠子。` : ''}${collisions.length ? `${collisions.length} 組物件重疊。` : ''}請移開後才能完成配置。`
      : '物件都在籠內，同層物件沒有重疊。',
    sources: [],
    weight: SCORE_WEIGHTS.geometry,
    required: true,
  }))

  let earned = 0
  let possible = 0
  for (const item of checks) {
    if (!item.weight || item.level === 'unknown') continue
    possible += item.weight
    if (item.level === 'good' || item.level === 'ok') earned += item.weight
    else if (item.level === 'warn') earned += item.weight * 0.45
  }
  const score = possible ? Math.round((earned / possible) * 100) : 0
  const complete = checks.filter((item) => item.required).every((item) => item.pass)

  return {
    score,
    complete,
    checks,
    floor: { ...floorStats, areaCm2: area },
    collisions,
    outOfBounds: oob,
    weightNote: WEIGHT_NOTE,
  }
}

export function emptyItemProblems(items, cage) {
  return {
    collisions: collisionPairs(items),
    outOfBounds: items.filter((item) => isOutOfBounds(item, cage.lengthCm, cage.widthCm)).map((item) => item.uid),
  }
}
