import {furCoat} from './fur.js'
// The front of the face as one continuous furry surface, drawn from photographs of
// real hamsters: a soft pink nose that grows out of the bridge, a long split below
// it, and a wide, flat mouth tucked under the snout with a small receding chin.
//
// Rows of the mesh follow the lips, so the seam stays crisp, and a hidden band
// between the lips opens into the mouth. Two morphs: 0 drops the jaw, 1 sniffs.
// x and y are centimetres in body space; onFace gives the depth of the skin there.
export function makeSnout(T,{onFace,pigment,size=1,nose=1,black,smooth,shells=12}){
  const {exp,abs,max,min,hypot,sin,PI}=Math
  const W=1.5,LOW=1.38,HIGH=4.15,BASE=2.9,END=.80,COLS=80,UP=46,DOWN=20,BAND=6
  // Flat inverted V, with the corners just turning up.
  const line=s=>{const e=min(s,END);return 2.35-.40*e+.06*e*e+.18*smooth(.42,END,e)}
  const noseY=3.20
  function sculpt(x,y,below){
    const s=abs(x),L=line(s),d=below?L-y:y-L
    const edge=1-smooth(.55,1,hypot(x/W,(y-2.8)/(y>2.8?1.33:1.4)))
    const along=1-smooth(.55,END+.04,s)
    if(below){
      const lip=.035*exp(-((d-.07)**2)/.005)*along
      const chin=.10*exp(-((d-.33)**2)/.06-(s*s)/.22)
      return {z:(.01+lip+chin)*edge-.05*exp(-(d*d)/.0016)*along-.10*(1-edge),d,edge,along,s,n:0,nostril:0,split:0}
    }
    // Nose: a rounded button, wider on top, whose upper edge melts into the bridge.
    const v=(y-noseY)/.36,u=s/(nose*.50*(.86+.20*max(-1,min(1,v))))
    const n=1-smooth(.35,1.12,hypot(u,v>0?v*.72:v))
    const bridge=.06*exp(-(s*s)/.16)*smooth(3.3,3.7,y)
    const ny=y-noseY+.10,ns=s-nose*.235-.45*ny
    const nostril=exp(-(ns*ns)/.0052-(ny*ny)/.0036)+.55*exp(-((s-nose*.35)**2)/.003-((ny-.055)**2)/.0025)
    const pads=.13*exp(-((s-.44)**2)/.13-((y-2.66)**2)/.10)
    const split=exp(-(s*s)/.0026)*(1-smooth(3.0,3.16,y))
    return {z:(.02+.25*n+bridge+pads-.07*split-.07*min(1,nostril))*edge-.05*exp(-(d*d)/.0016)*along-.10*(1-edge),d,edge,along,s,n,nostril:min(1,nostril),split}
  }
  const pos=[],jaw=[],sniff=[],rgb=[],ix=[],roots=[],lengths=[],ids=[],band=[]
  const pink=new T.Color(black?0x9a6762:0xe58d90),rose=new T.Color(black?0x7d4f4c:0xe9a79f),
    slit=new T.Color(black?0x2a1716:0x7c3a38),deep=new T.Color(0x3c1416),tongue=new T.Color(0xd77f7c)
  const J=.40,open=s=>max(0,1-(s/END)**2)
  const place=(x,y)=>onFace(x*size,BASE+(y-BASE)*size)
  function put(x,y,z,jy,jz,sy,sz,c,length){
    const p=place(x,y)
    pos.push(p.x,p.y,p.z+.01*z*size)
    const q=jy?place(x,y+jy):p,t=sy?place(x,y+sy):p
    jaw.push(q.x-p.x,q.y-p.y,q.z-p.z+.01*jz*size)
    sniff.push(t.x-p.x,t.y-p.y,t.z-p.z+.01*sz*size)
    rgb.push(c.r,c.g,c.b);roots.push(x*size,BASE+(y-BASE)*size,p.z*100+2.15);lengths.push(length)
    return pos.length/3-1
  }
  function skin(x,y,below){
    const r=sculpt(x,y,below),p=place(x,y)
    const c=pigment(new T.Vector3(x*size,BASE+(y-BASE)*size,p.z*100+2.15))
    // Thinly haired skin glows pink round the nose and the lips.
    const warm=exp(-(r.s*r.s)/(.30*nose)-((y-noseY-.08)**2)/.20)
    const lips=exp(-r.d/.13)*r.along
    c.lerp(rose,min(.85,.72*warm+.62*lips))
    c.lerp(pink,.95*smooth(.12,.62,r.n))
    c.lerp(slit,max(.85*r.nostril,.72*r.split,.9*exp(-(r.d*r.d)/.0009)*r.along))
    // Velvet on the nose, sparse at the lips, plush again over the pads.
    const bare=max(smooth(.05,.5,r.n),min(1,1.25*exp(-r.d/.085))*r.along,.9*r.split)
    const length=.010+.10*(1-bare)*smooth(0,.3,r.edge)*(1-.45*warm)
    const near=1-smooth(.12,.95,r.d),drop=below?J*open(r.s)*near:0
    const lift=below?0:.05*r.n+.035*exp(-((r.s-.44)**2)/.13-((y-2.66)**2)/.10)
    return put(x,y,r.z,-drop+(below?0:.03*open(r.s)*near),below?-.10*drop:0,lift,.03*r.n-.05*r.nostril,c,length)
  }
  const ROW=COLS+1
  function sheet(rows,make){
    const first=pos.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=COLS;i++){
      const at=make((i/COLS*2-1)*W,j/rows)
      if(i&&j)ix.push(at-ROW-1,at-ROW,at-1,at-1,at-ROW,at)
    }
    return first
  }
  // Finer rows close to the lips.
  const ease=f=>f*(.35+.65*f)
  sheet(DOWN,(x,f)=>{const L=line(abs(x));return skin(x,L+(LOW-L)*ease(1-f),true)})
  const start=sheet(UP,(x,f)=>{const L=line(abs(x));return skin(x,L+(HIGH-L)*f**1.25,false)})
  const furred=pos.length/3
  for(let i=0;i<furred;i++)ids.push(i)
  const inside=sheet(BAND,(x,f)=>{
    const s=abs(x),hollow=sin(PI*f),c=deep.clone().lerp(tongue,(1-smooth(.14,.34,s))*exp(-((f-.3)**2)/.02))
    return put(x,line(s),-.07,-(1-f)*J*open(s),-.20*hollow,0,0,c,0)
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(ix)
  geo.computeVertexNormals()
  for(let i=inside;i<pos.length/3;i++)geo.attributes.normal.setXYZ(i,0,0,1)
  geo.morphAttributes.position=[jaw,sniff].map(a=>new T.Float32BufferAttribute(a,3));geo.morphTargetsRelative=true
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.78}))
  mesh.name='Snout';mesh.receiveShadow=true;mesh.morphTargetInfluences=[0,0]
  mesh.userData.rows={start,inside}
  if(shells){
    const coat=furCoat(T,mesh,{ids,roots,lengths,shells,density:15/size})
    mesh.add(coat);mesh.userData.coat=coat
  }
  // Two small incisors just behind the upper lip.
  const ivory=new T.MeshStandardMaterial({color:0xf6e6bf,roughness:.4})
  for(const side of [-1,1]){
    const tooth=new T.Mesh(new T.CapsuleGeometry(.00045*size,.0009*size,4,10),ivory)
    tooth.scale.z=.6
    tooth.position.copy(place(side*.052,2.30));tooth.position.z-=.0010*size
    mesh.add(tooth)
  }
  return mesh
}

// Long fine whiskers in rows across each pad, one draw call per side.
export function makeWhiskers(T,{onFace,size=1,sign,color,rand}){
  const points=[],pad=onFace(sign*.5*size,2.9+(2.72-2.9)*size)
  for(let row=0;row<4;row++)for(let k=0;k<4;k++){
    const from=onFace(sign*(.34+.17*k)*size,2.9+(2.96-.15*row-.03*k-2.9)*size).sub(pad)
    const long=(.017+.0075*k+.006*rand())*(size<1?.95:1)
    const up=.34-.25*row+.12*(rand()-.5),back=-.10-.16*k
    const to=new T.Vector3(sign*long,long*up,long*back).add(from)
    const mid=from.clone().lerp(to,.5);mid.y+=long*.10;mid.z+=long*.10
    const line=new T.QuadraticBezierCurve3(from,mid,to).getPoints(8)
    for(let i=1;i<line.length;i++)points.push(line[i-1],line[i])
  }
  const lines=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({color,transparent:true,opacity:.27,depthWrite:false}))
  lines.name='Whiskers'+(sign>0?'L':'R');lines.position.copy(pad);lines.raycast=()=>{}
  return lines
}
