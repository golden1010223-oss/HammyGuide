import {footOnTrack} from './wheel.js'
import { positionArms } from './movement.js'
/** Articulated hamster motion. Rest poses come from the v3 GLB node matrices. */

const NODES = [
  'HamsterRoot', 'Belly', 'Body', 'Head', 'EarL', 'EarR',
  'PawFL', 'PawFR', 'PawBL', 'PawBR', 'HipL','HipR','Tail',
  'MuzzlePuffL', 'MuzzlePuffR', 'MouthPhiltrum', 'LowerLip', 'MouthL', 'MouthR', 'Nose', 'muzzleGroup',
]

export function lerpAngle(current, target, t) {
  let delta = target - current
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  return current + delta * t
}

// Capture a model's original transforms only once. Scrubbing or choosing a
// new clip must never reinterpret a paw near the nose as a planted paw.
const restPoses=new WeakMap()
export function captureRig(root) {
  if(root.userData.malt){
    if(!restPoses.has(root)){
      const rest=[]
      root.traverse(n=>rest.push([n,n.position.clone(),n.quaternion.clone(),n.scale.clone(),n.visible]))
      restPoses.set(root,rest)
    }else for(const [n,p,q,s,v] of restPoses.get(root)){
      n.position.copy(p);n.quaternion.copy(q);n.scale.copy(s);n.visible=v
    }
  }
  const rig = { shadow:root.getObjectByName('FloorShadow'), malt: root.userData.malt, root, snack: root.getObjectByName("Seed"), eyes: ["EyeL","EyeR"].map(n => root.getObjectByName(n)), phase: 0, walk: 0, sit: 0, scratchSide: 1, unit: 1 }
  for (const name of NODES) {
    const node = root.getObjectByName(name)
    if (!node) continue
    rig[name] = {
      node,
      quat: node.quaternion.clone(),
      pos: node.position.clone(),
      scale: node.scale.clone(),
    }
  }
  rig.unit = Math.max(0.72, Math.abs(rig.PawFL?.pos.y || 0.02263) / 0.02263)
  return rig
}

function reset(part) {
  if (!part) return
  part.node.quaternion.copy(part.quat)
  part.node.position.copy(part.pos)
  part.node.scale.copy(part.scale)
}

function turn(part, x, y, z) {
  if (!part) return
  part.node.rotateX(x)
  part.node.rotateY(y)
  part.node.rotateZ(z)
}

function shift(part, x, y, z) {
  if (!part) return
  part.node.position.x += x
  part.node.position.y += y
  part.node.position.z += z
}

function ears(rig, time, amount = 1) {
  const twitch = Math.sin(time / 180)
  if (twitch > 0.9) {
    turn(rig.EarL, 0, 0, 0.16 * amount)
    turn(rig.EarR, 0, 0, -0.12 * amount)
  } else {
    turn(rig.EarL, 0, 0, Math.sin(time / 700) * 0.05 * amount)
    turn(rig.EarR, 0, 0, Math.sin(time / 760 + 1) * 0.05 * amount)
  }
}

function flattenEars(rig, amount = 1) {
  turn(rig.EarL, 0.42 * amount, 0, 0.18 * amount)
  turn(rig.EarR, 0.42 * amount, 0, -0.18 * amount)
}

function tuckPaws(rig, wash = 0) {
  turn(rig.PawFL, -0.28 + wash * 0.1, 0.1, 0.06)
  turn(rig.PawFR, -0.28 - wash * 0.1, -0.1, -0.06)
  shift(rig.PawFL, 0.0012, 0.0024, 0.0016)
  shift(rig.PawFR, -0.0012, 0.0024, 0.0016)
}

function snapshot(rig) {
  const pose = {}
  for (const name of NODES) {
    const part = rig[name]
    if (!part) continue
    pose[name] = {
      quat: part.node.quaternion.clone(),
      pos: part.node.position.clone(),
      scale: part.node.scale.clone(),
    }
  }
  return pose
}

function blendPose(rig, from, alpha) {
  if (!from || alpha >= 0.999) return
  for (const name of NODES) {
    const part = rig[name]
    const prev = from[name]
    if (!part || !prev) continue
    part.node.quaternion.slerp(prev.quat, 1 - alpha)
    part.node.position.lerp(prev.pos, 1 - alpha)
    part.node.scale.lerp(prev.scale, 1 - alpha)
  }
}

