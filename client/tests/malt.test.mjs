import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { makeMalt } from '../src/features/habitat/malt.js'
import { captureRig,poseHamster } from '../src/features/habitat/rig.js'
import { surfacePose } from '../src/features/habitat/movement.js'

function make(id='syrian',scale=1) {
  const {group}=makeMalt(T,id,'adult',{scale,plump:1},{fur:0xdd9966,belly:0xfff5dd})
  return captureRig(group)
}

test('All postures have finite world matrices and normalized skin weights',()=>{
  const rig=make()
  const w=rig.root.getObjectByName('Mantle').geometry.attributes.skinWeight
  for(let j=0;j<w.count;j++) assert.ok(Math.abs(1-w.getX(j)-w.getY(j)-w.getZ(j)-w.getW(j))<1e-6)
  for(const state of 'idle walk dig burrow peek groom eat scratch wheel pet drink bath rest'.split(' ')){
    for(let i=0;i<45;i++) poseHamster(rig,state,1/30,i*1000/30,false)
    rig.root.updateMatrixWorld(true)
    rig.root.traverse(x=>assert.ok(x.matrixWorld.elements.every(Number.isFinite),state+' / '+x.name))
  }
})

// Sample actual skinned, indexed face triangles against each toe and palm
// in its unit-sphere space. Ignore the separate fine guard hairs.
function checkFace(rig,label) {
  const mesh=rig.root.getObjectByName('Mantle'),geom=mesh.geometry
  rig.root.updateMatrixWorld(true)
  const pts=[], tri=new T.Triangle(), v=new T.Vector3(), origin=v.clone()
  for(let i=0;i<geom.userData.trunkPoints;i++){
    const p=v.clone().fromBufferAttribute(geom.attributes.position,i)
    if(p.z>.014 && p.y<.046) pts[i]=mesh.applyBoneTransform(i,p).applyMatrix4(mesh.matrixWorld)
  }
  const index=geom.index.array, box=new T.Box3()
  for(const paw of [rig.PawFL.node,rig.PawFR.node]){
    for(const finger of paw.children){
      // Conservative envelopes for the tapered claws and furred foot.
      const inv=finger.matrixWorld.clone()
      if(finger.name==='Claw'){
        inv.multiply(new T.Matrix4().makeTranslation(0,-.00056,.00196))
        inv.scale(new T.Vector3(.155,.18,.285))
      }else inv.scale(new T.Vector3(1.09,1.14,1.02))
      inv.invert()
      const local=pts.map(q=>q.clone().applyMatrix4(inv))
      for(let j=0;j<geom.userData.trunkIndices;j+=3){
        const a=local[index[j]],b=local[index[j+1]],c=local[index[j+2]]
        if(!a||!b||!c)continue
        box.min.copy(a).min(b).min(c)
        box.max.copy(a).max(b).max(c)
        if(box.distanceToPoint(origin)>.01)continue
        tri.set(a,b,c).closestPointToPoint(origin,v)
        assert.ok(v.length()>=.00998,label+' '+paw.name+' '+finger.name+' penetration fraction '+(1-v.length()*100))
      }
    }
  }
}
for(const [state,scale] of [['groom',1],['scratch',.58],['eat',.74]]){
  test(state+' lifts, bends and releases outside the chin',()=>{
    const rig=make('syrian',scale)
    for(let i=0;i<72;i++){
      poseHamster(rig,i<52?state:'idle',1/30,i*1000/30,false)
      checkFace(rig,state+' frame '+i)
    }
    assert.equal(rig.armL.lift,0)
  })
}
test('Surfacing exposes nose before shoulders and hindquarters',()=>{
  const rig=make()
  const first={}
  for(let i=0;i<=100;i++){
    const p=surfacePose(i/100,7.6)
    rig.exitPose=p
    rig.root.position.set(0,p.y,p.forward)
    rig.root.rotation.x=p.pitch
    poseHamster(rig,'peek',.0245,i*24.5,false)
    for(const part of ['Nose','EarL','Body','PawFL','PawBL']){
      if(rig[part].node.getWorldPosition(new T.Vector3()).y>0)first[part]??=i
    }
  }
  assert.ok(first.Nose<first.EarL && first.EarL<first.Body && first.PawFL<first.PawBL,JSON.stringify(first))
})

