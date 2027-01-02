// Join the parts of a hand-built prop into one vertex-coloured mesh, so a
// house with sixty boards costs a single draw call.
export function bake(T,parts,{roughness=.84}={}){
  parts.updateMatrixWorld(true)
  const inverse=parts.matrixWorld.clone().invert(),pos=[],nor=[],rgb=[]
  const v=new T.Vector3(),m=new T.Matrix4(),n=new T.Matrix3(),tint=new T.Color()
  parts.traverse(node=>{
    if(!node.isMesh)return
    const g=node.geometry.index?node.geometry.toNonIndexed():node.geometry
    if(!g.attributes.normal)g.computeVertexNormals()
    m.multiplyMatrices(inverse,node.matrixWorld);n.getNormalMatrix(m)
    const flip=m.determinant()<0,own=g.attributes.color
    for(let i=0;i<g.attributes.position.count;i++){
      const j=flip?i+[0,1,-1][i%3]:i
      v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(m);pos.push(v.x,v.y,v.z)
      v.fromBufferAttribute(g.attributes.normal,j).applyMatrix3(n).normalize();nor.push(v.x,v.y,v.z)
      tint.copy(node.material.color)
      if(own)tint.setRGB(tint.r*own.getX(j),tint.g*own.getY(j),tint.b*own.getZ(j))
      rgb.push(tint.r,tint.g,tint.b)
    }
    if(g!==node.geometry)g.dispose()
  })
  parts.traverse(node=>{if(node.isMesh){node.geometry.dispose();node.material.dispose()}})
  parts.clear()
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness}))
  mesh.castShadow=mesh.receiveShadow=true
  parts.add(mesh)
  return mesh
}
