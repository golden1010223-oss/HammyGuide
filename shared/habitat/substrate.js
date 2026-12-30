const round=n=>Math.round(n*10)/10
export function depths(cage){
  const total=Number(cage.beddingDepthCm)||0
  const wood=cage.woodDepthCm??round(total*(cage.woodPercent??55)/100)
  return {woodDepthCm:wood,paperDepthCm:cage.paperDepthCm??round(total-wood)}
}
export function setDepth(cage,key,n){
  const layers=depths(cage)
  const other=key==='woodDepthCm'?layers.paperDepthCm:layers.woodDepthCm
  const limit=Math.min(200,cage.heightCm-1)
  layers[key]=round(Math.min(Math.max(0,limit-other),Math.max(0,Number(n)||0)))
  return {...cage,...layers,beddingDepthCm:round(layers.woodDepthCm+layers.paperDepthCm)}
}
export function validDepth(c){
  if(c.woodDepthCm==null&&c.paperDepthCm==null)return true
  return [c.woodDepthCm,c.paperDepthCm].every(v=>Number.isFinite(v)&&v>=0)&&
    Math.abs(c.woodDepthCm+c.paperDepthCm-c.beddingDepthCm)<.0001
}
