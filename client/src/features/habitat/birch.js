import {bake} from './bake.js'

// Dimensions in cm. Panels are real extrusions with through-cut windows and doors.
export function makeBirch(T,style){
  const key=style.id.slice(6),root=new T.Group(),unit=new T.Group()
  root.add(unit)
  const {wCm:W,hCm:H,dCm:D}=style.sourceSize||style
  const materials=new Map()
  const face=0xeec28b,light=0xf6d6a8,edge=0xdfa86f,inner=0xa96740,ink=0x543429
  function mat(color){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.84}))
    return materials.get(color)
  }
  function put(geometry,x,y,z,color=face){
    const m=new T.Mesh(geometry,mat(color))
    m.position.set(x,y,z);m.castShadow=m.receiveShadow=true
    unit.add(m)
    return m
  }
  function plank(w,h,d,x,y,z,color=face,tilt=0){
    const m=put(new T.BoxGeometry(w,h,d),x,y,z,color)
    m.rotation.z=tilt
    return m
  }
  function circle(x,y,r){
    const p=new T.Path()
    p.absarc(x,y,r,0,2*Math.PI)
    return p
  }
  function slot(x,y,w,h){
    const p=new T.Path()
    p.moveTo(x-w/2,y);p.lineTo(x+w/2,y);p.lineTo(x+w/2,y+h);p.lineTo(x-w/2,y+h);p.closePath()
    return p
  }
  function panel(shape,x,y,z,color=face,rot=0,depth=.32){
    const g=new T.ExtrudeGeometry(shape,{depth,bevelSize:.042,bevelThickness:.042,bevelSegments:2,curveSegments:12})
    g.translate(0,0,-depth/2)
    const m=put(g,x,y,z,color)
    m.rotation.y=rot
    return m
  }
  function facade(x,y,z,w,h,{door=0,pitch=0,holes=[],rot=0,color=face}={}){
    const p=new T.Shape(),a=w/2
    p.moveTo(-a,0)
    if(door){
      const r=door/2,leg=Math.max(.4,h-r-(key==='sleepy'?2.65:.55))
      p.lineTo(-r,0);p.lineTo(-r,leg);p.absarc(0,leg,r,Math.PI,0,true);p.lineTo(r,0)
    }
    p.lineTo(a,0);p.lineTo(a,h)
    if(pitch)p.lineTo(0,h+pitch)
    p.lineTo(-a,h);p.closePath()
    p.holes.push(...holes)
    panel(p,x,y,z,color,rot)
  }
  function room(x,y,z,w,h,d,door,pitch=0,holes=[],window=true){
    facade(x,y,z+d/2-.16,w,h,{door,pitch,holes})
    facade(x,y,z-d/2+.16,w,h,{pitch,color:inner})
    for(const s of [-1,1]){
      const r=Math.min(1.87,h*.31,d*.28)
      facade(x+s*(w/2-.18),y,z,d-.62,h,{rot:Math.PI/2,color:edge,
        holes:window?[circle(0,h*.53,r)]:[]})
      for(const t of [.22,.8])plank(.21,.51,.09,x+s*(w/2-.37),y+h*t,z+d/2+.055,light)
    }
    if(!pitch)plank(w+.25,.37,d+.22,x,y+h,z,light)
    else for(const s of [-1,1]){
      const angle=-s*Math.atan2(pitch,w/2)
      const len=Math.hypot(w/2,pitch)+.4
      for(let j=0;j<4;j++)plank(len,.36,(d+.7)/4-.035,x+s*w/4,y+h+pitch/2+.19,z+(j-1.5)*(d+.7)/4,j%2?face:light,angle)
    }
  }
  function fence(x,y,z,w,d){
    for(const side of [-1,1])plank(.27,1.5,d,x+side*w/2,y+.75,z-d/2,edge)
    const n=Math.round(w/.86)
    for(let i=0;i<n;i++)plank(w/n-.09,1.55,.29,x-w/2+(i+.5)*w/n,y+.775,z,light)
    plank(w+.16,.36,.29,x,y+.51,z+.16,edge)
  }
  function stair(x,z,w,h,d,n=5){
    const slope=Math.atan2(h,d)
    for(const side of [-1,1]){
      const rail=plank(.26,.65,Math.hypot(h,d),x+side*w/2,h/2,z-d/2,edge)
      rail.rotation.x=slope
    }
    for(let j=0;j<n;j++)plank(w,.28,d/n*.83,x,h*(j+.55)/n,z-d*(j+.56)/n,j%2?face:light)
  }
  if(key==='terrace'){
    // A flat, open upper landing. The ramp occupies a separate bay.
    room(-4.25,.05,0,19.1,6.72,22.6,7.6,0,[circle(-5.94,3.86,1.42)])
    plank(19.5,.33,22.9,-4.25,6.835,0,light)
    room(-4.25,7,-6.96,19,6.8,8.5,6.6,0,[circle(5.72,3.68,1.66)])
    plank(.28,1.05,13,-13.7,7.525,4.83,edge)
    plank(19.3,.54,.28,-4.25,7.27,11.33,edge)
    stair(9.7,11.25,7.75,7,20.6,10)
    plank(8.7,.32,2,9.65,6.84,-10.41,light)
  }else if(key==='arch'){
    for(const side of [-1,1]){
      const arc=new T.Shape()
      arc.absarc(0,0,7,0,Math.PI,false)
      arc.absarc(0,0,4.55,Math.PI,0,true);arc.closePath()
      panel(arc,0,0,side*3.2,face,0,.5)
    }
    for(let i=0;i<9;i++){
      const a=(i+.5)*Math.PI/9
      plank(1.65,.42,6.85,5.95*Math.cos(a),5.95*Math.sin(a),0,i%2?light:edge,a-Math.PI/2)
    }
  }else if(key==='puzzle'){
    plank(12,.75,6,0,.38,0)
    for(const s of [-1,1])plank(.6,5.7,1.25,5.48*s,3.35,0,edge)
    const rod=put(new T.CylinderGeometry(.21,.21,11.7,16),0,5.3,0,inner)
    rod.rotation.z=Math.PI/2
    for(let j=0;j<3;j++){
      const x=(j-1)*3.38
      const cube=plank(3.06,3.06,3.06,x,5.3,0,[0xea8e8d,0x70b9c8,0xeebb4a][j])
      const a=cube.rotation.x=[.21,-.3,.36][j]
      for(const k of (j===0?[0]:j===1?[-1,1]:[-1,0,1])){
        const pip=put(new T.CylinderGeometry(.19,.19,.05,12),x+.78*k,5.3+.76*k*Math.cos(a)-1.54*Math.sin(a),.76*k*Math.sin(a)+1.54*Math.cos(a),ink)
        pip.rotation.x=Math.PI/2+a
      }
    }
  }else if(key==='barrel'){
    for(const s of [-1,1]){
      facade(0,1.7,s*2.75,17,6.8,{holes:[circle(-5.1,3.4,2.3),circle(5.1,3.4,2.3)]})
      plank(17,.4,5.8,0,s>0?8.35:1.8,0,light)
    }
    put(new T.CylinderGeometry(1.65,1.65,6,32),0,1.65,0,edge).rotation.x=Math.PI/2
    for(const s of [-1,1])put(new T.SphereGeometry(.15,8,8),s*.57,1.95,3.05,ink)
  }else if(key==='sleepy'){
    room(0,0,0,W,8,D,4.8,0,[],false)
    for(const s of [-1,1]){
      const x=s*2.35
      for(let i=-3;i<=3;i++)plank(.49,.16,.12,x+i*.39,6.39+i*i*.039,D/2+.08,ink,.19*i)
      for(const i of [-1,0,1])plank(.17,.55,.12,x+i*.86,6.18+i*i*.16,D/2+.08,ink,.51*i)
      plank(.4,.48,D,W*.46*s,8.31,0,face)
    }
  }else if(key==='meadow'){
    room(-2.5,0,0,8.9,5.64,D,5.4,1.97)
    room(4.49,0,0,5,4.6,D,0,1.25,[-1,1].flatMap(s=>[1.72,2.84].map(y=>slot(s*.62,y,.75,.76))))
  }else if(key==='cottage'){
    room(0,0,0,W-.75,6.36,D,0,1.47,[circle(0,3.12,2.51),circle(-4,4.4,.24)],false)
  }else if(key==='steps'){
    room(-4.45,0,-2.18,8.86,10.56,10,0,3.18,[circle(0,7.77,2.27)],false)
    room(4.46,0,-2.18,8.84,10.56,10,5.9,1.19)
    for(let i=0;i<3;i++)plank(7.25,.46,4.44-i*1.17,-4.45,1.67*i+1.65,5.05-i*.585,light)
  }else if(key==='ladder'){
    room(-3,0,0,9.28,10.35,D,5.65,3)
    plank(5.76,.52,D*.5,4.57,6,-D*.25,light)
    stair(4.57,D/2,5.28,6,D/2)
  }else{
    const balcony=key==='balcony',duplex=key==='duplex',loft=key==='loft'
    const level=H*.51,left=W*(balcony?.58:duplex?.69:.49)
    const lx=(left-W)/2,rx=left/2,back=-D*.225
    room(lx,0,0,left,level,D,Math.min(left*.79,6.25))
    room(rx,0,back,W-left,level,D*.55,0,0,[],true)
    if(balcony){
      room(lx,level,back,left,level*.71,D*.55,0,2.33,[circle(0,2.71,2.18)])
      room(rx,level,back,W-left,level*.71,D*.55,0,1.62)
      fence(lx,level+.24,D*.47,left-.13,D*.41)
      plank(W-left,.44,D*.44,rx,level,D*.278,light)
      fence(rx,level+.24,D*.47,W-left-.14,D*.41)
    }else{
      const upperX=duplex?lx:0,upperW=duplex?left:W
      const upperH=H-level-(duplex?2.56:loft?1.45:.4)
      const holes=[-3,-1,1,3].map(j=>slot(j,1.65,.54,2.24))
      // Offset the upper doorway by building separate panels for the landing.
      if(duplex)room(lx,level,back,left,upperH,D*.55,0,2.25,holes)
      else{
        room(lx,level,back,left,upperH,D*.55,0,loft?1.1:0,loft?[circle(0,upperH*.5,1.92)]:holes.map((_,i)=>slot((i<2?-1:1)*.65,i%2?3.18:2,.77,.8)),false)
        room(rx,level,back,W-left,upperH,D*.55,4.12,loft?1.1:0)
      }
      if(loft)fence(lx,level+.24,D*.47,left-.42,D*.39)
      stair(rx,D*.5,W-left-.6,level,D*.46,loft?4:6)
    }
  }
  unit.updateMatrixWorld(true)
  const box=new T.Box3().setFromObject(unit),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
  unit.scale.set(style.wCm/size.x,style.hCm/size.y,style.dCm/size.z)
  unit.position.set(-center.x,-box.min.y,-center.z).multiply(unit.scale)
  bake(T,unit)
  root.userData.span={w:style.wCm,d:style.dCm,h:style.hCm}
  root.name=style.id
  return root
}
