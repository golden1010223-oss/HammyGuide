import {clearance} from './approach.js'

// The saved bedding depth is the average. Everything here is a small offset in
// centimetres around it, so stored layouts and their bounds keep their meaning.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const smooth=(a,b,v)=>{const u=clamp((v-a)/(b-a),0,1);return u*u*(3-2*u)}
// Wave vector (radians per cm), phase and weight. Unequal angles avoid a grid.
const hills=[[.105,.062,.6,1],[-.071,.148,2.1,.72],[.196,-.117,4.4,.46],[.052,-.231,1.3,.34]]
const clumps=[[.83,.57,.4,1],[-.62,1.07,2.6,.8],[1.49,-.71,5.1,.55],[.37,-1.83,3.3,.5]]
const sum=(waves,x,z)=>waves.reduce((s,[a,b,p,w])=>s+w*Math.sin(a*x+b*z+p),0)

export function bedDepth(cage){
  return clamp(Number(cage.beddingDepthCm)||0,0,Math.max((Number(cage.heightCm)||0)-.5,0))
}
// Shallow bedding cannot pile up, and a nearly full cage must not spill over.
export function swell(cage){
  const bed=bedDepth(cage)
  return Math.min(1.25,bed*.075,Math.max(0,cage.heightCm-bed)*.12)
}
export const pressing=item=>!item.dying&&item.layer!=='zone'&&!item.props?.elevationCm&&!item.props?.supportId&&
  !(item.type==='waterBottle'&&!['water-stand-bottle','water-ceramic-dish'].includes(item.props?.style))

// Smooth ground used for walking. Objects press a level bed underneath themselves
// and push up a low bank around it.
export function createTerrain(cage,items=[]){
  const size=swell(cage),props=items.filter(pressing)
  function open(x,z){
    let k=1,bank=0
    for(const item of props){
      const gap=clearance(x,z,item)
      if(gap>9)continue
      k=Math.min(k,smooth(.9,8.5,gap))
      bank=Math.max(bank,smooth(.3,1.7,gap)*(1-smooth(1.9,5,gap)))
    }
    return [k,bank]
  }
  const height=(x,z)=>{
    if(!size)return 0
    const [k,bank]=open(x,z)
    return size*(k*sum(hills,x,z)+.3*bank*(.7+.3*Math.sin(x*.9-z*.7)))
  }
  // Visible surface: the same ground plus loose clumps too small to climb.
  const surface=(x,z)=>{
    if(!size)return 0
    const [k,bank]=open(x,z)
    return height(x,z)+Math.min(.34,size*.28)*(.25+.75*Math.max(k,bank))*sum(clumps,x,z)*.5*(k||bank?1:0)
  }
  // Support for a body with four feet: average level, pitch (nose) and roll.
  function support(x,z,yaw,scale){
    const reach=3.3*scale,half=2*scale,s=Math.sin(yaw),c=Math.cos(yaw)
    const at=(f,r)=>height(clamp(x+f*s+r*c,0,cage.lengthCm),clamp(z+f*c-r*s,0,cage.widthCm))
    const fl=at(reach,half),fr=at(reach,-half),bl=at(-reach,half),br=at(-reach,-half)
    const y=Math.max((fl+fr+bl+br)/4,at(0,0)-.12)
    return {y,pitch:-Math.atan2((fl+fr-bl-br)/2,2*reach),roll:Math.atan2((fl+bl-fr-br)/2,2*half)}
  }
  return {height,surface,support}
}
// Where one material meets the next: a slow drift plus a ragged, fibrous edge.
export function seam(x,z,index,thickness){
  const size=Math.min(1.5,thickness*.3)
  const slow=Math.sin(x*.083+z*.11+index*2.3)*.62+Math.sin(x*.21-z*.17+index*1.1)*.34
  return size*(slow+.17*Math.sin(x*1.13+z*1.31+index*3)+.11*Math.sin(x*2.7-z*2.3+index))
}
export const pressKey=items=>items.filter(pressing).map(i=>[i.xCm,i.yCm,i.wCm,i.dCm,i.rotationDeg||0].join()).join('|')
