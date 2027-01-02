import {it,expect} from 'vitest'
import {core} from './core.js'
import {dimensions,headroom,validLayout,constrain} from './bounds.js'
import {canLift} from './levels.js'
import {SUPPLY_STYLES,supplyById} from './supplies.js'
const cage={lengthCm:100,widthCm:50,heightCm:50,beddingDepthCm:25}
const model=id=>({...structuredClone(supplyById(id)),uid:id,xCm:40,yCm:20})
it('only allows the bowls and three small toys to lift',()=>{
  expect(SUPPLY_STYLES.filter(canLift).map(i=>i.id).sort()).toEqual(['birch-puzzle','bowl-birch-dish','bowl-ceramic-carrot','bowl-ceramic-flower','bowl-terracotta','toy-chew-sticks','toy-willow-ball','water-ceramic-dish'])
  for(const i of SUPPLY_STYLES){
    const m=model(i.id)
    m.props.elevationCm=1
    expect(validLayout(cage,[m]),i.id).toBe(canLift(m))
  }
})
it('snaps a rotated, tilted object to its nearest wall and never beyond the lid',()=>{
  for(const [lengthCm,widthCm] of [[100,50],[120,60],[200,60],[65,48]]){
    const tank={...cage,lengthCm,widthCm}
    for(const rotationDeg of [-179,-90,0,45,177])for(const pitchDeg of [-70,0,60])for(const rollDeg of [-85,0,25]){
      const m=model('bowl-birch-dish')
      Object.assign(m,{rotationDeg,xCm:-250,yCm:500})
      Object.assign(m.props,{pitchDeg,rollDeg,elevationCm:90})
      expect(validLayout(tank,[m])).toBe(false)
      constrain(m,tank)
      expect(m.xCm).toBeCloseTo(dimensions(m).w/2)
      expect(m.yCm).toBeCloseTo(widthCm-dimensions(m).d/2)
      expect(m.props.elevationCm).toBeCloseTo(headroom(m,tank))
      expect(validLayout(tank,[m])).toBe(true)
    }
  }
})
it('rejects impossible, malformed or understated geometry',()=>{
  const item=model('birch-terrace')
  expect(validLayout(cage,[item])).toBe(true)
  for(const bad of [{wCm:1},{xCm:NaN},{hCm:99},{props:{...item.props,pitchDeg:90}}]){
    expect(validLayout(cage,[{...item,...bad}])).toBe(false)
  }
  expect(validLayout({...cage,widthCm:10},[item])).toBe(false)
})
it('responds to trust and personality and allows time for care to expire',()=>{
  expect(core.feeling(0,80,40,0)).toBe(0)
  expect(core.feeling(0,80,40,1)).toBe(1)
  expect(core.feeling(1,20,10,0)).toBe(2)
  expect(core.feeling(3,20,10,0)).toBe(3)
  expect(core.feeling(3,90,10,0)).toBe(2)
  expect(core.overdue(86400000,1,86400000)).toBe(0)
  expect(core.overdue(86400001,1,86400000)).toBe(1)
})
