import {validDepth} from './substrate.js'
import { core } from './core.js'
import { canLift,deck } from './levels.js'
import {supplyById,minimumScale} from './supplies.js'

const rad=Math.PI/180
// Three.js YXZ. The item origin is the centre of the projected bottom face.
export function dimensions(item){
  const {wCm:w,dCm:d,hCm:h=0,props:p={}}=item
  const pitch=(p.pitchDeg??0)*rad,roll=(p.rollDeg??0)*rad,yaw=-(item.rotationDeg??0)*rad
  const a=Math.cos(pitch),b=Math.sin(pitch),c=Math.cos(yaw),s=Math.sin(yaw),e=Math.cos(roll),f=Math.sin(roll)
  return {
    w:core.extent(c*e+s*b*f,s*b*e-c*f,s*a,w,h,d),
    h:core.extent(a*f,a*e,-b,w,h,d),
    d:core.extent(c*b*f-s*e,s*f+c*b*e,c*a,w,h,d)
  }
}
export function headroom(item,cage){
  return Math.max(0,cage.heightCm-cage.beddingDepthCm-dimensions(item).h)
}
export function constrain(item,cage){
  const size=dimensions(item)
  item.xCm=core.inside(item.xCm,size.w,cage.lengthCm)
  item.yCm=core.inside(item.yCm,size.d,cage.widthCm)
  if(canLift(item)&&!item.props?.supportId && item.props?.elevationCm!=null)
    item.props.elevationCm=Math.max(0,Math.min(headroom(item,cage),item.props.elevationCm))
}
export function validItem(item,cage,items){
  const p=item.props||{},up=p.elevationCm??0,x=p.pitchDeg??0,z=p.rollDeg??0
  if(![item.xCm,item.yCm,item.wCm,item.dCm,item.hCm??0,item.rotationDeg??0,up,x,z].every(Number.isFinite)
    ||item.wCm<=0||item.dCm<=0||item.hCm<0||up<0||Math.abs(x)>90||Math.abs(z)>90)return false
  if((up||x||z||p.supportId)&&!canLift(item))return false
  if(p.supportId){
    const host=items.find(h=>h.uid===p.supportId)
    const pad=deck(host)
    if(!pad||x||z||Math.abs(up-pad.height)>.001)return false
  }
  const model=p.style&&supplyById(p.style)
  if(model && model.id===p.style){
    if(model.type!==item.type)return false
    const scale=item.scale??p.modelScale??1
    if(!Number.isFinite(scale)||scale<minimumScale(item)||scale>1.4)return false
    const wheel=item.type==='wheel'?(p.diameterCm||19)/19:1
    if(item.wCm+.11<model.wCm*scale*wheel||item.dCm+.11<model.dCm*scale ||
      (item.hCm??0)+.11<(model.hCm+model.wCm*(wheel-1))*scale)return false
  }
  const {w,h,d}=dimensions(item)
  return !!(core.fits(item.xCm,w,cage.lengthCm)&&core.fits(item.yCm,d,cage.widthCm)&&
    cage.beddingDepthCm+up+h<=cage.heightCm+.00001)
}
export function validLayout(cage,items){
  return !!cage && validDepth(cage) && [cage.lengthCm,cage.widthCm,cage.heightCm,cage.beddingDepthCm].every(Number.isFinite) &&
    Math.min(cage.lengthCm,cage.widthCm,cage.heightCm)>0 && cage.beddingDepthCm>=0 && cage.beddingDepthCm<cage.heightCm &&
    Array.isArray(items) && items.every(i=>i && (i.dying||validItem(i,cage,items)))
}