test('scrubbing and clip changes restore planted paws before sniffing',()=>{
  let rig=make()
  const planted=rig.PawFL.pos.clone()
  for(const state of ['groom','scratch','eat']){
    for(let i=0;i<70;i++)poseHamster(rig,state,1/60,i*1000/60,false)
    assert.ok(rig.PawFL.node.position.y>planted.y+.006)
    rig=captureRig(rig.root)
    for(let i=0;i<70;i++)poseHamster(rig,'sniff',1/60,i*1000/60,false)
    assert.ok(rig.PawFL.node.position.distanceTo(planted)<1e-7)
    assert.equal(rig.PawFR.node.position.y,planted.y)
    checkFace(rig,state+' to sniff')
  }
})
test('both inner claws touch the shell and the pads stay outside it',()=>{
  const rig=make(),v=new T.Vector3()
  for(let i=0;i<95;i++){
    poseHamster(rig,'eat',1/60,i*1000/60,false)
    if(i<44)continue
    rig.root.updateMatrixWorld(true)
    const inv=rig.snack.matrixWorld.clone().invert()
    for(const paw of [rig.PawFL.node,rig.PawFR.node]){
      let contact=Infinity
      for(const finger of paw.children){
        const pos=finger.geometry.attributes.position
        for(let k=0;k<pos.count;k++){
          const d=v.fromBufferAttribute(pos,k).applyMatrix4(finger.matrixWorld).applyMatrix4(inv).length()*100
          assert.ok(d>=.999,finger.name+' at '+i+' distance '+d)
          if(finger.name==='Claw')contact=Math.min(contact,d)
        }
      }
      assert.ok(contact<1.04,'missing grip '+contact)
    }
  }
})
test('the shoulder shares a watertight rim with the chest and deforms with its paw',()=>{
  const rig=make(),mesh=rig.root.getObjectByName('Mantle'),g=mesh.geometry
  const edges=new Map(),ix=g.index.array
  for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
    const a=ix[i+j],b=ix[i+(j+1)%3],k=Math.min(a,b)*100000+Math.max(a,b)
    edges.set(k,(edges.get(k)||0)+1)
  }
  for(const {rim} of g.userData.seams)rim.forEach((a,i)=>{
    const b=rim[(i+1)%rim.length]
    assert.equal(edges.get(Math.min(a,b)*100000+Math.max(a,b)),2)
  })
  assert.equal(rig.root.getObjectByName('ForeL'),undefined)
  for(let i=0;i<55;i++)poseHamster(rig,'scratch',1/60,i*1000/60,false)
  assert.ok(rig.armL.anchor.position.z>rig.armR.anchor.position.z)
})
test('live clip transitions keep hands outside the face',()=>{
  const rig=make()
  let i=0
  for(const state of ['sniff','scratch','sniff','groom','eat','sniff','walk','idle']){
    for(let j=0;j<38;j++){
      if(state==='walk')rig.root.position.z+=.34
      poseHamster(rig,state,1/24,i++*1000/24,false)
      checkFace(rig,state+' transition '+j)
    }
  }
})
test('approach the bowl from outside and avoid another prop',async()=>{
  const {approach,clearance}=await import('../src/features/habitat/approach.js')
  const home={type:'hide',xCm:43,yCm:24,wCm:17,dCm:16,rotationDeg:25}
  const bowl={type:'foodBowl',xCm:77,yCm:24,wCm:10,dCm:10}
  let a={x:10,z:24}
  const path=approach(a,{x:77,z:24},[bowl,home],{lengthCm:100,widthCm:50},1,'food')
  assert.ok(path.length>1)
  for(const b of path){
    for(let j=0;j<=50;j++)assert.ok(clearance(a.x+(b.x-a.x)*j/50,a.z+(b.z-a.z)*j/50,home)>4.35)
    a=b
  }
  const gap=clearance(a.x,a.z,bowl)
  assert.ok(gap>=7.5 && gap<8)
})



import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
import {supplyById} from '../../shared/habitat/supplies.js'
import {measureTrack,runningPose,prepareWheel,wheelSizes,sizedWheel} from '../src/features/habitat/wheel.js'