export function poseHamster(rig, state, dt, time, reduced) {
  if (!rig?.Body) return
  if (rig.malt) return poseMalt(rig, state, dt, time / 1000, reduced)
  const from = snapshot(rig)
  for (const name of NODES) reset(rig[name])
  if (reduced) return

  const walking = state === 'walk' || state === 'seek' || state === 'come'
  const running = state === 'run' || state === 'flee'
  const wheeling = state === 'wheel' || state === 'wheelRun'
  const eating = state === 'eat'
  const drinking = state === 'drink' || state === 'drinkDish'
  const sipping = state === 'drinkDish'
  const scratching = state === 'scratch'
  const grooming = state === 'groom'
  const petting = state === 'pet'
  const cuddling = state === 'cuddle'
  const startling = state === 'startle'
  const sniffing = state === 'sniff' || state === 'peek'
  const sitting = eating || grooming || petting || cuddling || state === 'hop' || state === 'rest' || state === 'hide'

  rig.sit += ((sitting ? 1 : 0) - rig.sit) * Math.min(1, dt * 6)

  const cadence = wheeling ? 16 : running ? 13 : walking ? (state === 'walk' ? 6.4 : 8.2) : 2.2
  rig.phase += dt * cadence
  const swing = Math.sin(rig.phase)

  const breath = Math.sin(time / 420) * 0.028
  rig.Body.node.scale.y = rig.Body.scale.y * (1 + breath)
  rig.Body.node.scale.x = rig.Body.scale.x * (1 + breath * 0.4)
  rig.Body.node.scale.z = rig.Body.scale.z * (1 + breath * 0.25)

  if (walking || running || wheeling) {
    const stride = wheeling ? 0.62 : running ? 0.52 : 0.32
    turn(rig.PawFL, swing * stride, 0, 0)
    turn(rig.PawBR, swing * stride, 0, 0)
    turn(rig.PawFR, -swing * stride, 0, 0)
    turn(rig.PawBL, -swing * stride, 0, 0)
    const bounce = wheeling ? 0.004 : running ? 0.005 : 0.0025
    rig.Body.node.position.y += Math.abs(swing) * bounce
    turn(rig.Body, running ? 0.08 : walking ? 0.03 : 0.05, 0, swing * (running ? 0.04 : 0.055))
    rig.Body.node.scale.z *= 1 + Math.abs(swing) * (walking ? 0.025 : 0.015)
    rig.Body.node.scale.x *= 1 - Math.abs(swing) * 0.012
    turn(rig.Head, (walking ? 0.06 : 0.02) + Math.sin(rig.phase * 0.5) * (walking ? 0.06 : 0.03), Math.sin(rig.phase * 0.35) * 0.06, 0)
    turn(rig.Tail, 0, swing * (running ? 0.16 : 0.1), 0)
    if (state === 'flee') flattenEars(rig, 0.85)
    else ears(rig, time, running ? 1.1 : 0.75)
  } else if (!sitting && !drinking && !scratching && !sniffing && !startling) {
    turn(rig.Head, Math.sin(time / 900) * 0.04, Math.sin(time / 1400) * 0.16, 0)
    turn(rig.Tail, 0, Math.sin(time / 520) * 0.2, 0)
    ears(rig, time)
  }

  if (rig.sit > 0.02 && !grooming && !eating && !petting && !cuddling) {
    turn(rig.Body, -0.28 * rig.sit, 0, 0)
    rig.Body.node.position.y += 0.004 * rig.sit
    if (state === 'rest' || state === 'hide') {
      turn(rig.Head, 0.18 * rig.sit, 0, 0)
    }
  }

  if (eating) {
    const nibble = Math.sin(time / 80)
    turn(rig.Body, -0.34, 0, 0)
    rig.Body.node.position.y += 0.004
    rig.Body.node.scale.y *= 0.96
    rig.Body.node.scale.z *= 1.04
    turn(rig.Head, 0.08 + nibble * 0.05, 0, 0)
    if (rig.muzzleGroup) {
      turn(rig.muzzleGroup, nibble * 0.04, 0, 0)
      rig.muzzleGroup.node.scale.z *= 1.02
    }
    tuckPaws(rig, nibble)
    turn(rig.MouthL, 0, 0, nibble * 0.1)
    turn(rig.MouthR, 0, 0, -nibble * 0.1)
    turn(rig.MuzzlePuffL, 0, nibble * 0.06, 0)
    turn(rig.MuzzlePuffR, 0, -nibble * 0.06, 0)
    ears(rig, time, 1)
  }

  if (drinking) {
    const lap = Math.sin(time / 90)
    if (sipping) {
      turn(rig.Body, 0.1, 0, 0)
      turn(rig.Head, 0.28 + lap * 0.06, 0, 0)
    } else {
      turn(rig.Body, -0.08, 0, 0)
      turn(rig.Head, -0.42 + lap * 0.06, 0, 0)
    }
    turn(rig.MouthPhiltrum, lap * 0.1, 0, 0)
    ears(rig, time, 0.7)
  }

  if (scratching) {
    const side = rig.scratchSide < 0 ? -1 : 1
    const scratch = Math.sin(time / 48)
    const paw = side > 0 ? rig.PawBR : rig.PawBL
    turn(rig.Body, -0.06, 0.28 * side, 0.18 * side)
    turn(rig.Head, 0.04, 0.18 * side, 0.14 * side)
    turn(paw, -0.55 + scratch * 0.28, 0.12 * side, 0.32 * side)
    shift(paw, side * 0.002, 0.003, 0.002)
    turn(rig.EarL, 0, 0, side > 0 ? 0.05 : 0.22 + scratch * 0.1)
    turn(rig.EarR, 0, 0, side > 0 ? -0.22 - scratch * 0.1 : -0.05)
  }

  if (grooming) {
    const wash = Math.sin(time / 78)
    const bob = Math.sin(time / 130)
    turn(rig.Body, -0.3, 0, wash * 0.018)
    rig.Body.node.position.y += 0.003
    rig.Body.node.scale.y *= 0.94
    rig.Body.node.scale.x *= 1.04
    rig.Body.node.scale.z *= 1.03
    turn(rig.Head, 0.18 + bob * 0.05, wash * 0.04, 0)
    if (rig.muzzleGroup) turn(rig.muzzleGroup, 0.04 + wash * 0.03, 0, 0)
    tuckPaws(rig, wash)
    turn(rig.MuzzlePuffL, wash * 0.08, 0.05, 0)
    turn(rig.MuzzlePuffR, -wash * 0.08, -0.05, 0)
    ears(rig, time, 1.05)
  }

  if (petting) {
    const lean = Math.sin(time / 180)
    turn(rig.Body, -0.16, 0, lean * 0.04)
    turn(rig.Head, 0.08 + lean * 0.05, lean * 0.06, 0)
    ears(rig, time, 1.2)
    turn(rig.Tail, 0, Math.sin(time / 180) * 0.22, 0)
  }

  if (cuddling) {
    const wiggle = Math.sin(time / 150)
    rig.Body.node.scale.y *= 0.78
    rig.Body.node.scale.x *= 1.1
    rig.Body.node.scale.z *= 1.08
    rig.Body.node.position.y -= 0.004
    turn(rig.Body, 0.08, 0, wiggle * 0.05)
    turn(rig.Head, 0.12, wiggle * 0.05, 0)
    turn(rig.PawFL, 0.12, 0.08, 0.04)
    turn(rig.PawFR, 0.12, -0.08, -0.04)
    ears(rig, time, 0.7)
    turn(rig.Tail, 0, wiggle * 0.18, 0)
  }

  if (startling) {
    turn(rig.Body, 0.06, 0, 0)
    rig.Body.node.scale.y *= 0.94
    turn(rig.Head, -0.08, 0, 0)
    flattenEars(rig, 1)
  }

  if (sniffing) {
    const twitch = Math.sin(time / 70)
    turn(rig.Head, 0.16 + Math.sin(time / 100) * 0.1, Math.sin(time / 240) * 0.1, 0)
    rig.Body.node.scale.z *= 1.035
    turn(rig.EarL, 0.06, 0, 0.06)
    turn(rig.EarR, 0.06, 0, -0.06)
    if (rig.muzzleGroup) {
      turn(rig.muzzleGroup, twitch * 0.05, 0, 0)
      rig.muzzleGroup.node.scale.setScalar(1 + twitch * 0.02)
    }
  }

  if (state === 'hide' || state === 'rest') {
    turn(rig.Head, 0.22, 0, 0)
    rig.Body.node.scale.y *= 0.96
  }

  if (state === 'bath') {
    turn(rig.Body, 0, 0, Math.sin(time / 140) * 0.18)
    rig.Body.node.position.y += Math.abs(Math.sin(time / 120)) * 0.002
  }

  if (state === 'dig' || state === 'burrow') {
    const scoop = Math.sin(time / (state === 'dig' ? 52 : 90))
    const kick = Math.sin(time / 58)
    turn(rig.Body, state === 'burrow' ? 0.12 : 0.28, 0, scoop * 0.03)
    turn(rig.Head, state === 'burrow' ? -0.06 : 0.18, 0, 0)
    turn(rig.PawFL, -0.45 + scoop * 0.28, 0.1, 0.08)
    turn(rig.PawFR, -0.45 - scoop * 0.28, -0.1, -0.08)
    shift(rig.PawFL, 0.001, scoop * 0.002, 0.0015)
    shift(rig.PawFR, -0.001, -scoop * 0.002, 0.0015)
    turn(rig.PawBL, kick * 0.4, 0, 0)
    turn(rig.PawBR, -kick * 0.4, 0, 0)
    ears(rig, time, state === 'burrow' ? 0.4 : 1)
  }

  if (state === 'peek') {
    turn(rig.Head, -0.08 + Math.sin(time / 280) * 0.06, Math.sin(time / 420) * 0.14, 0)
    ears(rig, time, 1.15)
  }

  if (rig.Nose && state !== 'sniff' && state !== 'peek') {
    turn(rig.Nose, Math.sin(time / 160) * 0.04, 0, 0)
  }

  if (rig.poseState !== state) {
    rig.poseState = state
    rig.poseBlend = 0
  }
  rig.poseBlend = Math.min(1, (rig.poseBlend || 0) + Math.max(dt, 0.001) / 0.22)
  const eased = rig.poseBlend * rig.poseBlend * (3 - 2 * rig.poseBlend)
  blendPose(rig, from, eased)
}

