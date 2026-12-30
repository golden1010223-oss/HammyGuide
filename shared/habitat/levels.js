import {isOutOfBounds,overlaps} from './geometry.js'

// Usable rectangles in the model's local X/Z frame. The ladder, skylight
// and raised edges are deliberately outside the usable area.
const surfaces={
  'toy-platform-ladder':[21,24.4,20.6,14.1,0,-4.97,9.69,'高腳平台'],
  'hideout-birch-chamber':[25.2,18.2,12.1,17.7,-6.25,0,11.5,'迷宮屋頂'],
  'birch-terrace':[28,23,18.6,12.1,-4.25,4.95,7,'二樓露台'],
  'birch-sleepy':[10,8,8.2,7.8,0,0,8.13,'平頂小屋'],
  'birch-steps':[18,14.8,17.2,9.7,0,-2.25,14,'階梯屋頂'],
}
export function canLift(item){
  return !!item && !item.dying && !surfaces[item.props?.style] &&
    (item.type==='foodBowl'||item.props?.style==='water-ceramic-dish'||
      (item.type==='chew'&&['toy-chew-sticks','toy-willow-ball','birch-puzzle'].includes(item.props?.style)))
}
export function deck(host){
  if(!host||host.dying)return
  const spec=surfaces[host.props?.style]
  if(!spec)return
  const [w,d,width,depth,x,z,y,label]=spec
  const scale=host.wCm/w,along=host.dCm/d
  return {width:width*scale,depth:depth*along,x:x*scale,z:z*along,height:y*scale,label}
}
const clamp=(v,r)=>Math.max(-r,Math.min(r,v))
function rotate(x,z,deg=0){
  const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
  return [x*c-z*s,x*s+z*c]
}
export function seat(item,host,cage,items,point){
  const pad=deck(host)
  if(!canLift(item)||!pad||pad.height+item.hCm+cage.beddingDepthCm>cage.heightCm)return
  const angle=(item.rotationDeg||0)-(host.rotationDeg||0)
  const a=angle*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
  const maxX=(pad.width-item.wCm*c-item.dCm*s)/2
  const maxZ=(pad.depth-item.dCm*c-item.wCm*s)/2
  if(maxX<-.001||maxZ<-.001)return
  const local=point?rotate(point.xCm-host.xCm,point.yCm-host.yCm,-host.rotationDeg):[pad.x,pad.z]
  const picks=[[clamp(local[0]-pad.x,maxX),clamp(local[1]-pad.z,maxZ)]]
  // Leave space for a second dish when automatically placing a small item.
  if(!point && maxX>=3.9)picks.unshift([-maxX,0])
  if(!point)for(const x of [-maxX,maxX,0])for(const z of [-maxZ,maxZ,0])picks.push([x,z])
  for(const [x,z] of picks){
    const [dx,dz]=rotate(pad.x+x,pad.z+z,host.rotationDeg)
    const candidate={...item,xCm:host.xCm+dx,yCm:host.yCm+dz,
      props:{...item.props,pitchDeg:0,rollDeg:0,supportId:host.uid,elevationCm:pad.height,seatX:x,seatZ:z,seatAngle:angle}}
    if(isOutOfBounds(candidate,cage.lengthCm,cage.widthCm))continue
    if(items.some(i=>!i.dying&&i.uid!==item.uid&&i.uid!==host.uid&&overlaps(candidate,i,0)))continue
    return candidate
  }
}
export function grounded(item){
  const {supportId,elevationCm,pitchDeg,rollDeg,seatX,seatZ,seatAngle,...props}=item.props||{}
  return {...item,props}
}
export function followSupport(item,host,cage,items){
  const pad=deck(host)
  if(!pad)return
  const [dx,dz]=rotate(pad.x+(item.props.seatX||0),pad.z+(item.props.seatZ||0),host.rotationDeg)
  return seat({...item,rotationDeg:((host.rotationDeg||0)+(item.props.seatAngle||0)+360)%360},host,cage,items,
    {xCm:host.xCm+dx,yCm:host.yCm+dz})
}