for(const id of ['wheel-acrylic-clear','wheel-birch-wood','wheel-pastel-mint']){
  for(const cm of [19,...wheelSizes])test(id+' · '+cm+' cm · fixed base and four paw pads follow the track',async()=>{
    const bytes=fs.readFileSync(new URL('../public/models/v3/props/'+id+'.glb',import.meta.url))
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
    scene.scale.setScalar(100)
    scene.updateMatrixWorld(true)
    const box=new T.Box3().setFromObject(scene), c=box.getCenter(new T.Vector3())
    scene.position.set(-c.x,-box.min.y,-c.z)
    const stand=scene.getObjectByName('stand'), original=stand.geometry
    const bottom=new T.Box3().setFromObject(stand).min.y
    const old=measureTrack(T,scene)
    prepareWheel(T,scene,cm)
    const track=measureTrack(T,scene)
    assert.ok(Math.abs(track.radius-old.radius*cm/19)<.001)
    assert.ok(Math.abs(track.offset-old.offset)<.001)
    assert.ok(Math.abs(new T.Box3().setFromObject(stand).min.y-bottom)<.001)
    if(cm!==19)assert.notEqual(stand.geometry,original)
    const actual=new T.Box3().setFromObject(scene).getSize(new T.Vector3())
    const {wCm,hCm,dCm}=sizedWheel(supplyById(id),cm)
    assert.ok(Math.abs(actual.x-wCm)<.06 && Math.abs(actual.y-hCm)<.11 && Math.abs(actual.z-dCm)<.06,JSON.stringify({actual,wCm,hCm,dCm}))
    assert.ok(Math.abs(track.base-3.45)<.52,JSON.stringify(track))
    for(const [breed,scale] of [['syrian',.56],['syrian',.82],['syrian',1],['winter-white',.415]]){
      const rig=make(breed,scale)
      rig.track=runningPose({xCm:50,yCm:25,scale:1,rotationDeg:0},track,rig.root.scale.x)
      rig.root.position.y=rig.track.height
      const mins=[Infinity,Infinity,Infinity,Infinity]
      for(let i=0;i<120;i++){
        poseHamster(rig,'wheel',1/60,i*1000/60,false)
        rig.root.updateMatrixWorld(true)
        for(const [j,k] of ['FL','FR','BL','BR'].entries()){
          const p=rig['Paw'+k].node.getWorldPosition(new T.Vector3())
          const floor=track.base+track.radius-Math.sqrt(track.radius**2-p.z**2)
          mins[j]=Math.min(mins[j],p.y-.34*rig.root.scale.x-floor)
        }
      }
      assert.ok(mins.every(v=>v>-.01 && v<.16),breed+' '+mins.join(','))
    }
  })
}


import {createMind,personality,newSeed} from '../src/features/habitat/mind.js'
test('Personality stays constant and reacts to different seeds, fatigue and blocked actions',()=>{
  const seed=newSeed()
  assert.deepEqual(personality(seed),personality(JSON.parse(JSON.stringify({seed})).seed))
  assert.notEqual(personality('ff336611').label, personality('119922ff').label)
  const brain=createMind('ff336611'), actions=['walk','rest','wheel','food','water','groom']
  brain.note('wheel')
  brain.note('wheel')
  const low=brain.sense(actions,50)
  assert.ok(low.energy<=12 && !low.choices.includes('wheel'))
  brain.note('rest')
  brain.avoid('groom')
  const restored=brain.sense(actions,35)
  assert.ok(restored.energy>low.energy)
  assert.ok(!restored.choices.includes('groom') && restored.blocked.includes('groom'))
  assert.ok(!restored.choices.includes('rest'))
})
test('Runtime contact guard detects a displaced palm against the animated cheek',()=>{
  const rig=make()
  for(let i=0;i<50;i++)poseHamster(rig,'groom',1/60,i*1000/60,false)
  assert.equal(rig.contact,false)
  const paw=rig.PawFL.node
  const mesh=rig.root.getObjectByName('Mantle')
  const pos=mesh.geometry.attributes.position,coord=new T.Vector3()
  let at=0,best=Infinity
  for(let j=0;j<mesh.geometry.userData.trunkPoints;j++){
    coord.fromBufferAttribute(pos,j)
    const d=coord.distanceToSquared(new T.Vector3(.015,.024,.061))
    if(d<best){at=j;best=d}
  }
  const target=mesh.getVertexPosition(at,new T.Vector3()).applyMatrix4(mesh.matrixWorld)
  const centre=paw.children.find(child=>child.name!=='Claw').getWorldPosition(new T.Vector3())
  paw.position.add(paw.parent.worldToLocal(target).sub(paw.parent.worldToLocal(centre)))
  assert.equal(rig.root.guardFace(rig),true)
  checkFace(rig,'corrected')
})


