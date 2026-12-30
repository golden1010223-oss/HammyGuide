import {test,expect} from 'vitest'
import {routine,hasStaple,cleanName} from './routine.js'
import {setDepth,depths,validDepth} from './substrate.js'
import {divePose} from '../../client/src/features/habitat/movement.js'
test('name must contain visible text',()=>{
  expect(cleanName('　 \u200b\n')).toBe('')
  expect(cleanName('  豆花　')).toBe('豆花')
})
test('only a main meal counts and the timestamp survives another event',()=>{
  expect(hasStaple([])).toBe(false)
  expect(hasStaple(['egg','carrot'])).toBe(false)
  expect(hasStaple(['egg','pellets'])).toBe(true)
  const t=Date.now(),life={clumps:[1],sand:t,meal:t,event:t,water:t}
  const tasks=routine(life,t+1000,{title:'test'})
  expect(tasks[1].remaining).toBe('24 小時')
  expect(routine(life,t+86399999,null)[1].remaining).toBe('1 分')
  expect(tasks.filter(a=>a.done)).toHaveLength(4)
  expect(tasks.filter(a=>a.active).map(a=>a.id)).toEqual(['sand','event'])
  expect(routine(life,t+86400001,null).some(a=>a.done)).toBe(false)
})
test('independent depths migrate, add, clamp and validate',()=>{
  const old={heightCm:60,beddingDepthCm:20,woodPercent:60}
  expect(depths(old)).toEqual({woodDepthCm:12,paperDepthCm:8})
  const c=setDepth(setDepth(old,'paperDepthCm',17),'woodDepthCm',13)
  expect(c.beddingDepthCm).toBe(30)
  expect(setDepth(c,'paperDepthCm',99).beddingDepthCm).toBe(59)
  expect(validDepth({...c,paperDepthCm:19})).toBe(false)
  expect(validDepth(c)).toBe(true)
})
test('nose leads, body follows and settles level at depth',()=>{
  expect(divePose(.2,7,1).pitch).toBeGreaterThan(.15)
  let y=0
  for(let i=0;i<=100;i++){
    const d=divePose(i/100,7,.56)
    expect(d.y).toBeLessThanOrEqual(y)
    expect(d.forward).toBeLessThan(1.6)
    y=d.y
  }
  expect(y).toBe(-7)
  expect(divePose(1,7,1).pitch).toBe(0)
})
