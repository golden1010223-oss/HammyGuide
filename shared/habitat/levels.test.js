import {it,expect} from 'vitest'
import {supplyById} from './supplies.js'
import {seat,deck,canLift,grounded,followSupport} from './levels.js'
import {collisionPairs} from './geometry.js'

const item=uid=>({...supplyById(uid),uid,xCm:50,yCm:30,rotationDeg:0})
const cage={lengthCm:100,widthCm:60,heightCm:50,beddingDepthCm:16}
const house=item('birch-terrace'),ladder=item('toy-platform-ladder')
const bowl=item('bowl-ceramic-flower'),water=item('water-ceramic-dish')
it('keeps a pair of dishes side by side on a deck and rejects a third overlapping dish',()=>{
  const a=seat(bowl,house,cage,[house])
  const b=seat(water,house,cage,[house,a])
  expect(a.props.elevationCm).toBeCloseTo(9.8)
  expect(b.props.supportId).toBe(house.uid)
  expect(collisionPairs([house,a,b],0)).toEqual([])
  expect(seat({...water,uid:'second'},house,cage,[house,a,b],b)).toBeUndefined()
})
it('saves the local offset and rotates it with a translated host',()=>{
  const a=JSON.parse(JSON.stringify(seat(bowl,house,cage,[house])))
  const moved={...house,xCm:64,yCm:29,rotationDeg:90}
  const b=followSupport(a,moved,cage,[moved,a])
  expect(b.xCm).toBeCloseTo(64-(a.yCm-house.yCm))
  expect(b.yCm).toBeCloseTo(29+(a.xCm-house.xCm))
  expect(b.rotationDeg).toBe(90)
  expect(grounded(b).props).toEqual(bowl.props)
  expect(followSupport(a,null,cage,[])).toBeUndefined()
})
it('fits a toy on the ladder but respects the ceiling, cage edges and surface bounds',()=>{
  const toy=item('toy-willow-ball')
  expect(deck(ladder).height).toBeCloseTo(9.69)
  expect(seat(toy,ladder,cage,[]).props.elevationCm).toBeCloseTo(9.69)
  expect(seat(toy,ladder,{...cage,heightCm:31},[])).toBeUndefined()
  expect(seat(toy,{...ladder,xCm:-30},cage,[])).toBeUndefined()
  expect(seat({...toy,wCm:22},ladder,cage,[])).toBeUndefined()
  expect(canLift(ladder)).toBe(false)
  expect(canLift({type:'wheel'})).toBe(false)
  expect(canLift({type:'waterBottle'})).toBe(false)
})
