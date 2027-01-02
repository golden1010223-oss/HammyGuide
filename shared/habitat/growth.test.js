import {it,expect} from 'vitest'
import {sizeAt,monthSize} from './growth.js'
import {restoreSize,SUPPLY_STYLES} from './supplies.js'
import {constrain,validLayout} from './bounds.js'
const homes=SUPPLY_STYLES.filter(s=>s.category==='hideouts')
const cage={lengthCm:100,widthCm:50,heightCm:50,beddingDepthCm:25}
it('grows continuously at the month thresholds, then stops',()=>{
  ;[.72,.87,1,1].forEach((n,i)=>expect(monthSize(i+1)).toBeCloseTo(n))
  for(let i=1;i<=70;i++){
    expect(sizeAt(i)).toBeGreaterThan(sizeAt(i-1))
    expect(sizeAt(i)-sizeAt(i-1)).toBeLessThan(.009)
  }
})
it('upgrades the original houses once and keeps rotated homes inside the cage',()=>{
  expect(homes).toHaveLength(17)
  // The three newest homes were drawn at full size, so there is nothing to upgrade.
  const grown=homes.filter(s=>s.sourceSize)
  expect(grown).toHaveLength(14)
  for(const s of grown){
    const old={...s,...s.sourceSize,xCm:0,yCm:0,rotationDeg:30,uid:s.id}
    expect(validLayout(cage,[old])).toBe(false)
    const next=restoreSize(old)
    constrain(next,cage)
    expect(next.wCm).toBeGreaterThan(old.wCm)
    expect(restoreSize(next)).toEqual(next)
    expect(validLayout(cage,[next]),s.id).toBe(true)
    expect(validLayout(cage,[{...next,scale:.7}])).toBe(false)
  }
})
it('keeps the newest homes at full size and inside the cage',()=>{
  const added=homes.filter(s=>!s.sourceSize)
  expect(added.map(s=>s.id).sort()).toEqual(['hideout-coconut','hideout-hay-tunnel','hideout-log-cabin'])
  for(const s of added){
    const next=restoreSize({...s,xCm:0,yCm:0,rotationDeg:30,uid:s.id})
    constrain(next,cage)
    expect(next.wCm).toBe(s.wCm)
    expect(validLayout(cage,[next]),s.id).toBe(true)
  }
})
it('respects custom enlargement and leaves toys alone',()=>{
  const s=homes[0],a=restoreSize({...s,props:{...s.props,modelScale:1.1}})
  expect(a.wCm).toBeCloseTo(s.wCm*1.1,1)
  const toy=SUPPLY_STYLES.find(s=>s.type==='chew')
  expect(restoreSize({...toy,scale:.75})).toEqual({...toy,scale:.75})
})
