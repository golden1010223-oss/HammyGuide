import {monthSize} from '../../../../shared/habitat/growth.js'
import {faceGuard} from './contact.js'
import {opening,createSleeves,roundShoulders,chestWeights,stitchSleeves} from './sleeve.js'
import {makeDetails} from './details.js'
import {furCoat,furLength} from './fur.js'
import {makeSnout,makeWhiskers} from './snout.js'
// One continuous surface from rump to nose. Measurements in cm before the stage scale.
// Body and Head are actual skinning bones; accessories use the same bind transforms.
export function makeMalt(T, id, stage, look, palette, size = monthSize(({baby:1,juvenile:2,adult:3})[stage]), shells = 20) {
  const group = new T.Group(), root = new T.Group()
  const dwarf = look.scale < .9
  group.scale.setScalar(look.scale * size)
  group.userData = { rigged:true, articulated:true, forward:'z', stage, look, malt:true }
  group.add(root)
  root.name='HamsterRoot'
  // Keep the same skinned limb anchors while changing torso length and silhouette.
  const robo=id.startsWith('robo'), camp=id.startsWith('campbell')
  root.scale.set(100*look.plump,100,100*(robo?.79:camp?.91:dwarf?.86:1))
  const V=(x,y,z)=>new T.Vector3(x,y,z)
  function attach(parent,node,name,x,y,z) {
    node.name=name
    node.position.set(x*.01,y*.01,z*.01)
    parent.add(node)
    return node
  }
  const body=attach(root,new T.Bone(),'Body',0,3.2,-1.6)
  const head=attach(body,new T.Bone(),'Head',0,.38,3.75)
  const bones=[body,head]
  createSleeves(T,root,bones)
  const bellyBone=attach(body,new T.Bone(),'Belly',0,-2.4,0)
  const bellyIndex=bones.push(bellyBone)-1
  bones.push(attach(root,new T.Bone(),'Surface',0,0,0))
  const skeleton=new T.Skeleton(bones)
  const mat=(color,roughness=.85,extra={})=>new T.MeshStandardMaterial({color,roughness,...extra})
  const eyeMat=mat(0x190e0a,.19,{envMapIntensity:.48})
  const glint=new T.MeshBasicMaterial({color:0xfff9eb})
  const round=new T.SphereGeometry(.01,20,14)
  function oval(parent,name,m,x,y,z,w,h,d) {
    const node=attach(parent,new T.Mesh(round,m),name,x,y,z)
    node.scale.set(w,h,d)
    return node
  }
  const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
  const {sin,cos,PI,abs,sqrt}=Math
  let seed=8467
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  // z, half-width, bottom, crown. Interpolate along the spine, including a broad neck.
  const profile=[
    [-6.65,.01,3.25,3.26],[-6.52,1.04,2.28,4.32],[-6.06,2.08,1.26,5.5],
    [-5.15,3,.63,6.45],[-3.65,3.69,.36,7],[-2,3.85,.34,7.09],
    [-.45,3.62,.46,6.86],[1.05,3.22,.62,6.6],[2.4,3.2,.76,6.93],
    // The whole head carries forward: high brow, deep cheeks, short blunt muzzle.
    [3.4,3.04,.90,7.04],[4.2,2.82,1.16,6.88],[4.9,2.47,1.46,6.46],
    [5.5,2.02,1.62,5.86],[6.05,1.62,1.70,5.20],[6.55,1.30,1.80,4.60],
    [6.92,1.03,1.98,4.16],[7.16,.66,2.28,3.84],[7.24,.01,3.06,3.07]]
  // Dwarf species have a short, domed face with a small muzzle. Roborovskis are
  // the shortest of all. Syrians keep the longer head and the broad snout.
  if(dwarf)for(const p of profile){
    const t=smooth(4.2,7,p[0]),brow=Math.exp(-((p[0]-5.3)**2)/.9)
    p[1]*=1+.05*brow-(robo?.16:.2)*t
    p[2]+=.16*t
    p[3]+=brow*(robo?.30:camp?.14:.22)-.12*t
    if(p[0]>3.4)p[0]=3.4+(p[0]-3.4)*(robo?.90:.95)
  }
  const tipZ=profile.at(-1)[0],short=tipZ-7.24
  for(const point of profile){
    const trunk=1-smooth(-1,2.2,point[0])
    const back=Math.exp(-((point[0]+1.9)**2)/8)
    point[1]*=1+trunk*(robo?.05:camp?-.05:dwarf?.018:0)
    point[3]+=back*(robo?.42:camp?-.12:dwarf?.24:0)
  }
  const curve=new T.CatmullRomCurve3(profile.map(([z,w,lo])=>V(z,w,lo)))
  const roof=new T.CatmullRomCurve3(profile.map(([z,,,hi])=>V(z,hi,0)))
  const base=new T.Color(palette.fur).multiplyScalar(.87), belly=new T.Color(palette.belly)
  const stripe=new T.Color(palette.stripe||palette.fur)
  const chocolate=new T.Color(0x513932), toast=new T.Color(0x985931)

  const black=id.endsWith('-black')
  function surface(u,v) {
    const {x:z,y:w,z:lo}=curve.getPoint(u), hi=roof.getPoint(u).y
    const a=cos(v), b=sin(v)
    const cheek=Math.exp(-((z-4)**2)/3)
    const x=w*b*(1-.105*a-.115*cheek*a+.045*cheek*(1-a*a))
    const y=lo+(hi-lo)*(.5+.5*a)
    // Keep the cheek volume behind the eye and taper smoothly to the nose.
    const pad=(dwarf?.12:.16)*cheek*(1-a*a)*(1-smooth(3.55,4.32,y))
    // Two small whisker pads round off the tip of the muzzle.
    const puff=(dwarf?.10:.12)*Math.exp(-((z-6.58-short)**2)/.2-((y-2.72)**2)/.24)
    return V(x+(pad+puff)*b,y,z)
  }
  function pigment(p) {
    const {x,y,z}=p
    const ripple=.065*sin(x*6+z*4)+.075*sin(3*z-x*2)
    const col=base.clone()
    const side=abs(x)
    if(dwarf && palette.stripe){
      const width=(camp?.30:.75)*(.74+.28*smooth(-6,-2,z))
      const line=1-smooth(.07,width,side+ripple*.65)
      col.lerp(stripe,line*smooth(4.2,5.7,y)*(1-smooth(2.8,5.4,z))*.88)
      if(!camp) col.lerp(stripe,.26*smooth(2.5,3.2,side)*(1-smooth(.02,.56,abs(y-3.5-.32*cos(z*1.6)+ripple))))
    }
    if(id==='syrian'){
      const mask=smooth(1.45,2.75,side)*(1-smooth(.1,.94,abs(z-3.61+.44*(y-4)+ripple)))
      col.lerp(toast,.24+.10*smooth(4,6,y)).lerp(chocolate,.66*mask*smooth(2.8,3.6,y))
      const collar=smooth(1.3,2.7,side)*(1-smooth(.12,1.07,abs(z-2.42+.46*(y-4)+ripple)))
      col.lerp(belly,.92*collar*(1-smooth(4.4,5.5,y)))
      col.lerp(chocolate,.28*smooth(4.4,6.75,y)*(1-smooth(.1,1.1,side)))
    }
    if(dwarf && !robo && palette.stripe){
      const arch=abs(y-(3.35+.38*cos(z*1.39)+ripple))
      col.lerp(stripe,(camp?.12:.2)*smooth(2.26,3.15,side)*(1-smooth(.05,.6,arch)))
    }
    if(id==='syrian-panda'){
      const band=1-smooth(-4.32,-3.65,z+ripple+.2*x)+smooth(.8,1.52,z+ripple-.24*x)
      const blaze=(1-smooth(.16,.57,side+ripple))*smooth(4.28,5.91,z)
      col.lerp(stripe,band*(1-blaze))
    }
    if(id==='poli'){
      const patches=sin(z*.89+x*.67)*cos(.78*y+.74*x)+ripple
      col.lerp(chocolate,smooth(.1,.37,patches)).lerp(belly,1-smooth(-.53,-.25,patches))
    }
    if(robo) col.lerp(belly,smooth(3.5,5.5,z)*(1-smooth(3.8,4.25,y)))
    if(black) col.lerp(chocolate,.18*smooth(3,6.8,y))
    const bib=1-smooth(dwarf?2.05:1.45,dwarf?3.7:3.25,y+.31*cos(x*1.25)+ripple-(dwarf?.51:.2)*smooth(1,5,z)+(dwarf?.31*cos(1.39*z):0))
    const muzzle=smooth(4.6,6.5,z)* (1-smooth(2.85,dwarf?4.42:4.05,y+ripple))
    const brow=robo?smooth(3.55,4.55,z)*smooth(4.9,5.55,y)*(1-smooth(.35,.88,abs(side-1.5))):0
    // A soft apricot crescent follows the cheeks, fading into the cream bib.
    const blush=Math.exp(-((z-4.64)**2+(y-3.24)**2*2.6))*smooth(1.76,2.45,side)
    if(!black)col.lerp(new T.Color(0xf0a18a),blush*.23)
    // Bare pink skin shows through the thin hair around the nose.
    const snout=Math.exp(-((z-tipZ)**2)/.35-((y-3.1)**2)/.5)
    return col.lerp(belly,Math.max(bib,muzzle,brow)).lerp(new T.Color(black?0x8d6a62:0xeeb3a5),.5*snout).multiplyScalar(.92+.16*rand())
  }
  const geom=new T.BufferGeometry(), pos=[], colors=[],indices=[], weights=[], joints=[]
  function vertex(p,c) {
    const influence=smooth(-.8,3.75,p.z)
    pos.push(.01*p.x,.01*p.y,.01*p.z)
    colors.push(c.r,c.g,c.b)
    const [j,w]=chestWeights(p,influence)
    const gather=(1-smooth(.6,3.6,p.y))*smooth(-4.2,-1.5,p.z)*(1-smooth(.35,3.7,p.z))*(1-w[2])
    j[3]=bellyIndex
    w[3]=gather
    w[0]-=gather*(1-influence);w[1]-=gather*influence
    joints.push(...j);weights.push(...w)
  }
  const m=88,n=64
  for(let i=0;i<=m;i++) for(let j=0;j<n;j++){
    const p=surface(i/m,j*PI*2/n),tone=pigment(p)
    // Make room behind the separate snout piece for the open mouth.
    if(p.z>5.6)p.z-=.5*(1-smooth(.38,.72,Math.hypot(p.x/1.5,(p.y-2.8)/1.35)/(robo?.80:dwarf?.84:1)))
    vertex(p,tone)
    if(i===m || opening(i+.5,j+.5)) continue
    const a=i*n+j,b=i*n+(j+1)%n
    indices.push(a,a+n,b, b,a+n,b+n)
  }
  const trunkIndices=indices.length
  const seams=stitchSleeves(T,{pos,indices,weights,joints,colors},n,belly,rand)
  // Short tapered guard hairs grow back along the body; their roots share the skin weights.
  const hairStart=pos.length/3,hairNormals=[]
  const fluffy=robo?1.12:dwarf?1.16:1
  for(let i=0;i<5200;i++){
    const u=.05+rand()*.87,v=rand()*PI*2,p=surface(u,v)
    if(opening(u*m,v*n/(PI*2))) continue
    const long=furLength(p,fluffy)
    const along=surface(u-.002,v).sub(p).normalize()
    const side=surface(u,v+.002).sub(p).normalize()
    const normal=side.clone().cross(along).normalize()
    hairNormals.push(normal.x,normal.y,normal.z)
    const tint=pigment(p).multiplyScalar(.9+rand()*.24)
    const j=pos.length/3
    const dir=along.multiplyScalar(long*(.62+.5*rand())).addScaledVector(side,(rand()-.5)*.3*long)
    vertex(p.clone().addScaledVector(side,-.013),tint)
    vertex(p.clone().addScaledVector(side,.013),tint)
    vertex(p.clone().add(dir).addScaledVector(normal,long*(.42+.38*rand())),tint.clone().multiplyScalar(1.1))
    indices.push(j,j+1,j+2)
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geom.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  geom.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geom.setIndex(indices);geom.computeVertexNormals()
  // Shade each fine fibre like its follicle, avoiding glints on back-facing blades.
  for(let k=0;k<hairNormals.length;k+=3)for(let i=0;i<3;i++){
    geom.attributes.normal.setXYZ(hairStart+k+i,hairNormals[k],hairNormals[k+1],hairNormals[k+2])
  }
  // Keep the inside of the chest fold from shining through the short fur.
  const skin=new T.SkinnedMesh(geom,mat(0xffffff,.96,{vertexColors:true,side:T.FrontSide}))
  skin.name='Mantle'
  geom.userData={trunkIndices,trunkPoints:(m+1)*n,seams}
  root.add(skin);group.updateMatrixWorld(true)
  skin.bind(skeleton)
  // The plush layer follows the trunk, the shoulder folds and the forearms.
  const roots=pos.map(v=>v*100),lengths=new Array(pos.length/3).fill(0),ids=[]
  const at=V(0,0,0)
  for(let i=0;i<(m+1)*n;i++){ids.push(i);lengths[i]=furLength(at.fromArray(roots,3*i),fluffy)}
  for(const {rim,rings,rows} of seams){
    const around=rim.reduce((sum,i)=>sum+lengths[i],0)/rim.length
    rows.slice(1,-1).forEach((row,k)=>row.forEach((i,l)=>{ids.push(i);lengths[i]=lengths[rim[l]]*(1-(k+1)/8)+.2*(k+1)/8}))
    rings.slice(1).forEach((ring,k)=>ring.forEach((i,l)=>{
      ids.push(i);lengths[i]=Math.min(around,.22)*(1-smooth(.5,1,(k+1)/(rings.length-1)))+.012
      // Undo the coincident rest ring so neighbouring strands differ.
      roots[3*i]+=7;roots[3*i+1]-=.06*k
    }))
  }
  if(shells){
    const coat=furCoat(T,skin,{ids,roots,lengths,shells,density:robo?11:dwarf?12.5:14})
    root.add(coat)
    group.userData.coat=coat
  }
  skin.roundShoulders=roundShoulders(T,skin,bones,root)
  skin.frustumCulled=false
  skin.castShadow=true;skin.receiveShadow=true
  const details=makeDetails(T,palette,rand)
  // Point on the front of the face at a given x and y, relative to the head joint.
  const cuts=Array.from({length:500},(_,i)=>{const u=.999-.001*i,c=curve.getPoint(u);return [u,c.x,c.z,roof.getPoint(u).y]})
  const onFace=(x,y,out=0)=>{
    const inside=([u,,lo,hi])=>{const a=2*(y-lo)/(hi-lo)-1;return abs(a)<1&&surface(u,Math.acos(a)).x>=abs(x)}
    let near=0,far=cuts.length-1
    while(far-near>1){const mid=near+far>>1;if(inside(cuts[mid]))far=mid;else near=mid}
    return V(x*.01,(y-3.58)*.01,(cuts[far][1]-2.15+out)*.01)
  }
  const eyeSize=robo?1.3:dwarf?1.22:1,eyeY=dwarf?4.78:4.85,eyeZ=5.25
  // Seat the eye on the skin: find how wide this species' face is beside it.
  let eyeX=.8
  while(eyeX<2.6&&onFace(eyeX,eyeY).z*100+2.15>eyeZ)eyeX+=.01
  eyeX-=dwarf?.10:.11
  const earMat=mat(0xffffff,.82,{vertexColors:true,side:T.DoubleSide})
  // Positions on the head are expressed relative to the neck joint (0,3.58,2.15).
  for(const sign of [-1,1]){
    const suffix=sign>0?'L':'R'
    const eye=oval(head,'Eye'+suffix,eyeMat,sign*eyeX,eyeY-3.58,eyeZ-2.15,.44*eyeSize,.48*eyeSize,.40*eyeSize)
    eye.rotation.y=sign*.70
    oval(eye,'Catchlight'+suffix,glint,-.33,.45,.87,.15,.137,.055)
    oval(eye,'Speck'+suffix,glint,.35,-.33,.88,.065,.065,.045)
    const geo=new T.BufferGeometry(),xyz=[],rgb=[],tris=[]
    // A thin shell with a rolled rim, a fold inside the upper edge and a
    // deep bowl that leads into the ear canal.
    const R=22,K=48
    for(let r=0;r<=R;r++)for(let k=0;k<K;k++){
      const f=r/R,t=k*2*PI/K
      const lobe=1+.05*sin(3*t+sign)-.05*Math.exp(-((t-PI*(sign>0?.18:.82))**2)/.05)
      const u=f*cos(t),v=f*sin(t),upper=smooth(-.35,.45,v)
      const fold=Math.exp(-(((f-.64-.05*sin(t*2))/.085)**2))*upper
      const bowl=Math.exp(-(u*u/.13+(v+.34)**2/.17)),canal=Math.exp(-((u+sign*.05)**2+(v+.5)**2)/.022)
      xyz.push(.0088*u*lobe*(1+.16*sin(t)),.0109*v+.007,
        .0030*f*f-.0006*smooth(.93,1,f)+.00085*fold-.0017*bowl-.0016*canal)
      const c=new T.Color(0xc98d80).lerp(new T.Color(black?0x4a3839:dwarf?0x8d7a74:0x77625c),smooth(.1,.8,f))
        .lerp(base,.3*smooth(.9,1,f))
        .lerp(new T.Color(0xe7b3a3),.42*fold).lerp(new T.Color(0x9c5c53),.55*bowl).lerp(new T.Color(0x3d2220),.88*canal)
      rgb.push(c.r,c.g,c.b)
      if(r){const a=r*K+k,b=r*K+(k+1)%K;tris.push(a-K,a,b,b,b-K,a-K)}
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(tris);geo.computeVertexNormals()
    const ear=attach(head,new T.Mesh(geo,earMat),'Ear'+suffix,sign*2.09,2.10,.64)
    ear.rotation.set(-.26,sign*.64,-sign*.44)
    ear.scale.setScalar(robo?.77:camp?.95:dwarf?.86:1)
    if(robo){ear.scale.x*=1.15;ear.scale.y*=.91;ear.position.x*=1.05}
    if(camp){ear.scale.y*=1.13;ear.scale.x*=.9}
    if(dwarf&&!camp&&!robo)ear.scale.x*=1.06
    head.add(makeWhiskers(T,{onFace,size:robo?.80:dwarf?.84:1,sign,color:black?0xd8c6b8:dwarf?0x7b6a5e:0xa98a70,rand}))
    // Tragus: the small flap in front of the canal.
    const flap=oval(ear,'Tragus',mat(base.clone().lerp(new T.Color(0xc98d80),.45)),-sign*.34,.12,.26,.17,.30,.12)
    flap.rotation.z=sign*.35
    attach(head,new T.Object3D(),'Mouth'+suffix,0,-1,4.9)
    for(const hind of [false,true]){
      const paw=attach(root,new T.Group(),'Paw'+(hind?'B':'F')+suffix,sign*(hind?2.14:1.64),.34,hind?-3.45:2.87)
      details.foot(root,paw,hind,suffix)
    }
  }
  // Joints the gestures use as landmarks; the visible face is the snout below.
  const muzzle=attach(head,new T.Group(),'muzzleGroup',0,-.42,tipZ-2.15-.07)
  attach(muzzle,new T.Object3D(),'Nose',0,0,.012)
  attach(head,new T.Object3D(),'LowerLip',0,-1.2,4.8)
  const snout=makeSnout(T,{onFace,pigment,size:robo?.80:dwarf?.84:1,nose:dwarf?.84:1,black,smooth,shells:shells&&Math.min(shells,12)})
  head.add(snout)
  if(shells){
    const trunk=group.userData.coat,whole=trunk.detail
    trunk.detail=count=>{whole(count);snout.userData.coat.detail(count*.6)}
  }
  details.tail(body)
  const snack=oval(head,'Seed',mat(0x8a5634),0,-1.55,5.13,.375,.69,.24)
  snack.rotation.x=-.17; snack.visible=false
  oval(snack,'Stripe',mat(0xffdeb1),0,0,.94,.15,.88,.11)
  // A soft local contact shadow remains legible even on low-resolution shadow maps.
  const shade=new T.CircleGeometry(1,48,0,2*PI)
  const alpha=[]
  for(let i=0;i<shade.attributes.position.count;i++) alpha.push(.13,.067,.032,i===0?.59:0)
  shade.setAttribute('color',new T.Float32BufferAttribute(alpha,4))
  const shadow=new T.Mesh(shade,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
  shadow.name='FloorShadow'
  shadow.rotation.x=-PI/2;shadow.scale.set(4.8,7.3,1);shadow.position.y=.055
  group.add(shadow)
  // Small patches anchor the feet even if shadow mapping is unavailable.
  const contact=shadow.material.clone()
  contact.opacity=.66
  for (const key of ['FL','FR','BL','BR']) {
    const patch=new T.Mesh(shade,contact)
    patch.name='Print'+key
    patch.rotation.x=-PI/2
    patch.scale.set(.011,.016,1)
    root.add(patch)
  }
  group.guardFace=faceGuard(T,skin)
  return {group,stage}
}

