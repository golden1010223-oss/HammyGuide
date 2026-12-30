import { describe, expect, it } from 'vitest'
import { collisionPairs, isOutOfBounds, overlaps, remainingFloor } from './geometry.js'

const box = (uid, x, y, w, d, rotationDeg = 0, layer = 'object') => ({
  uid, xCm: x, yCm: y, wCm: w, dCm: d, rotationDeg, layer,
})

describe('habitat geometry', () => {
  it('flags a rectangle that leaves the cage', () => {
    expect(isOutOfBounds(box('a', 1, 1, 4, 4), 10, 10)).toBe(true)
    expect(isOutOfBounds(box('a', 5, 5, 10, 10), 10, 10)).toBe(false)
  })

  it('treats a touch or a gap within 0.5 cm as not overlapping', () => {
    const left = box('a', 5, 5, 10, 10)
    const touching = box('b', 15, 5, 10, 10)
    const gap = box('c', 15.4, 5, 10, 10)
    const deep = box('d', 14.4, 5, 10, 10)
    expect(overlaps(left, touching)).toBe(false)
    expect(overlaps(left, gap)).toBe(false)
    expect(overlaps(left, deep)).toBe(true)
  })

  it('detects rotated overlap and ignores different layers', () => {
    const horizontal = box('a', 10, 10, 12, 2, 0)
    const vertical = box('b', 10, 10, 12, 2, 90)
    expect(overlaps(horizontal, vertical)).toBe(true)
    const zone = box('z', 10, 10, 12, 2, 90, 'zone')
    expect(collisionPairs([horizontal, zone])).toEqual([])
    expect(collisionPairs([horizontal, vertical])).toEqual([['a', 'b']])
  })

  it('counts remaining floor without zones and finds the open area', () => {
    const empty = remainingFloor({ lengthCm: 10, widthCm: 10 }, [])
    expect(empty.totalCm2).toBe(100)
    expect(empty.remainingCm2).toBe(100)
    expect(empty.largestClearCm2).toBe(100)

    const occupied = remainingFloor({ lengthCm: 10, widthCm: 10 }, [
      box('bed', 5, 5, 4, 4),
      box('dig', 5, 5, 6, 6, 0, 'zone'),
    ])
    expect(occupied.coveredCm2).toBe(16)
    expect(occupied.remainingCm2).toBe(84)
    expect(occupied.largestClearCm2).toBe(84)
  })
})