test('Both rear openings share the fur mesh and a continuous hock and heel',()=>{
  const rig=make()
  const coat=rig.root.getObjectByName('Mantle')
  const seams=coat.geometry.userData.seams
  assert.equal(seams.length,4)
  assert.equal(seams.filter(s=>s.hind).length,2)
  assert.equal(rig.root.getObjectByName('Ankle'),undefined)
  for(let i=0;i<100;i++){
    rig.root.position.z+=.18
    poseHamster(rig,'walk',1/60,i*1000/60,false)
    for(const side of ['L','R']){
      const paw=rig['PawB'+side].node
      const heel=rig.root.getObjectByName('Heel'+side)
      assert.ok(heel.position.distanceTo(paw.position)<.0014)
      assert.ok(rig.root.getObjectByName('Hock'+side).position.y>.003)
    }
  }
})
test('Grounded diagonal paws match travel speed at different frame rates',()=>{
  for(const fps of [30,60,120]){
    const rig=make()
    const previous={}
    let contacts=0
    for(let i=0;i<fps*2;i++){
      rig.root.position.z+=8/fps
      poseHamster(rig,'walk',1/fps,i*1000/fps,false)
      for(const [front,back] of [['FL','BR'],['FR','BL']]){
        const a=rig['Paw'+front], b=rig['Paw'+back]
        assert.ok(Math.abs(a.node.position.y-b.node.position.y)<1e-8)
        assert.ok(Math.abs((a.node.position.z-a.pos.z)-(b.node.position.z-b.pos.z))<1e-8)
        const z=rig.root.position.z+100*a.node.position.z
        if(i>fps && a.node.position.y===a.pos.y && previous[front]!==undefined){
          assert.ok(Math.abs(z-previous[front])<.001)
          contacts++
        }
        previous[front]=a.node.position.y===a.pos.y?z:undefined
      }
    }
    assert.ok(contacts>=fps*.75)
  }
})
test('Eating tucks both wrists in close to the chest across all four body types',()=>{
  for(const id of ['syrian','winter-white','campbell','roborovski']){
    const rig=make(id,id==='syrian'?1:.72)
    for(let i=0;i<70;i++)poseHamster(rig,'eat',1/60,i*1000/60,false)
    assert.equal(rig.snack.visible,true)
    for(const side of ['L','R']){
      const hand=rig['PawF'+side].node
      const chest=rig['arm'+side].anchor
      assert.ok(hand.position.distanceTo(chest.position)<.021)
    }
    checkFace(rig,id+' eating')
  }
})


test('Bites start after the paws arrive, pause, then settle on release',()=>{
  const rig=make()
  let peak=0
  for(let i=0;i<165;i++){
    poseHamster(rig,i<120?'eat':'idle',1/60,i*1000/60,false)
    if(i<35)assert.equal(rig.bite,0)
    if(i>95&&i<102)assert.ok(rig.bite<.25)
    peak=Math.max(peak,rig.MouthL.node.scale.y)
    assert.equal(rig.MouthL.node.scale.y,rig.MouthR.node.scale.y)
  }
  assert.ok(peak>1.24)
  assert.equal(rig.snack.visible,false)
  assert.ok(rig.bite<.001)
})