export function stepLength(rig){
  return .040*rig.HamsterRoot.node.scale.z*rig.root.scale.x
}

// Movement is measured on the floor, independent of refresh rate.
function poseMalt(rig,state,dt,t,reduced) {
  const {Body,Head,root}=rig
  const {x,z}=root.position
  const stride=stepLength(rig)
  const distance=Math.hypot(x-(rig.x??x),z-(rig.z??z))
  rig.x=x;rig.z=z
  const wheel=state==='wheel'||state==='wheelRun'
  const moving=wheel||(['seek','walk','come','flee','run'].includes(state)&&distance>.0001)
  const ease=1-Math.exp(-Math.min(.08,dt)*15)
  const damp=(a,b)=>a+(b-a)*ease
  const eat=state==='eat',wash=state==='groom',asleep=['rest','hide','burrow'].includes(state)
  const startled=['startle','flee'].includes(state)
  const sin=Math.sin,pi=Math.PI
  const wheelRate=rig.track?.rate??3.8
  if(moving) rig.phase=(rig.phase+(wheel?dt*wheelRate:distance/stride))%1
  const usingPaws=eat||wash||state==='scratch'
  const lifting=Math.max(rig.armL?.lift||0,rig.armR?.lift||0)
  // Settle down as the paws retract. Avoid a long straight supporting
  // foreleg between the last rub and the first planted step.
  const sitTarget=usingPaws?1:Math.min(1,lifting*1.36)
  rig.sit+=(sitTarget-rig.sit)*(1-Math.exp(-dt*(usingPaws?6.6:18)))
  rig.walk=damp(rig.walk,moving?1:0)
  const wave=sin(2*pi*rig.phase),sit=rig.sit, motion=reduced?0:1
  const sniffTime=t%3.76
  const idle=rig.listening=damp(rig.listening||0,motion*(state==='idle'||state==='sniff'?1:0))
  const curious=rig.curious=damp(rig.curious||0,state==='listen'?motion:0)
  const listen=curious*.95+idle*Math.max(0,sin(t*1.25+.8))**4
  const search=idle*(.35+.65*sin(t*.77)**2)*sin(t*1.47+.42*sin(3.8*t))
  const sniff=motion*(asleep?0:state==='sniff'?1:sniffTime<.73?sin(pi*sniffTime/.73)**2:0)
  // A short flurry of bites, a pause, then a second flurry. Wait for
  // both hands to reach the shell before starting the jaw cycle.
  const grip=Math.min(rig.armL?.lift||0,rig.armR?.lift||0)
  rig.biteTime=eat&&grip>.97?(rig.biteTime||0)+dt:0
  const b=rig.biteTime%1.93
  const burst=Math.min(1,b*9,Math.max(0,(.89-b)*8))+Math.max(0,Math.min(1,(b-1.08)*9,(1.68-b)*8))
  const bite=motion*burst*(.5-.5*Math.cos(25*b+.36*sin(9*b)))
  const nibble=rig.bite=damp(rig.bite||0,bite)
  // The pelvis bears the weight before the paws curl. On release,
  // unwind with the wrists instead of dropping the chest in one frame.
  const seated=rig.seated=damp(rig.seated||0,(eat||wash?1:0)*Math.min(1,lifting*2.1))
  const brush=rig.brush=damp(rig.brush||0,Math.max(rig.armL?.sweep||0,rig.armR?.sweep||0))
  const rock=seated*motion*sin(4.6*t)*.00052
  const breath=motion*sin(t*3.35)*.014
  const y=Body.node.position
  y.y=damp(y.y,Body.pos.y+sit*.0026+.0019*seated*(1-seated)+seated*.0063+rock-(asleep?.003:0)+motion*rig.walk*.0012*wave*wave)
  y.z=Body.pos.z-.0084*seated
  Body.node.rotation.x=damp(Body.node.rotation.x,-.278*sit-.307*seated+(state==='pet'?-.07:0))
  Body.node.rotation.z=damp(Body.node.rotation.z,motion*(rig.walk*.032*wave-.010*seated*sin(3*t))+(state==='bath'?.13*sin(16*t):0))
  Body.node.scale.y=damp(Body.node.scale.y,1+breath-(asleep?.085:0))
  Body.node.scale.x=1+breath*.45
  if(state!==rig.lastState){rig.lastState=state;rig.since=0}
  rig.since+=dt
  // Two short habits between activities: a long stretch and a quick shake.
  const reachOut=rig.reachOut=damp(rig.reachOut||0,state==='stretch'?motion*sin(pi*Math.min(1,rig.since/1.7))**2:0)
  const shiver=state==='shake'?motion*sin(pi*Math.min(1,rig.since/.85))*sin(44*rig.since):0
  Body.node.rotation.z+=.13*shiver
  Body.node.rotation.x+=.1*reachOut
  y.y-=.0022*reachOut
  const gather=rig.sit*rig.sit
  const eatingPose=rig.feeding=damp(rig.feeding||0,eat?1:0)
  Head.node.position.z=Head.pos.z-.0156*gather-.0017*eatingPose+.0020*seated-.0018*brush
  Head.node.position.y=Head.pos.y+.0019*gather+.0014*eatingPose+.0043*seated-.0006*brush
  Body.node.scale.x+=.035*gather
  Body.node.scale.z=1-.075*gather+.07*reachOut
  // Settle the belly onto the bedding and transfer weight to the haunches.
  rig.Belly.node.position.y=rig.Belly.pos.y-.009*gather-.0085*seated**3+.0031*gather*(1-seated)
  rig.Belly.node.position.z=rig.Belly.pos.z+.0016*gather
  const pitch=state==='drink'?-.3:state==='drinkDish'?.21:asleep?.16:state==='pet'?-.1:0
  Head.node.rotation.x=damp(Head.node.rotation.x,pitch-.085*listen+.025*nibble+.553*sit+.095*eatingPose+.172*seated+.194*brush+.044*sniff*(1-sit)-.06*rig.walk+(state==='peek'?rig.exitPose?.head||0:state==='dig'?.15+.055*motion*sin(t*13):0))
  Head.node.rotation.y=damp(Head.node.rotation.y,(asleep||eat?0:motion*(.095-.064*sit)*sin(t*1.49))+.115*search+.29*curious*sin(t*2.7)+(rig.lookTurn||0)*(1-sit))
  Head.node.rotation.z=damp(Head.node.rotation.z,state==='scratch'?.040*rig.scratchSide:state==='pet'?.1:.047*search+curious*.13*sin(t*2.7+.25))
  rig.muzzleGroup.node.position.y=rig.muzzleGroup.pos.y+.00027*sniff*sin(31*t)+.00032*nibble
  for(const lip of [rig.MouthL,rig.MouthR]){
    lip.node.position.y=lip.pos.y+.00024*nibble
    lip.node.scale.y=1+.50*nibble
    lip.node.scale.x=1-.08*nibble
  }
  rig.snout??=root.getObjectByName('Snout')
  // Mouth: bites while eating, tiny lip twitches when sniffing, a slow wide yawn.
  const yawn=rig.yawn=damp(rig.yawn||0,state==='yawn'?motion*sin(pi*Math.min(1,rig.since/2.2))**1.4:0)
  if(rig.snout){
    const shape=rig.snout.morphTargetInfluences
    // At rest the lips stay a hair apart, and the nose never stops working.
    const quiver=motion*(.5+.5*sin(t*23))*(.25+.75*Math.max(0,sin(t*.9))**3)
    shape[0]=Math.min(1.15,.10+.72*nibble+1.1*yawn+.10*sniff*(.5+.5*sin(31*t))+.04*quiver)
    shape[1]=Math.min(1.3,.55*quiver+sniff*(.5+.5*sin(31*t))+.5*nibble)
    for(const [key,sign] of [['L',1],['R',-1]]){
      const hair=rig['whiskers'+key]??=root.getObjectByName('Whiskers'+key)
      if(hair)hair.rotation.y=sign*(.10*quiver+.16*sniff*sin(31*t)-.18*yawn)
    }
  }
  Head.node.rotation.x-=.05*yawn
  rig.LowerLip.node.position.y=rig.LowerLip.pos.y-.00058*nibble
  rig.LowerLip.node.scale.y=rig.LowerLip.scale.y+.06*nibble
  const blink=asleep?1:motion*Math.max(0,1-Math.abs((t%4.63)-.18)/.095)
  for(const eye of rig.eyes) eye.scale.y=damp(eye.scale.y,.497*(1-.96*Math.max(blink,.91*brush)))
  const reveal=rig.reveal=Math.max(0,Math.min(1,(rig.reveal||0)+(eat&&grip>.81?1:-1)*dt*10))
  rig.snack.visible=reveal>0
  const size=reveal*reveal*(3-2*reveal)
  rig.snack.scale.set(.375*size,.69*size,.24*size)
  rig.snack.position.y=-.0155+nibble*.00053
  rig.snack.position.z=.0545-.00019*nibble
  for(const sign of [-1,1]){
    const suffix=sign===1?'L':'R', ear=rig['Ear'+suffix]
    ear.node.rotation.x=damp(ear.node.rotation.x,-.26-.41*brush+.23*curious-(startled?.78:0)+motion*.17*Math.max(0,sin(t*3.3+sign+.67*sin(t*1.86)))**16)
    for(const hind of [false,true]){
      const p=rig['Paw'+(hind?'B':'F')+suffix], node=p.node
      // Diagonal pairs alternate. Both paws travel back at the speed of the floor.
      const phase=(rig.phase+((sign>0)!==hind?.5:0))%1
      const stance=wheel?.53:.61
      const swing=Math.max(0,(phase-stance)/(1-stance))
      const reach=stance*.5-phase+swing*swing*(3-2*swing)
      const toeOff=sin(swing*pi)**2
      const lift=(wheel?.0042:.0036)*rig.walk*toeOff
      const scoop=state==='peek'?(rig.exitPose?.step||0):state==='dig'?sin(t*20):0
      node.position.copy(p.pos)
      node.position.y+=lift+Math.max(0,sign*scoop)*(hind?.006:.0019)
      if(hind){
        node.position.z+=.0095*seated
        node.position.x+=sign*.0029*seated
      }
      node.position.z+=.040*reach*rig.walk+sign*scoop*(hind?-.006:.011)
      node.rotation.x=-.125*toeOff*rig.walk
      node.rotation.y=hind?sign*.17*seated:0
      if(wheel && rig.track)footOnTrack(node,rig.track,root.scale.x,rig.HamsterRoot.node.scale.z)
    }
  }
  positionArms(rig,state,dt,t,reduced)
  for(const suffix of ['L','R']){
    const hip=rig['Hip'+suffix], paw=rig['PawB'+suffix].node
    const origin=hip.origin??=hip.pos.clone().sub(Body.pos)
    const socket=hip.socket??=hip.pos.clone()
    socket.copy(origin).applyMatrix4(Body.node.matrix)
    hip.node.solve(socket,paw.position,0,sit,rig.walk,breath)
  }
  if(rig.shadow)rig.shadow.visible=!wheel
  rig.coat??=root.getObjectByName('Mantle')
  if(!rig.offscreen)rig.coat.roundShoulders()
  rig.contact=(!rig.offscreen && root.guardFace?.(rig)) || false
  rig.prints??=['FL','FR','BL','BR'].map(key=>[rig['Paw'+key].node,root.getObjectByName('Print'+key)])
  for(const [foot,patch] of rig.prints){
    patch.visible=!wheel && foot.position.y<.006 && state!=='peek' && state!=='dig'
    patch.position.set(foot.position.x,.00065,foot.position.z+.003)
  }
}
