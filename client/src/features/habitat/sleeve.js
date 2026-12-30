// Ventral openings in the (longitudinal, angular) trunk lattice.
// The perimeter is shared by chest and arm; there are no overlapping elbow shells.
const RINGS=16, JOIN=8
// Torso lattice openings. The left/right pairs share the same longitudinal span.
const limbs=[
  {sign:1,j:28,id:'L'}, {sign:-1,j:36,id:'R'},
  {sign:1,j:25,id:'L',hind:true}, {sign:-1,j:39,id:'R',hind:true}
].map((limb,i)=>({...limb,first:2+i*(RINGS+1),
  I:limb.hind?25:51,DI:limb.hind?9:7,DJ:limb.hind?5:3}))
const surfaceBone=2+limbs.length*(RINGS+1)+1
const smooth=(u)=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u)}
export function opening(i,j){
  return limbs.some(a=>Math.abs(i-a.I)<a.DI && Math.abs(j-a.j)<a.DJ)
}

export function createSleeves(T,root,bones){
  const V=(...a)=>new T.Vector3(...a)
  for(const {id,sign,hind} of limbs){
    const anchor=new T.Bone()
    anchor.name=(hind?'Hip':'Chest')+id
    if(hind)anchor.position.set(sign*.022,.012,-.034)
    else anchor.position.set(sign*.0176,.0092,.0219)
    root.add(anchor)
    bones.push(anchor)
    const chain=[]
    for(let k=1;k<=RINGS;k++){
      const bone=new T.Bone()
      bone.name=hind?(k===1?'Thigh':k===8?'Hock':k===16?'Heel':'BackBend'+k)+id:(k===1?'Shoulder':k===8?'Elbow':k===16?'Wrist':'Bend'+k)+id
      // All controls are in HamsterRoot space, including when the body rolls.
      bone.position.copy(anchor.position)
      bone.position.y-=.0019*k
      root.add(bone)
      bones.push(bone)
      chain.push(bone)
    }
    const start=V(),elbow=V(),end=V(),p=V(),d=V(),ex=V(),ey=V(),ez=V(),xAxis=V(1,0,0)
    const frame=new T.Matrix4()
    // A continuous curve through the soft elbow. The opening widens with
    // the shoulder while the long axis rolls from downwards to forwards.
    anchor.solve=(chest,wrist,lift,sit,walk,breath,hold=0)=>{
      anchor.curl=lift
      const side=sign
      if(hind){
        // The hip follows the torso, the lower leg folds towards the planted heel.
        const offset=wrist.z+.0345
        anchor.position.copy(chest)
        anchor.position.x+=side*(.0009*walk+.0016*sit)
        anchor.position.z+=.26*offset
        anchor.position.y+=.18*(wrist.y-.0034)
        anchor.scale.set(1+.055*sit,1,1+.04*walk)
        start.copy(anchor.position)
        start.y=Math.max(.0125,start.y+.002)
        start.z+=.0038
        end.copy(wrist)
        end.y+=.0005
        end.z-=.0011
        elbow.lerpVectors(start,end,.52)
        elbow.x+=side*.0021
        elbow.y=Math.max(.006,elbow.y-.0024)
        elbow.z-=.005
      }else{
        const dx=wrist.x-side*.0164
        const advance=wrist.z-.0287
        const extension=smooth(Math.max(0,advance)/.029)*lift
        anchor.position.copy(chest)
        anchor.position.x+=side*(.0017*lift+.00055*walk)+dx*.055
        anchor.position.z+=.0052*extension+.0010*lift+.04*advance
        anchor.position.y-=.0011*lift+.0001*sit
        anchor.scale.set(1+.065*lift+breath,1,1+.075*lift)
        start.copy(anchor.position)
        start.y-=(.0064+.0005*hold)*sit
        start.z+=(.0048-.004*hold)*sit
        // Tuck the elbow into the underside, gathering fur toward the active side.
        end.copy(wrist)
        end.y+=.0005-.00145*lift
        end.z-=.00072*lift
        elbow.lerpVectors(start,end,.55)
        elbow.x+=side*(.00065+.0017*lift+.0004*hold)
        elbow.y=Math.max(.004,elbow.y-.00045-.0021*lift-.0025*hold)
        elbow.z+=.0019*lift-.0038*hold
        elbow.y-=.0011*lift
        elbow.x+=side*.0008*lift
      }
      for(let k=1;k<=RINGS;k++){
        const t=k/RINGS,v=1-t
        const node=chain[k-1]
        p.copy(start).multiplyScalar(v*v).addScaledVector(elbow,2*v*t).addScaledVector(end,t*t)
        d.subVectors(elbow,start).multiplyScalar(v).addScaledVector(end,t).addScaledVector(elbow,-t)
        d.y-=.012*v*v
        d.z+=.004*t
        d.normalize()
        ey.copy(d).negate()
        ez.crossVectors(xAxis,ey).normalize()
        ex.crossVectors(ey,ez)
        node.position.copy(p)
        node.quaternion.setFromRotationMatrix(frame.makeBasis(ex,ey,ez))
        // A seated hamster has loose chest fur, with only the short wrist exposed.
        const spread=(.50+.50*sit)*Math.sin(t*Math.PI)
        const taper=smooth(t)
        const width=hind?1.02-.73*taper:.92-.64*taper+.035*spread+(.22*lift+.04*hold)*(1-taper)
        const height=hind?.73-.47*taper:.475-.223*taper+(.79*lift+.07*hold)*(1-taper)
        node.scale.set(width,1,Math.min(height,Math.max(.2,(p.y*100-.025)/Math.max(.1,Math.abs(ez.y)))))
      }
    }
  }
}