import { makeBirch } from '../src/features/habitat/birch.js'
import { SUPPLY_STYLES } from '../../shared/habitat/supplies.js'
import { bedLayers } from '../src/features/habitat/bedding.js'
test('Timber set fits the item dimensions, grounds at zero, and has finite vertices',()=>{
  const collection=SUPPLY_STYLES.filter(s=>s.id.startsWith('birch-'))
  assert.equal(collection.length,13)
  assert.equal(new Set(SUPPLY_STYLES.map(s=>s.id)).size,SUPPLY_STYLES.length)
  for(const item of collection){
    const m=makeBirch(T,item),box=new T.Box3().setFromObject(m)
    const size=box.getSize(new T.Vector3())
    assert.ok(Math.abs(box.min.y)<.0001,item.id)
    assert.ok(size.distanceTo(new T.Vector3(item.wCm,item.hCm,item.dCm))<.001,item.id)
    m.traverse(n=>{if(n.geometry)assert.ok(n.geometry.attributes.position.array.every(Number.isFinite))})
  }
})
test('Wood and soft paper surround optional pellets and preserve the surface height',()=>{
  for(const woodPercent of [0,20,55,75,125])for(const paperPellets of [false,true])for(const depth of [0,1,25,70]){
    const layers=bedLayers({heightCm:50,beddingDepthCm:depth,woodPercent,paperPellets})
    assert.ok(Math.abs(layers.reduce((sum,[,h])=>sum+h,0)-Math.min(depth,49.5))<1e-6)
    assert.deepEqual(layers.map(([k])=>k),!depth?[]:paperPellets?['wood','pellet','fluff']:['wood','fluff'])
  }
})
test('Seated posture raises the wrists, leaves the hind feet planted and keeps belly above bedding',()=>{
  const rig=make(),skin=rig.root.getObjectByName('Mantle'),v=new T.Vector3()
  for(let i=0;i<145;i++){
    poseHamster(rig,i<93?'eat':'idle',1/60,i*1000/60,false)
    rig.root.updateMatrixWorld(true)
    for(let j=0;j<skin.geometry.userData.trunkPoints;j+=2){
      skin.getVertexPosition(j,v).applyMatrix4(skin.matrixWorld)
      assert.ok(v.y>=-.01,'trunk '+i+' / '+v.y)
    }
    if(i>48&&i<93){
      assert.ok(rig.PawFL.node.position.y>.027)
      assert.ok(Math.abs(rig.PawBL.node.position.y-.0034)<.00001)
    }
  }
})

test('Washing turns the pads inward and traces distinct arcs without guard corrections',()=>{
  for(const rate of [15,24,30,60,90]){
    const rig=make(),point=new T.Vector3()
    let inner=Infinity,outer=0,low=Infinity,high=-Infinity
    for(let i=0;i<=3.15*rate;i++){
      poseHamster(rig,'groom',1/rate,1000*i/rate,false)
      assert.equal(rig.contact,false,'unexpected correction '+rate+' '+i)
      if(i/rate<.7)continue
      for(const side of ['L','R']){
        const paw=rig['PawF'+side].node,sign=side==='L'?1:-1
        const headFrame=rig.Head.node.matrixWorld.clone().invert().multiply(paw.matrixWorld)
        const pad=point.set(0,-1,0).transformDirection(headFrame)
        assert.ok(pad.x*sign<-.54 && pad.z<0,'pad faces cheek')
        point.setFromMatrixPosition(headFrame)
        inner=Math.min(inner,Math.abs(point.x));outer=Math.max(outer,Math.abs(point.x))
        low=Math.min(low,point.y);high=Math.max(high,point.y)
        for(const toe of paw.children){
          const pos=toe.geometry.attributes.position
          for(let j=0;j<pos.count;j++){
            point.fromBufferAttribute(pos,j).applyMatrix4(toe.matrix).applyMatrix4(headFrame)
            assert.ok(sign*point.x>0,'hands crossed')
            assert.ok(Math.hypot(point.x/.0028,(point.y+.0057)/.0019,(point.z-.0497)/.0019)>1,'nose')
          }
        }
      }
    }
    assert.ok(outer-inner>.011 && high-low>.014,'stroke must spread out and return')
  }
})
test('The nose projects forward of the eyes and the muzzle narrows toward the tip',()=>{
  const rig=make(),skin=rig.root.getObjectByName('Mantle')
  assert.ok(rig.muzzleGroup.pos.z-rig.EarL.pos.z>.04)
  assert.ok(rig.muzzleGroup.pos.z-rig.eyes[0].position.z>.018)
  const v=new T.Vector3(),g=skin.geometry
  const widths=[.045,.053,.060,.066].map(z=>{
    let width=0
    for(let i=0;i<g.userData.trunkPoints;i++){
      v.fromBufferAttribute(g.attributes.position,i)
      if(Math.abs(v.z-z)<.0015)width=Math.max(width,Math.abs(v.x))
    }
    return width
  })
  for(let i=1;i<widths.length;i++)assert.ok(widths[i]>0 && widths[i]<widths[i-1],JSON.stringify(widths))
})



test('age scales the actual rig proportionally across species',()=>{
  for(const [id,scale] of [['syrian',1],['winter-white',.74],['campbell',.7],['roborovski',.58]]){
    for(const [stage,k] of [['baby',.72],['juvenile',.87],['adult',1]]){
      const {group}=makeMalt(T,id,stage,{scale,plump:1},{fur:0xdd9966,belly:0xfff5dd})
      assert.ok(Math.abs(group.scale.x-k*scale)<1e-6)
      assert.equal(group.scale.z,group.scale.x)
    }
  }
})
