// Measurements are in centimetres, after grounding and before placement.
export function measureTrack(T,model) {
  const drum=model.getObjectByName('wheel_drum')
  const belt=model.getObjectByName('running_track')||model.getObjectByName('traction_ribs')
  if(!drum || !belt)return null
  model.updateMatrixWorld(true)
  const axis=new T.Box3().setFromObject(drum).getCenter(new T.Vector3())
  const mid=new T.Box3().setFromObject(belt).getCenter(new T.Vector3())
  const pos=belt.geometry.attributes.position, p=new T.Vector3()
  let radius=Infinity
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(belt.matrixWorld)
    radius=Math.min(radius,Math.hypot(p.x-axis.x,p.y-axis.y))
  }
  return {radius,base:axis.y-radius,offset:mid.z}
}

export function runningPose(item,track,bodyScale) {
  const scale=item.scale||1
  const angle=(item.rotationDeg||0)*Math.PI/180
  const radius=(track?.radius||8.65)*scale
  const frontX=-Math.sin(angle),frontZ=Math.cos(angle)
  const offset=(track?.offset??1.55)*scale
  const clearance=arc(radius,3.5*bodyScale)+.42*bodyScale
  return {
    x:item.xCm+frontX*offset,z:item.yCm+frontZ*offset,
    frontX,frontZ,yaw:Math.PI/2-angle,
    height:(track?.base??3.45)*scale+clearance,
    radius,clearance,
  }
}
function arc(r,d){
  return r-Math.sqrt(Math.max(0,r*r-d*d))
}

export function footOnTrack(foot,pose,bodyScale,depthScale){
  const offset=foot.position.z*depthScale*bodyScale
  const incline=Math.asin(Math.max(-.88,Math.min(.88,offset/pose.radius)))
  foot.position.y+=(arc(pose.radius,offset)-pose.clearance+.10*bodyScale)/(100*bodyScale)
  foot.rotation.x-=incline
}

export const wheelSizes = [17,21,24,27]
export function sizedWheel(style,diameterCm) {
  const {dCm}=style
  const width=19.3*diameterCm/19
  const wCm=Math.round(width*10)/10
  const hCm=Math.round((style.hCm+width-19.3)*10)/10
  return {...style,wCm,hCm,dCm,scale:1,props:{...style.props,diameterCm},
    base:{wCm,hCm,dCm,diameterCm}}
}

export function prepareWheel(THREE,root,diameter=19) {
  if (!root || !THREE) return root
  const drum = root.getObjectByName('wheel_drum')
  if (!drum) return root
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(drum)
  const center = box.getCenter(new THREE.Vector3())
  const pivot = new THREE.Group()
  pivot.name = 'wheelPivot'
  root.worldToLocal(center)
  pivot.position.copy(center)
  root.add(pivot)
  for (const name of ['wheel_drum', 'traction_ribs', 'running_track', 'front_rim', 'hub_front', 'hub_back']) {
    const node = root.getObjectByName(name)
    if (node) pivot.attach(node)
  }
  pivot.userData.spin = 'z'
  if (diameter !== 19) {
    // The 19 cm drum rotates in XY. Keep its depth and rim clearance.
    const ratio=diameter/19
    const rise=9.65*(ratio-1)
    pivot.scale.set(ratio,ratio,1)
    pivot.position.y+=rise/root.scale.y
    // Each asset packs foot and stem into one mesh. Only vertices above
    // the foot belong to the axle end. Never mutate cached GLB buffers.
    const stand=root.getObjectByName('stand')
    if (stand) {
      stand.geometry=stand.geometry.clone()
      stand.userData.shared=false
      const pos=stand.geometry.attributes.position
      const inverse=stand.matrixWorld.clone().invert()
      const v=new THREE.Vector3()
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(stand.matrixWorld)
        if(v.y<3)continue
        v.y+=rise
        v.applyMatrix4(inverse)
        pos.setXYZ(i,v.x,v.y,v.z)
      }
      pos.needsUpdate=true
      stand.geometry.computeBoundingBox()
      stand.geometry.computeBoundingSphere()
    }
  }
  return root
}

