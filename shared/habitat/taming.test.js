import { describe, expect, it } from 'vitest'
import { pettingResponse, trustStage } from './taming.js'

describe('taming-stage petting', () => {
  it('keeps a newly adopted hamster wary and sends it away', () => {
    expect(trustStage(15).id).toBe('wary')
    expect(trustStage(39).id).toBe('wary')
    const reaction = pettingResponse(15, '豆花')
    expect(reaction.stage).toBe('wary')
    expect(reaction.bond).toBe(0)
    expect(reaction.message).toContain('豆花')
    expect(reaction.message).toContain('警戒期')
    expect(reaction.message).toContain('躲開')
  })

  it('lets a familiar hamster sniff and stay for a gentle pat', () => {
    expect(trustStage(40).id).toBe('familiar')
    expect(trustStage(69).id).toBe('familiar')
    const reaction = pettingResponse(52, '豆花')
    expect(reaction.stage).toBe('familiar')
    expect(reaction.bond).toBe(1)
    expect(reaction.message).toContain('聞了聞你的手')
    expect(reaction.message).toContain('沒有逃走')
  })

  it('lets a close hamster come over and cuddle', () => {
    expect(trustStage(70).id).toBe('close')
    const reaction = pettingResponse(88, '豆花')
    expect(reaction.stage).toBe('close')
    expect(reaction.bond).toBeGreaterThan(0)
    expect(reaction.message).toContain('趴平撒嬌')
  })
})
