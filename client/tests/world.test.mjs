import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createTerrain,swell} from '../src/features/habitat/terrain.js'
import {walkIn,denSpots,roomFor} from '../src/features/habitat/den.js'
import {planBurrow,footing} from '../src/features/habitat/burrow.js'
import {makeMalt} from '../src/features/habitat/malt.js'
import {captureRig,poseHamster} from '../src/features/habitat/rig.js'
import {isCraft,makeCraft} from '../src/features/habitat/crafts.js'
import {SUPPLY_STYLES} from '../../shared/habitat/supplies.js'

const cage={lengthCm:120,widthCm:60,heightCm:60,beddingDepthCm:26}
const house=(style,x,z,rotationDeg=0)=>{
  const s=SUPPLY_STYLES.find(s=>s.id===style)
  return {...s,uid:style,xCm:x,yCm:z,rotationDeg,props:{...s.props,style}}
}
test('The bedding has hills but stays level under a house',()=>{
  const item=house('birch-cottage',60,25),ground=createTerrain(cage,[item]),h=[]
  for(let x=2;x<118;x+=3)for(let z=2;z<58;z+=3)h.push(ground.height(x,z))
  assert.ok(h.every(Number.isFinite))
  assert.ok(Math.max(...h)-Math.min(...h)>.6*swell(cage))
  const under=[[60,25],[56,22],[64,28]].map(([x,z])=>ground.height(x,z))
  assert.ok(Math.max(...under)-Math.min(...under)<.05)
})
test('Every walk-in house has a doorway outside and a resting place inside',()=>{
  const ids=SUPPLY_STYLES.filter(s=>walkIn(house(s.id,60,30)))
  assert.ok(ids.length>=15)
  for(const {id} of ids)for(const turn of [0,90,215]){
    const item=house(id,60,30,turn),spot=denSpots(item,.87)
    const far=p=>Math.hypot(p.x-60,p.z-30)
    assert.ok(far(spot.front)>far(spot.inside),id)
    assert.equal(typeof roomFor(spot.front,cage,.87),'boolean')
  }
})
test('A burrow runs from the surface down to a chamber inside the bedding',()=>{
  const plan=planBurrow(cage,[],.87)
  assert.ok(plan)
  for(const p of plan.path.slice(4)){
    assert.ok(p.x>0&&p.x<cage.lengthCm&&p.y-p.r>0,JSON.stringify(p))
  }
  assert.ok(footing(plan,0).y-footing(plan,plan.length).y>8)
  assert.equal(planBurrow({...cage,beddingDepthCm:6},[],.87),null)
})
test('The mouth opens for a yawn, closes again, and keeps its surface finite',()=>{
  for(const [id,scale] of [['syrian',1],['winter-white',.72],['roborovski',.72]]){
    const rig=captureRig(makeMalt(T,id,'adult',{scale,plump:1},{fur:0xdd9966,belly:0xfff5dd},1,4).group)
    const snout=rig.root.getObjectByName('Snout'),peak=[]
    assert.ok([...snout.geometry.attributes.position.array].every(Number.isFinite),id)
    for(const a of snout.geometry.morphAttributes.position)assert.ok([...a.array].every(Number.isFinite),id)
    for(let i=0;i<140;i++){poseHamster(rig,'yawn',1/60,i*16.7,false);peak.push(snout.morphTargetInfluences[0])}
    assert.ok(Math.max(...peak)>.8,id)
    for(let i=0;i<90;i++)poseHamster(rig,'idle',1/60,2400+i*16.7,false)
    assert.ok(snout.morphTargetInfluences[0]<.3,id)
  }
})
test('New supplies build to the size their catalogue entry gives',()=>{
  const crafts=SUPPLY_STYLES.filter(s=>isCraft(s.id))
  assert.equal(crafts.length,11)
  assert.equal(SUPPLY_STYLES.length,48)
  for(const style of crafts){
    const size=new T.Box3().setFromObject(makeCraft(T,style)).getSize(new T.Vector3())
    assert.ok(size.x<=style.wCm*1.12&&size.z<=style.dCm*1.12&&size.y<=style.hCm*1.12,style.id+JSON.stringify(size))
  }
})
