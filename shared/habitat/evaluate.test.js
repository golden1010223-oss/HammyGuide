import { describe, expect, it } from 'vitest'
import { evaluateLayout } from './evaluate.js'

const syrian = {
  slug: 'syrian',
  group: 'syrian',
  husbandry: {
    floorAreaCm2: {
      bands: [
        { maxExclusive: 600, level: 'bad', detail: '低於 600。', sources: ['S10'] },
        { maxExclusive: 5000, level: 'warn', detail: '低於 100×50。', sources: ['S05'] },
        { maxExclusive: 10000, level: 'good', detail: '已達 100×50。', sources: ['S05', 'S12'] },
        { maxExclusive: null, level: 'good', detail: '已達 10000。', sources: ['S12'] },
      ],
    },
    beddingDepthCm: { minimum: 20, recommended: 25, poorBelow: 4, sourceRefs: ['S05', 'S08', 'S01'] },
    wheelDiameterCm: {
      minimum: 30,
      alternates: [{ label: 'TVT', cm: 25, op: 'gt', sources: ['S08'] }, { label: '台灣愛鼠協會', cm: 21, op: 'gte', sources: ['S11'] }],
      sourceRefs: ['S01'],
    },
    cageHeightCm: { minimum: 50, sourceRefs: ['S05', 'S08'] },
    sandBath: 'recommended',
  },
}

const item = (type, x, y, w, d, extra = {}) => ({
  uid: `${type}-${x}`,
  type,
  layer: extra.layer || (type.endsWith('Zone') ? 'zone' : 'object'),
  xCm: x,
  yCm: y,
  wCm: w,
  dCm: d,
  hCm: extra.hCm ?? d,
  rotationDeg: extra.rotationDeg || 0,
  props: extra.props || {},
})

describe('habitat evaluation', () => {
  it('passes a 100×50 Syrian layout with sourced minimums', () => {
    const result = evaluateLayout({
      cage: { lengthCm: 100, widthCm: 50, heightCm: 50, beddingDepthCm: 25 },
      species: syrian,
      items: [
        item('wheel', 18, 18, 30, 12, { hCm: 30, props: { diameterCm: 30, solidSurface: true, closedBack: true } }),
        item('hide', 55, 14, 16, 12, { hCm: 12 }),
        item('waterBottle', 80, 12, 8, 8, { hCm: 16 }),
        item('foodBowl', 92, 12, 8, 8, { hCm: 4 }),
        item('sandBath', 78, 38, 16, 12, { hCm: 10 }),
      ],
    })
    expect(result.checks.find((c) => c.code === 'floor').level).toBe('good')
    expect(result.checks.find((c) => c.code === 'wheel').level).toBe('good')
    expect(result.checks.find((c) => c.code === 'geometry').level).toBe('good')
    expect(result.complete).toBe(true)
    expect(result.floor.areaCm2).toBe(5000)
    expect(result.floor.remainingCm2).toBeLessThan(5000)
  })

  it('marks a sub-600 cm² floor as bad and a 28 cm Syrian wheel as a warning', () => {
    const result = evaluateLayout({
      cage: { lengthCm: 20, widthCm: 20, heightCm: 40, beddingDepthCm: 10 },
      species: syrian,
      items: [item('wheel', 10, 10, 28, 10, { hCm: 28, props: { diameterCm: 28, solidSurface: true, closedBack: true } })],
    })
    expect(result.checks.find((c) => c.code === 'floor').level).toBe('bad')
    expect(result.checks.find((c) => c.code === 'wheel').level).toBe('warn')
    expect(result.complete).toBe(false)
  })

  it('blocks completion when two objects overlap', () => {
    const result = evaluateLayout({
      cage: { lengthCm: 100, widthCm: 50, heightCm: 50, beddingDepthCm: 25 },
      species: syrian,
      items: [
        item('hide', 40, 25, 20, 20),
        item('foodBowl', 40, 25, 10, 10),
        item('wheel', 18, 14, 30, 12, { hCm: 30, props: { diameterCm: 30, solidSurface: true, closedBack: true } }),
        item('waterBottle', 70, 12, 8, 8),
      ],
    })
    expect(result.collisions.length).toBeGreaterThan(0)
    expect(result.checks.find((c) => c.code === 'geometry').pass).toBe(false)
    expect(result.complete).toBe(false)
  })
})
