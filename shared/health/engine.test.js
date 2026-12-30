import { describe, expect, it } from 'vitest'
import { evaluateHealth } from './engine.js'
import { healthRules } from './rules.js'

const base = {
  species: 'syrian',
  newEnvironment: false,
  dietChange: false,
  coldEnvironment: false,
  activity: 'normal',
  appetite: 'normal',
  drinking: 'normal',
  stool: 'normal',
  weight: 'stable',
  breathing: 'normal',
  signs: [],
}

describe('health rules', () => {
  it('returns no alert when nothing is reported', () => {
    const result = evaluateHealth(base, healthRules)
    expect(result.urgency).toBe(0)
    expect(result.redFlag).toBe(false)
    expect(result.disclaimer).toMatch(/不是診斷/)
  })

  it('keeps watery diarrhoea at urgency 3 even in a new home after a diet change', () => {
    const result = evaluateHealth({
      ...base,
      stool: 'watery',
      newEnvironment: true,
      dietChange: true,
    }, healthRules)
    expect(result.urgency).toBe(3)
    expect(result.redFlag).toBe(true)
    expect(result.matched.find((rule) => rule.code === 'RF-DIARRHOEA').counted).toBe(true)
    expect(result.matched.find((rule) => rule.code === 'C-NEW-HOME').counted).toBe(false)
    expect(result.matched.find((rule) => rule.code === 'C-DIET-CHANGE').counted).toBe(false)
    expect(result.contextNotes.join(' ')).toMatch(/不能用來解釋|不能因此降低/)
    expect(JSON.stringify(result)).not.toMatch(/抗生素|劑量|mg/)
  })

  it('treats wet tail, lethargy, breathing difficulty and bleeding as red flags', () => {
    for (const input of [
      { stool: 'wetTail' },
      { activity: 'lethargic' },
      { breathing: 'difficulty' },
      { signs: ['bleeding'] },
    ]) {
      const result = evaluateHealth({ ...base, ...input }, healthRules)
      expect(result.urgency).toBe(3)
      expect(result.redFlag).toBe(true)
    }
  })

  it('does not let a new home or a diet change become urgent by themselves', () => {
    expect(evaluateHealth({ ...base, newEnvironment: true }, healthRules).urgency).toBe(1)
    expect(evaluateHealth({ ...base, dietChange: true }, healthRules).urgency).toBe(1)
  })

  it('rates overgrown nails as observe, not an emergency', () => {
    const result = evaluateHealth({ ...base, signs: ['nails'] }, healthRules)
    expect(result.urgency).toBe(1)
    expect(result.redFlag).toBe(false)
  })
})
