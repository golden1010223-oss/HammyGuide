// Small painted wooden tree. Bake the static ornaments into two meshes.
export function holidayRoom(T, length, width) {
  const root = new T.Group()
  root.name = 'Christmas'
  root.position.y = -1.2
  const layers = [0,1].map(()=>({position:[],normal:[],color:[]}))
  function add(geo,color,x,y,z,lit=0){
    const dst=layers[lit], c=new T.Color(color)
    geo.translate(x,y,z)
    const buffer=geo.index?geo.toNonIndexed():geo
    for (const key of ['position','normal']){
      for(const v of buffer.attributes[key].array) dst[key].push(v)
    }
    for(let i=0;i<buffer.attributes.position.count;i++) dst.color.push(c.r,c.g,c.b)
    if(buffer!==geo)buffer.dispose()
    geo.dispose()
  }
  const x=-15,z=width-5,pi=Math.PI
  add(new T.CylinderGeometry(4.7,3.8,5.5,24),0xad5341,x,2.75,z)
  add(new T.CylinderGeometry(4.9,4.9,.7,24),0xffca79,x,5.1,z)
  add(new T.CylinderGeometry(1,1,5,12),0x83513a,x,6,z)
  const gold=0xffb741,red=0xd43638
  for(let j=0;j<4;j++){
    const r=11.5-j*2.14, h=13-j*.45, base=7+j*6.25
    const geo=new T.CylinderGeometry(.32,r,h,72,7)
    const pos=geo.attributes.position
    for(let i=0;i<pos.count;i++){
      const t=Math.atan2(pos.getX(i),pos.getZ(i))
      const u=.5-pos.getY(i)/h
      const scallop=Math.cos(t*9+j*1.9)
      const taper=(.86+.14*u**4)*(1+.045*u*scallop)
      pos.setXYZ(i,pos.getX(i)*taper,pos.getY(i)-u**4*(.53*scallop+.14*Math.sin(t*18)),pos.getZ(i)*taper)
    }
    geo.computeVertexNormals()
    add(geo,[0x215645,0x236851,0x347d5b,0x479069][j],x,base+h/2,z)
    const strand=[]
    for(let i=0;i<=72;i++){
      const a=i*pi/36, y=1.85+.6*Math.cos(a*4+j)
      const w=(1-y/h)*r*(.86+.14*(1-y/h)**4)*(1+.04*Math.cos(a*9+j*1.9))+.29
      const p=new T.Vector3(x+w*Math.sin(a),base+y,z+w*Math.cos(a))
      strand.push(p)
      if(i===72)continue
      if(i%4===0)add(new T.SphereGeometry(.31,7,5),0xffed9c,...p.toArray(),1)
      if(i%12===2){
        const m=i/12+j
        add(new T.SphereGeometry(.89,12,9),[red,gold,0xffede1][Math.floor(m)%3],p.x,p.y-.68,p.z)
        add(new T.CylinderGeometry(.22,.23,.35,8),gold,p.x,p.y+.21,p.z)
      }
    }
    add(new T.TubeGeometry(new T.CatmullRomCurve3(strand),72,.102,4,false),gold,0,0,0)
  }
  const star=new T.Shape()
  for(let i=0;i<10;i++){
    const a=i*pi/5,r=i%2===0?3:1.5
    star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)
  }
  star.closePath()
  add(new T.ExtrudeGeometry(star,{depth:.55,bevelThickness:.19,bevelSize:.19,bevelSegments:2}),0xffc94d,x,39,z,1)
  function gift(cx,cz,w,h,wrap,ribbon){
    const box=(a,b,d,col,y)=>add(new T.BoxGeometry(a,b,d),col,cx,y,cz)
    box(w,h,w,wrap,h/2)
    box(w+.38,h*.22,w+.38,wrap,h*.89)
    box(w*.17,h+.08,w+.46,ribbon,h/2)
    box(w+.46,h+.08,w*.17,ribbon,h/2)
    for(const sign of [-1,1]){
      const loop=new T.TorusGeometry(w*.12,w*.035,6,16)
      loop.scale(1.24,.65,1).rotateZ(sign*.39)
      add(loop,ribbon,cx+sign*w*.135,h+.65,cz)
    }
  }
  gift(-20,z+11,7.8,7,red,0xffce83)
  gift(-11.6,z+12.5,6.4,4.9,0xf8d5a0,red)
  gift(length+13,width*.42,9.7,9,0x2b7360,0xffcc7c)
  gift(length+19,width*.42+8,6.6,6,red,0xffeccc)
  for(const [i,data] of layers.entries()){
    const geo=new T.BufferGeometry()
    for(const name in data)geo.setAttribute(name,new T.Float32BufferAttribute(data[name],3))
    const mesh=new T.Mesh(geo,i?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):new T.MeshStandardMaterial({vertexColors:true,roughness:.64}))
    mesh.castShadow=!i
    mesh.receiveShadow=!i
    root.add(mesh)
  }
  return root
}
