// Doorways of the walk-in houses: [x offset / width, room centre / depth, floor in cm].
const doors={
  'birch-sleepy':[0,0,0],'birch-terrace':[-.152,0,0],'birch-loft':[-.255,0,0],'birch-cottage':[0,0,.3],
  'birch-balcony':[-.21,0,0],'birch-steps':[.248,-.147,0],'birch-platform':[-.255,0,0],'birch-duplex':[-.155,0,0],
  'birch-meadow':[-.179,0,0],'birch-ladder':[-.194,0,0],
  'hideout-birch-chamber':[-.16,0,1.3],'hideout-mushroom':[0,0,1.7,.317],'hideout-bear-ceramic':[0,0,1.9],
  'hideout-cork-tunnel':['through',0,1.8],'hideout-hay-tunnel':['through',0,1],'hideout-coconut':[0,0,.9],'hideout-log-cabin':[0,0,0],
}
export const walkIn=item=>!!doors[item?.props?.style]&&!item.dying&&!item.props?.elevationCm
// World positions for a house, recomputed each frame so a moved house keeps its guest.
export function denSpots(item,scale){
  const spec=doors[item.props.style],through=spec[0]==='through'
  const a=(item.rotationDeg||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
  const at=(x,z)=>({x:item.xCm+x*c-z*s,z:item.yCm+x*s+z*c})
  const nose=8.6*scale,half=(through?item.wCm:item.dCm)/2
  if(through)return {through,floor:spec[2],front:at(half+nose,0),back:at(-half-nose,0),inside:at(0,0)}
  const x=spec[0]*item.wCm,middle=spec[1]*item.dCm,edge=middle*2+half
  // Turned round, the nose rests just behind the doorway.
  const wall=spec[3]?spec[3]*item.dCm:edge
  const inner=Math.max(middle,Math.min(wall-nose,wall-.4))
  return {through,floor:spec[2],front:at(x,half+nose),inside:at(x,inner),peek:at(x,inner+4.2*scale)}
}
export function roomFor(spot,cage,scale){
  const m=Math.max(5,7.6*scale)
  return spot.x>=m&&spot.z>=m&&spot.x<=cage.lengthCm-m&&spot.z<=cage.widthCm-m
}