export function chestWeights(p,neck){
  if(p.z<-.3){
    const r=((Math.abs(p.x)-2.18)/2.3)**2+((p.z+3.4)/3.0)**2+((p.y-1.3)/2.95)**2
    const hip=.73*smooth(1-.73*r)*smooth(Math.abs(p.x)/1.27)
    return [[0,1,limbs[p.x>0?2:3].first,0],[(1-hip)*(1-neck),(1-hip)*neck,hip,0]]
  }
  const r=((Math.abs(p.x)-1.79)/2.22)**2+((p.z-2.19)/3.1)**2+((p.y-.89)/2.62)**2
  const shoulder=.43*smooth(1-r*.60)*smooth(Math.abs(p.x)/1.12)*(1-smooth((p.z-1.55)/2.55))
  return [[0,1,limbs[p.x>0?0:1].first,0],[(1-shoulder)*(1-neck),(1-shoulder)*neck,shoulder,0]]
}

export function stitchSleeves(T,{pos,indices,weights,joints,colors},n,belly,rand){
  const add=(p,c,j,w)=>{
    pos.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b)
    joints.push(...j);weights.push(...w)
    return pos.length/3-1
  }
  const boundaries=[]
  for(const {id,j,sign,first,I,DI,DJ,hind} of limbs){
    const rim=[]
    for(let i=-DI;i<DI;i++) rim.push((I+i)*n+j-DJ)
    for(let v=-DJ;v<DJ;v++) rim.push((I+DI)*n+j+v)
    for(let i=DI;i>-DI;i--) rim.push((I+i)*n+j+DJ)
    for(let v=DJ;v>-DJ;v--) rim.push((I-DI)*n+j+v)
    const count=rim.length
    const A=rim.map(idx=>Math.atan2(-(idx%n-j)/DJ,(Math.floor(idx/n)-I)/DI))
    const center=hind?new T.Vector3(sign*.022,.012,-.034):new T.Vector3(sign*.0176,.0092,.0219)
    const rings=[rim]
    for(let k=1;k<=RINGS;k++){
      const previous=rings[k-1], next=[]
      const t=k/RINGS
      for(let l=0;l<count;l++){
        const radial=new T.Vector3(Math.sin(A[l]),0,Math.cos(A[l]))
        const p=center.clone().addScaledVector(radial,.01)
        p.y-=.0019*k
        const c=new T.Color().fromArray(colors,rim[l]*3).lerp(belly,smooth(t*3)).multiplyScalar(.94+rand()*.095)
        const b=first+k
        const w=k===1?[.06,.94,0,0]:k===RINGS?[0,1,0,0]:[.16,.68,.16,0]
        next.push(add(p,c,[b-1,b,Math.min(b+1,first+RINGS),0],w))
      }
      if(k>JOIN)for(let l=0;l<count;l++){
        const h=(l+1)%count
        indices.push(previous[l],previous[h],next[l],previous[h],next[h],next[l])
      }
      rings.push(next)
    }
    // Close the narrow end inside the fur of the paw.
    const cap=add(center.clone().setY(center.y-.0019*RINGS),belly,[first+RINGS,0,0,0],[1,0,0,0])
    for(let l=0;l<count;l++)indices.push(rings[RINGS][l],rings[RINGS][(l+1)%count],cap)
    // Insert a rounded transition between the chest lattice and the bend.
    const rows=[rim]
    const neutral=surfaceBone
    const startIndex=pos.length/3
    for(let k=1;k<8;k++) rows.push(rim.map((a,l)=>{
      const p=new T.Vector3().fromArray(pos,3*a).lerp(new T.Vector3().fromArray(pos,3*rings[JOIN][l]),k/8)
      const c=new T.Color().fromArray(colors,a*3).lerp(belly,smooth(k/8)).multiplyScalar(.95+.06*rand())
      // Occlusion below the cheek fades out before the free wrist.
      const underside=smooth((Math.cos(A[l])+.3)/1.2)
      if(!hind)c.multiplyScalar(1-.23*underside*Math.sin(Math.PI*k/8))
      return add(p,c,[neutral,0,0,0],[1,0,0,0])
    }))
    rows.push(rings[JOIN])
    for(let k=0;k<8;k++)for(let l=0;l<count;l++){
      const h=(l+1)%count,a=rows[k],b=rows[k+1]
      indices.push(a[l],a[h],b[l],a[h],b[h],b[l])
    }
    const tufts=[]
    for(let i=0;i<(hind?440:580);i++){
      const r=1+Math.floor(rand()*7),l=Math.floor(count*rand())
      const c=new T.Color().fromArray(colors,rows[r][l]*3).multiplyScalar(.76+.38*rand())
      const start=pos.length/3
      for(let k=0;k<3;k++)add(center,c,[neutral,0,0,0],[1,0,0,0])
      indices.push(start,start+1,start+2)
      tufts.push({r,l,start,blend:rand(),size:.0008+.001*rand()})
    }
    boundaries.push({id,hind,first,rim,rings,rows,startIndex,tufts,endIndex:pos.length/3})
    // Fine trailing hairs use their surface ring weights, including at full flexion.
    for(let i=0;i<340;i++){
      const k=JOIN+Math.floor(rand()*(RINGS-JOIN-1)), l=Math.floor(rand()*count),idx=rings[k][l]
      const a=A[l]+(rand()-.5)*.14, b=first+k
      const c=belly.clone().multiplyScalar(.74+rand()*.4)
      const w=weights.slice(4*idx,4*idx+4)
      const ids=[b-1,b,b+1,0]
      const make=(angle,r,dy)=>add(center.clone().add(new T.Vector3(Math.sin(angle)*r,dy-.0019*k,Math.cos(angle)*r)),c,ids,w)
      const y=-.0016*rand()
      indices.push(make(a-.024,.00991,y),make(a+.024,.00991,y),make(a+.04,.0107,y-.0014))
    }
  }
  return boundaries
}

