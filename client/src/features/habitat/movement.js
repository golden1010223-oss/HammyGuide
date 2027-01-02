const clamp=x=>Math.min(1,Math.max(0,x))
function smooth(a,b,x) {
  const u=clamp((x-a)/(b-a))
  return u*u*(3-2*u)
}

// Coordinates are in the animated head's own space. The wrist first swings
// forward under the jaw, curls outside the lips, then turns toward the nose.
// The same curve plays backwards on release, even when a gesture is interrupted.
// Room for the longer, tapered muzzle while the hands are in front of it.
const FACE=.0038
export function positionArms(rig,state,dt,t,reduced) {
  const {Body,Head}=rig
  const eating=state==='eat', wash=state==='groom', scratch=state==='scratch'
  Body.node.updateMatrix()
  Head.node.updateMatrix()
  const frame=rig.faceFrame??=Head.node.matrix.clone()
  frame.multiplyMatrices(Body.node.matrix,Head.node.matrix)
  const vec=()=>Body.pos.clone()
  const pawQuat=()=>Body.node.quaternion.clone()
  for(const sign of [-1,1]){
    const side=sign>0?'L':'R'
    const arm=rig['arm'+side]??={
      lift:0, rub:0, time:0, shoulder:vec(),wrist:vec(),
      anchor:rig.root.getObjectByName('Chest'+side), q:pawQuat(), pose:pawQuat(),
      aim:vec(), rest:vec(), local:Body.node.rotation.clone(), claws:rig['PawF'+side].node.children.filter(n=>n.name==='Claw')
    }
    const active=eating||wash||(scratch&&sign===rig.scratchSide)
    const step=Math.min(dt,.08)
    // One paw starts a fraction earlier, both arrive before the first bite.
    const duration=active?(sign>0?.615:.643):(sign>0?.52:.49)
    arm.lift=clamp(arm.lift+(active?1:-1)*step/duration)
    arm.time=active?arm.time+step:0
    const u=arm.lift, swing=smooth(.07,.82,u), curl=smooth(.44,1,u)
    const paw=rig['PawF'+side].node
    const {wrist,shoulder}=arm
    const grasp=smooth(.56,.99,u)
    // Short bilateral loops around the nose, then a wider wipe under the eye.
    // The rise is quick. On the way down the wrists part before folding in.
    const cycle=(Math.max(0,arm.time-.68-(sign<0?.024:0)))%2.14
    const wide=wash&&cycle>=.84
    const beat=wide?(cycle-.84)/.59:cycle/(scratch?.39:.28)
    const phase=beat-Math.floor(beat)
    const arc=active&&!eating&&!reduced&&(!wide||beat<2)?Math.PI*2*phase:0
    const reachUp=(1-Math.cos(arc))*.5
    const outside=reachUp*(.65-.35*Math.sin(arc))
    const follow=1-Math.exp(-step*48)
    arm.rub+=(reachUp*(wide?1:.56)-arm.rub)*follow
    arm.circle=(arm.circle||0)+(outside*(wide?1:.29)-(arm.circle||0))*follow
    arm.grip=clamp((arm.grip||0)+(eating?1:-1)*step*6)
    const hold=smooth(0,1,arm.grip)*grasp
    const up=arm.rub*grasp, loop=arm.circle*grasp
    arm.sweep=up
    // Raise the wrists from a tucked position. Wrap the trajectory around
    // the taper of the muzzle so the tips return along the cheek.
    wrist.set(sign*(.0168-.0088*curl+.020*loop-.0016*up),
      -.036+.0062*swing+.0099*curl+.0162*up,
      .024+.018*swing+(.0090+FACE)*curl+.005*up-.0195*loop+.0037*Math.sin(Math.PI*up)**2+.0014*Math.sin(Math.PI*loop)+.0012*smooth(0,.11,loop)*(1-smooth(.16,.5,up)))
    arm.aim.set(sign*.01049,rig.snack.position.y-.0055,rig.snack.position.z-.0010)
    wrist.lerp(arm.aim,hold).applyMatrix4(frame)
    wrist.y=Math.max(wrist.y,.00335)
    const reach=smooth(.04,.64,u)
    paw.position.lerp(wrist,reach)
    // Local +Z follows the digits, -Y is the pad normal. Roll about the
    // digit axis independently so the pad faces the seed or the cheek.
    const tilt=.47+.20*loop-.03*hold
    const roll=2.19+.26*up-.19*loop-.61*hold
    arm.local.set(-1.38-.16*up,0,sign*tilt,'ZXY')
    arm.q.setFromEuler(arm.local)
    arm.local.set(0,0,-sign*roll)
    arm.twist??=pawQuat()
    arm.q.multiply(arm.twist.setFromEuler(arm.local))
    arm.pose.copy(Body.node.quaternion).multiply(Head.node.quaternion).multiply(arm.q)
    paw.rotation.set(-.28*reach,-sign*.1*reach,-sign*.29*reach)
    paw.quaternion.slerp(arm.pose,smooth(.26,.97,u))
    for(let i=0;i<arm.claws.length;i++){
      const finger=arm.claws[i], off=i-1.5
      finger.rotation.y=off*(.115-.065*curl)
      finger.rotation.x=(.12+.14*hold)*curl
    }
    // The active shoulder and the underside of the ribs follow the reaching hand.
    shoulder.set(sign*.0176,-.0228,.0391).applyMatrix4(Body.node.matrix)
    arm.rest.set(sign*.0176,-.0266,.0044).applyMatrix4(frame)
    shoulder.lerp(arm.rest,.56)
    shoulder.z+=(.012+.003*hold+.002*up)*reach
    shoulder.y+=.0025*reach+.0004*hold+.003*up
    shoulder.x-=sign*(.0025*hold-.002*loop)
    const pull=smooth(.02,.80,u)
    arm.anchor.solve(shoulder,paw.position,pull,rig.sit,rig.walk,Body.node.scale.y-1,hold)
  }
}

// A short surfacing sequence. Scale is the model's external world scale.
// The nose leads, the head pauses above the bedding, then the front feet
// catch the surface while the rear half is still travelling up the slope.
export function surfacePose(progress,depth,scale=1) {
  const p=clamp(progress)
  const arch=smooth(0,.28,p)*(1-smooth(.44,1,p))
  const exit=smooth(.39,1,p)
  const first=smooth(.03,.32,p), second=smooth(.39,.72,p)
  const lift=.16*first+.48*second+.36*smooth(.7,1,p)
  return {
    y:-depth*(1-lift),
    pitch:-.68*arch,
    head:-.36*smooth(0,.21,p)*(1-smooth(.32,.82,p)),
    forward:scale*(.62*first+2.3*second+2.45*smooth(.7,1,p)),
    step:Math.sin(exit*4*Math.PI)*Math.sin(exit*Math.PI),
    rim:1-smooth(.56,.98,p)
  }
}

// Local +z is the nose. Start with two little scoops, move over the hole,
// then let the hindquarters follow. Returning to level happens underground.
export function divePose(progress,depth,scale,reduced=false){
  const p=clamp(progress)
  const scoop=Math.sin(4*Math.PI*clamp(p/.45))**2*(1-smooth(.25,.5,p))
  const tilt=smooth(0,.41,p)*(1-smooth(.54,.97,p))
  const small=reduced?.22:1
  return {y:-depth*(.23*smooth(.08,.46,p)+.77*smooth(.32,1,p)),
    pitch:small*(tilt*.48+.1*scoop),forward:scale*small*(2.7*smooth(.09,.8,p)+.14*scoop),
    bank:reduced?0:.04*Math.sin(6*Math.PI*p)*tilt}
}
