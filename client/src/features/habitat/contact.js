// Broad phase in world cm, narrow phase in the ellipsoid of each toe/palm.
// Only skin triangles under the cheeks matter for a raised paw. Cache topology.
export function faceGuard(T,skin){
  const g=skin.geometry, index=g.index.array, ids=[], triangles=[], world=[], local=[]
  const p=new T.Vector3(), box=new T.Box3(), zone=new T.Box3(), tri=new T.Triangle()
  const inv=new T.Matrix4(), clawShift=new T.Matrix4().makeTranslation(0,-.00056,.00196)
  const claw=new T.Vector3(.155,.18,.285), pad=new T.Vector3(1.09,1.14,1.02), origin=new T.Vector3()
  for(let i=0;i<g.userData.trunkPoints;i++){
    p.fromBufferAttribute(g.attributes.position,i)
    if(p.z<.014 || p.y>.052)continue
    ids.push(i)
    world[i]=new T.Vector3()
    local[i]=new T.Vector3()
  }
  for(let j=0;j<g.userData.trunkIndices;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2]
    if(world[a]&&world[b]&&world[c])triangles.push(a,b,c)
  }
  function intersects(paw,scale){
    paw.updateMatrixWorld(true)
    zone.makeEmpty()
    for(const toe of paw.children)zone.expandByPoint(p.setFromMatrixPosition(toe.matrixWorld))
    zone.expandByScalar(1.6*scale)
    const nearby=[]
    for(let j=0;j<triangles.length;j+=3){
      const a=triangles[j],b=triangles[j+1],c=triangles[j+2]
      box.min.copy(world[a]).min(world[b]).min(world[c])
      box.max.copy(world[a]).max(world[b]).max(world[c])
      if(zone.intersectsBox(box))nearby.push(a,b,c)
    }
    for(const toe of paw.children){
      inv.copy(toe.matrixWorld)
      if(toe.name==='Claw')inv.multiply(clawShift).scale(claw)
      else inv.scale(pad)
      inv.invert()
      for(const i of nearby)local[i].copy(world[i]).applyMatrix4(inv)
      for(let j=0;j<nearby.length;j+=3){
        const a=local[nearby[j]],b=local[nearby[j+1]],c=local[nearby[j+2]]
        box.min.copy(a).min(b).min(c)
        box.max.copy(a).max(b).max(c)
        if(box.distanceToPoint(origin)>.01)continue
        tri.set(a,b,c).closestPointToPoint(origin,p)
        if(p.lengthSq()<.00998**2)return true
      }
    }
    return false
  }
  return rig=>{
    if(!rig.armL?.lift&&!rig.armR?.lift)return false
    rig.root.updateMatrixWorld(true)
    for(const i of ids)skin.getVertexPosition(i,world[i]).applyMatrix4(skin.matrixWorld)
    let contact=false
    for(const side of ['L','R']){
      const arm=rig['arm'+side], paw=rig['PawF'+side].node
      if(!arm.lift||!intersects(paw,rig.root.scale.x))continue
      contact=true
      // A small outward correction is preferable to snapping down. Stop on deep contact.
      const start=paw.position.z
      for(let j=1;j<=5;j++){
        paw.position.z=start+.001*j
        if(!intersects(paw,rig.root.scale.x))break
        if(j===5){
          paw.position.copy(rig['PawF'+side].pos)
          paw.rotation.set(0,0,0)
          arm.lift=0
        }
      }
      arm.anchor.solve(arm.shoulder,paw.position,Math.min(1,arm.lift*1.5),rig.sit,rig.walk,rig.Body.node.scale.y-1)
    }
    return contact
  }
}