// Shape the shared shoulder rows after the bones have moved. Computing this
// small patch in local space keeps the shading smooth through deep folds,
// without uploading or reskinning the entire mantle on the CPU.
export function roundShoulders(T,mesh,bones,root){
  const g=mesh.geometry, {position,normal,skinIndex,skinWeight}=g.attributes
  const bind=bones.map(b=>new T.Matrix4().copy(b.matrixWorld).invert().multiply(root.matrixWorld))
  const relative=bones.map(()=>new T.Matrix4()), mats=bones.map(()=>new T.Matrix4())
  const temp=new T.Vector3(), delta=new T.Vector3(), v=new T.Vector3(), along=new T.Vector3(), across=new T.Vector3()
  const xyz=(index,out)=>{
    out.set(0,0,0)
    for(let k=0;k<4;k++){
      const w=skinWeight.getComponent(index,k)
      if(w)out.addScaledVector(temp.fromBufferAttribute(position,index).applyMatrix4(mats[skinIndex.getComponent(index,k)]),w)
    }
  }
  const patches=g.userData.seams.map(s=>({...s,points:s.rows.map(row=>row.map(()=>new T.Vector3())),
    norms:[s.rim,s.rings[JOIN]].map(row=>row.map(()=>new T.Vector3()))}))
  const normalAt=(index,out)=>{
    out.set(0,0,0)
    for(let k=0;k<4;k++){
      const w=skinWeight.getComponent(index,k)
      if(w)out.addScaledVector(temp.fromBufferAttribute(normal,index).transformDirection(mats[skinIndex.getComponent(index,k)]),w)
    }
    return out.normalize()
  }
  const write=(attr,i,a)=>attr.setXYZ(i,a.x,a.y,a.z)
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  return ()=>{
    for(let i=0;i<bones.length;i++){
      const b=bones[i]
      b.updateMatrix()
      if(b.parent===root)relative[i].copy(b.matrix)
      else relative[i].multiplyMatrices(relative[0],b.matrix)
      mats[i].multiplyMatrices(relative[i],bind[i])
    }
    position.clearUpdateRanges()
    normal.clearUpdateRanges()
    for(const {id,hind,first,rim,rows,points,norms,tufts,startIndex,endIndex} of patches){
      const n=rim.length,sign=id==='L'?1:-1
      const curl=hind?0:bones[first].curl||0
      for(let l=0;l<n;l++){
        const a=points[0][l],b=points[8][l]
        xyz(rows[0][l],a);xyz(rows[8][l],b)
        normalAt(rows[0][l],norms[0][l]);normalAt(rows[8][l],norms[1][l])
        const dist=Math.min(.030,a.distanceTo(b))
        for(let k=1;k<8;k++){
          const t=k/8,w=t*(1-t)*dist, p=points[k][l]
          p.lerpVectors(a,b,t)
          const outer=Math.max(0,(Math.abs(a.x)-.014)/.018)
          if(!hind){
            // Fold the loose upper sleeve underneath the cheek before
            // turning the forearm inwards. Do not flare the shoulder.
            p.x-=sign*outer*curl*w*.23
            // Ease out of the broad chest rim before narrowing at the wrist.
            // This keeps the outer contour convex while the chin dips.
            const drape=outer*curl*Math.sin(Math.PI*t)
            p.z+=w*curl*(.34-.24*outer)+.0028*drape
            p.y-=.0028*drape
            p.x+=.0012*sign*drape
          }
          p.x+=sign*outer*w*(hind?.82:.58+.12*curl)
          p.y=Math.max(.0008,p.y-w*(hind?.40:.49+.10*t-curl*(.16+.26*Math.max(0,1-outer))))
          p.z-=w*(hind?.08:.30-.28*curl*outer)
          write(position,rows[k][l],p)
        }
      }
      for(let k=1;k<8;k++)for(let l=0;l<n;l++){
        along.subVectors(points[k+1][l],points[k-1][l])
        across.subVectors(points[k][(l+1)%n],points[k][(l+n-1)%n])
        v.crossVectors(across,along).normalize()
        delta.lerpVectors(norms[0][l],norms[1][l],k/8).normalize()
        if(delta.dot(v)<0)v.negate()
        v.lerp(delta,.62+.35*Math.abs(1-k/4)).normalize()
        if(curl>0&&!hind){
          const p=points[k][l]
          // Soften the normal across the fur where the elbow doubles back.
          temp.set(sign*(Math.abs(p.x)*100-1.54),-.42,.97).normalize()
          const front=smooth((Math.abs(p.x)-.005)/.009)
          const weight=front*smooth(k/2)*smooth((8-k)/2)
          v.lerp(temp,curl*weight).normalize()
        }
        write(normal,rows[k][l],v)
      }
      for(const {r,l,start,blend,size} of tufts){
        const a=points[r][l],b=points[r][(l+1)%n]
        along.subVectors(points[r+1][l],points[r-1][l]).normalize()
        across.subVectors(b,a).normalize()
        delta.fromBufferAttribute(normal,rows[r][l])
        v.lerpVectors(a,b,blend)
        write(position,start,temp.copy(v).addScaledVector(across,-.00015))
        write(position,start+1,temp.copy(v).addScaledVector(across,.00015))
        write(position,start+2,temp.copy(v).addScaledVector(along,size).addScaledVector(delta,.00047))
        for(let k=0;k<3;k++)write(normal,start+k,delta)
      }
      for(const a of [position,normal])a.addUpdateRange(startIndex*3,(endIndex-startIndex)*3)
    }
    position.needsUpdate=true;normal.needsUpdate=true
  }
}

