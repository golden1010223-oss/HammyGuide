import {bake} from './bake.js'

// Hand-built supplies in centimetres. Each ends up as one vertex-coloured mesh.
const {sin,cos,PI}=Math
const roll=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
function kit(T,seed){
  const unit=new T.Group(),rand=roll(seed)
  const shade=(hex,by=.1)=>new T.Color(hex).multiplyScalar(1-by/2+by*rand())
  const add=(geometry,x,y,z,color,by=.1)=>{
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:shade(color,by)}))
    mesh.position.set(x,y,z);unit.add(mesh)
    return mesh
  }
  const box=(w,h,d,x,y,z,c,by)=>add(new T.BoxGeometry(w,h,d),x,y,z,c,by)
  const ball=(r,x,y,z,c,sx=1,sy=1,sz=1)=>{const m=add(new T.SphereGeometry(r,16,12),x,y,z,c);m.scale.set(sx,sy,sz);return m}
  // A rod between two points, used for logs, ropes and stems.
  const rod=(a,b,r,c,{end=r,sides=12,by=.12}={})=>{
    const p=new T.Vector3(...a),q=new T.Vector3(...b),len=p.distanceTo(q)
    const m=add(new T.CylinderGeometry(end,r,len,sides),0,0,0,c,by)
    m.position.copy(p).add(q).multiplyScalar(.5)
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
    return m
  }
  // A log with pale cut ends and a ring or two.
  const log=(a,b,r,c=0xa9744a)=>{
    rod(a,b,r,c,{sides:14})
    const p=new T.Vector3(...a),q=new T.Vector3(...b),dir=q.clone().sub(p).normalize()
    for(const [at,sign] of [[p,-1],[q,1]])for(const [k,color] of [[.86,0xefd0a0],[.5,0xd9ac74],[.4,0xefd0a0]]){
      const disc=add(new T.CircleGeometry(r*k,18),0,0,0,color,.04)
      disc.position.copy(at).addScaledVector(dir,sign*(.02+.02*(1-k)))
      disc.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),dir.clone().multiplyScalar(sign))
    }
  }
  const tube=(points,r,c,n=40)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),n,r,8),0,0,0,c,.06)
  const lathe=(profile,c,y=0)=>add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),0,y,0,c,0)
  const leaf=(x,y,z,len,w,yaw,lean,c)=>{
    const g=new T.BufferGeometry(),p=[]
    const at=u=>[w*sin(PI*Math.min(1,u*.9+.1))*.5,len*u*cos(lean*u),len*u*sin(lean*u)]
    for(let i=0;i<4;i++){
      const [a,ay,az]=at(i/4),[b,by,bz]=at((i+1)/4)
      const quad=[[-a,ay,az],[a,ay,az],[-b,by,bz],[a,ay,az],[b,by,bz],[-b,by,bz]]
      p.push(...quad.flat(),...[...quad].reverse().flat())
    }
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals()
    const m=add(g,x,y,z,c,.3);m.rotation.y=yaw
    return m
  }
  return {T,unit,rand,add,box,ball,rod,log,tube,lathe,leaf}
}

// Remove the doorway from a curved shell. A trim covers the cut edge.
function openShell(T,geometry,inside){
  const g=geometry.toNonIndexed(),p=g.attributes.position,out=[],nor=[]
  for(let i=0;i<p.count;i+=3){
    const c=[0,1,2].reduce((s,k)=>[s[0]+p.getX(i+k)/3,s[1]+p.getY(i+k)/3,s[2]+p.getZ(i+k)/3],[0,0,0])
    if(inside(...c))continue
    for(let k=0;k<3;k++){
      out.push(p.getX(i+k),p.getY(i+k),p.getZ(i+k))
      const q=g.attributes.normal;nor.push(q.getX(i+k),q.getY(i+k),q.getZ(i+k))
    }
  }
  const r=new T.BufferGeometry()
  r.setAttribute('position',new T.Float32BufferAttribute(out,3));r.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  return r
}
const inward=g=>{
  const r=g.index?g.toNonIndexed():g,p=r.attributes.position,n=r.attributes.normal
  for(let i=0;i<p.count;i+=3)for(const a of [p,n]){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
    a.setXYZ(i,a.getX(i+1),a.getY(i+1),a.getZ(i+1));a.setXYZ(i+1,x,y,z)
  }
  for(let i=0;i<n.count;i++)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i))
  return r
}

const builders={
  'hideout-coconut'({T,add,tube,rand,rod}){
    const R=9,door=(x,y,z)=>z>0&&Math.hypot(x,Math.max(0,y-3.6))<3.9
    const dome=r=>{const g=new T.SphereGeometry(r,72,36,0,2*PI,0,PI*.5);g.scale(1,1.2,.96);return openShell(T,g,door)}
    add(dome(R),0,0,0,0x7a4b2c,0)
    add(inward(dome(R-.55)),0,0,0,0xd6b98c,0)
    // Coarse fibres follow the husk from crown to rim.
    for(let i=0;i<130;i++){
      const a=rand()*2*PI,t=.16+rand()*.95,pts=[]
      for(let k=0;k<4;k++){const q=t+k*.1;pts.push([R*1.008*sin(q)*cos(a+.03*k),R*1.21*cos(q),R*.968*sin(q)*sin(a+.03*k)])}
      if(pts.some(([x,y,z])=>y<.1||door(x,y,z)||Math.hypot(x,Math.max(0,y-3.6))<4.4&&z>0))continue
      tube(pts,.07,[0x9a6840,0xb98556,0x5f3820][i%3],6)
    }
    const rim=[]
    for(let i=0;i<=24;i++){
      const u=i/24,a=PI*(1-(u-.2)/.6)
      const [x,y]=u<.2?[-3.95,3.6*u/.2]:u>.8?[3.95,3.6*(1-u)/.2]:[3.95*cos(a),3.6+3.95*sin(a)]
      rim.push([x,y,.96*Math.sqrt(Math.max(0,R*R-x*x-(y/1.2)**2))])
    }
    tube(rim,.42,0xd9b27c,90)
    tube([[-1.1,R*1.17,0],[-.9,12.2,0],[0,12.9,0],[.9,12.2,0],[1.1,R*1.17,0]],.22,0xd9b27c)
    rod([-8.2,.25,-3],[8.2,.25,-3],.25,0xe7d3ab)
  },
  'hideout-log-cabin'({box,log,rod,ball,rand}){
    const r=.92,w=11,d=8.6,n=6
    for(let i=0;i<n;i++){
      const y=r+i*1.72
      for(const s of [-1,1])log([s*w*.9,y+.45,-d-.9],[s*w*.9,y+.45,d+.9],r,i%2?0xa9744a:0xb98155)
      log([-w,y,-d+.3],[w,y,-d+.3],r,0x9c683f)
      if(i<4){log([-w,y,d-.3],[-3.9,y,d-.3],r,0xb07a4d);log([3.9,y,d-.3],[w,y,d-.3],r,0xb07a4d)}
      else log([-w,y,d-.3],[w,y,d-.3],r,0xb07a4d)
    }
    for(const s of [-1,1])box(.9,7.4,1.5,s*3.8,3.7,d-.1,0xe9c48d)
    box(8.9,.9,1.7,0,7.5,d-.05,0xe9c48d)
    const eave=10.6,rise=6.2,half=12.6,len=Math.hypot(rise,half),tilt=Math.atan2(rise,half)
    for(const s of [-1,1])for(let j=0;j<8;j++){
      const plank=box(len,.55,2.5,s*half/2,eave+rise/2,(j-3.5)*2.56,j%2?0xd9a973:0xe6bd88,.14)
      plank.rotation.z=-s*tilt
    }
    for(const z of [-d+.1,d-.5])for(let k=0;k<4;k++){
      const x=half-2.7-k*2.7;log([-x,eave+.4+k*1.3,z],[x,eave+.4+k*1.3,z],.72,0xb98155)
    }
    rod([0,eave+rise+.3,-10.6],[0,eave+rise+.3,10.6],.55,0x8f5d38)
    for(let i=0;i<22;i++){
      const s=i%2?1:-1,t=rand(),z=(rand()-.5)*19
      ball(.5+rand()*.55,s*half*t,eave+rise*(1-t)+.55,z,[0x8fae6b,0x7c9c5a,0xa9c283][i%3],1.3,.45,1)
    }
  },
  'hideout-hay-tunnel'({T,add,tube,rand,box}){
    const R=6.2
    const shell=r=>new T.CylinderGeometry(r,r,24,48,1,true).rotateZ(PI/2)
    add(shell(R),0,R,0,0xc9a861,0)
    add(inward(shell(R-.55)),0,R,0,0xe9d49b,0)
    for(let i=0;i<30;i++){
      const x=-11.7+i*.807,ring=[]
      for(let k=0;k<=14;k++){const a=k/14*2*PI;ring.push([x+.22*sin(a*5+i*PI),R+(R+.12)*cos(a),(R+.12)*sin(a)])}
      tube(ring,.36,[0xd9bd77,0xc7a65c,0xe6d092,0xb8c07a][i%4],44)
    }
    for(const x of [-12,12]){
      const braid=[]
      for(let k=0;k<=40;k++){const a=k/40*2*PI;braid.push([x+.2*sin(a*14),R+(R-.05+.18*cos(a*14))*cos(a),(R-.05+.18*cos(a*14))*sin(a)])}
      tube(braid,.55,0xb98f4b,120)
    }
    for(let i=0;i<46;i++){
      const a=rand()*PI,x=(rand()-.5)*23,l=1+rand()*1.6,y=R+R*sin(a),z=R*cos(a)
      tube([[x,y,z],[x+l*.4,y+.5*sin(a)+.1,z*1.06],[x+l,y+.9*sin(a),z*1.13]],.07,0xead9a0,4)
    }
    box(23,.4,7,0,.7,0,0xdcc27e)
  },
  'toy-rope-bridge'({tube,box,log}){
    for(const x of [-13,13])for(const z of [-4.2,4.2])log([x,0,z],[x,9.6,z],.85,0xb07c4f)
    for(const x of [-13,13])box(2.2,.6,9.6,x,3.6,0,0xe2b681)
    const sag=x=>3.3+1.5*(x/13)**2
    for(const z of [-3.9,3.9]){
      tube(Array.from({length:9},(_,i)=>{const x=-13+i*3.25;return [x,sag(x),z]}),.24,0xd8bd8b)
      tube(Array.from({length:9},(_,i)=>{const x=-13+i*3.25;return [x,sag(x)+4.4,z]}),.26,0xcfb07a)
      for(let i=0;i<8;i++){const x=-11.4+i*3.25;tube([[x,sag(x),z],[x,sag(x)+4.4,z]],.14,0xd8bd8b,4)}
    }
    for(let i=0;i<11;i++){const x=-11.3+i*2.26;box(1.8,.55,8.4,x,sag(x)+.25,0,i%2?0xe9c18a:0xd6a56c,.16).rotation.z=Math.atan(3*x/169)}
  },
  'toy-stump-steps'({log,ball,rand}){
    for(const [x,z,r,h] of [[-7.4,1.5,3.9,3.1],[-.2,-1.2,4.2,5.6],[7.2,1.2,3.9,8.2]]){
      log([x,0,z],[x,h,z],r,0x8c5c39)
      for(let i=0;i<20;i++){const a=i/20*2*PI;log([x+r*cos(a),0,z+r*sin(a)],[x+r*cos(a),h-.15-rand()*.5,z+r*sin(a)],.5,i%2?0x7c4f30:0x9a6a43)}
      for(let i=0;i<7;i++){const a=rand()*6.28;ball(.6+rand()*.5,x+(r+.3)*cos(a),.4,z+(r+.3)*sin(a),i%2?0x86a763:0xa2bd7b,1.2,.7,1.2)}
    }
  },
  'toy-sprout-tray'({box,leaf,rand}){
    box(17,.7,12,0,.35,0,0xd7a76f)
    for(const s of [-1,1]){box(17,2.9,.7,0,1.45,s*5.7,0xecc793);box(.7,2.9,12,s*8.2,1.45,0,0xe2b882)}
    box(15.8,1.6,10.8,0,1.5,0,0x6b4a33)
    for(let i=0;i<330;i++)leaf((rand()-.5)*15,2.2,(rand()-.5)*10,4.2+rand()*3.8,.34+rand()*.2,rand()*6.28,rand()*.75,[0x8fc15f,0x74ab4c,0xa8d274,0x5f9840][i%4])
  },
  'toy-forage-board'({T,add,box,ball,rand}){
    box(19,1.5,14,0,.75,0,0xecc592)
    box(18,.16,13,0,1.56,0,0xf5d9ae)
    const bits=[0x6b4a33,0xe0b56a,0x93ad62,0xd98c54]
    for(let i=0;i<6;i++){
      const x=(i%3-1)*5.7,z=(i<3?-1:1)*3.2
      add(new T.CylinderGeometry(2.15,2.15,.1,28),x,1.66,z,0xa97446)
      add(new T.TorusGeometry(2.2,.2,8,32),x,1.7,z,0xd8a468).rotation.x=PI/2
      for(let k=0;k<6;k++)ball(.34,x+(rand()-.5)*2.3,1.9,z+(rand()-.5)*2.3,bits[(k+i)%4],1,.7,1.5).rotation.y=rand()*3
      if(i===0||i===4){
        add(new T.CylinderGeometry(2.3,2.3,.7,28),x+1.5,2.3,z+.3,i?0xf0b6a4:0xa9c8a6,0)
        ball(.6,x+1.5,3,z+.3,0xf9ead1)
      }
    }
  },
  'decor-moss-stones'({T,add,ball,rand,leaf}){
    const stone=(x,y,z,r,sx,sy,sz,c)=>{
      const g=new T.IcosahedronGeometry(r,4),p=g.attributes.position
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getY(i),d=p.getZ(i),k=1+.07*sin(a*1.1+z)+.06*sin(b*1.5+x)*cos(d*1.2)
        p.setXYZ(i,a*k,b*k,d*k)
      }
      g.computeVertexNormals();add(g,x,y,z,c,.04).scale.set(sx,sy,sz)
    }
    stone(-2.6,2.6,0,4.6,1.1,.8,.95,0xb9b2a8);stone(4.6,1.7,1,3.2,1.1,.75,1,0xa59e95);stone(1.6,1.1,3.9,1.9,1.2,.75,1,0xcac3b7)
    for(let i=0;i<70;i++){const a=rand()*6.28,t=rand()**.6*3.5;ball(.45+rand()*.5,-2.6+t*1.1*cos(a),6.35-t*t*.17,t*.95*sin(a),[0x86a65f,0x9dbb72,0x6f9150][i%3],1.15,.6,1.15)}
    for(let i=0;i<14;i++)leaf(6.6+rand()-.5,0,-1.5+rand()*2,2.6+rand()*3,.4,rand()*6.28,.7,0x8fb765)
  },
  'decor-dried-flowers'({lathe,tube,ball,rand}){
    lathe([[0,0],[3.3,0],[3.9,1],[4.1,3.6],[3.2,6],[2.8,7],[3.1,7.3],[2.5,7.2],[2.5,6.5],[0,6.4]],0xe6d3bd)
    lathe([[3.98,2],[4.16,3],[4.14,3.5],[4,3.9]],0xc98d6c)
    const tones=[0xb7a0d4,0x9c84c0,0xf0c983,0xe9a69a,0xf6ead2]
    for(let i=0;i<26;i++){
      const a=i*2.4,l=1.2+(i%5)*.75,h=12.5+rand()*5.5,x=l*cos(a),z=l*sin(a)
      tube([[x*.25,6.3,z*.25],[x*.6,h*.72,z*.6],[x,h,z]],.1,0xa9b083,8)
      for(let k=0;k<6;k++)ball(i%5>1?.5-.03*k:.38,x*(1+.02*k)+(k%2?.2:-.2),h-1.3+k*.5,z*(1+.02*k)+(k%3-1)*.16,tones[i%5],1,.9,1)
    }
  },
  'bowl-terracotta'({lathe,ball}){
    lathe([[0,0],[3.9,0],[4.7,.5],[5,1.8],[5.1,3.1],[4.85,3.35],[4.5,3.1],[4.3,1.5],[3.8,1],[0,.9]],0xd58d68)
    lathe([[4.93,1.3],[5.06,1.6],[5.1,2.2],[5.06,2.4]],0xf2d9bd)
    for(let i=0;i<5;i++){const a=PI/2+(i-2)*.34;ball(i===2?.5:.34,5.02*cos(a),i===2?1.5:2.1,5.02*sin(a),0xfbeedd,1,1,.45).rotation.y=PI/2-a}
  },
  'sandbath-terracotta'({lathe,add,rand,ball,T}){
    lathe([[0,0],[10,0],[11.3,.8],[12,3.4],[12.1,6.2],[11.7,6.7],[11.1,6.4],[10.9,3],[10.4,1.6],[0,1.5]],0xdb9a77)
    lathe([[11.92,2.9],[12.12,3.3],[12.16,4.4],[12.1,4.8]],0xf4dcc4)
    const sand=new T.CircleGeometry(10.95,64,0,2*PI),ring=new T.RingGeometry(.01,10.95,56,14),p=ring.attributes.position
    sand.dispose()
    for(let i=0;i<p.count;i++)p.setZ(i,.26*sin(p.getX(i)*.8+p.getY(i)*.35)+.16*sin(p.getY(i)*1.3-p.getX(i)*.5))
    ring.computeVertexNormals()
    add(ring,0,2.9,0,0xf0dcb4,0).rotation.x=-PI/2
    for(let i=0;i<60;i++){const a=rand()*6.28,t=rand()**.5*10;ball(.1+rand()*.09,t*cos(a),3.05,t*sin(a),i%3?0xfff3d6:0xcfae7c)}
  },
}
export const isCraft=id=>Object.hasOwn(builders,id)
export function makeCraft(T,style){
  const tools=kit(T,[...style.id].reduce((s,c)=>s*31+c.charCodeAt(0)|0,7)),{unit}=tools
  builders[style.id](tools)
  const mesh=bake(T,unit,{roughness:style.type==='foodBowl'||style.type==='sandBath'?.62:.86})
  mesh.geometry.computeBoundingBox()
  const b=mesh.geometry.boundingBox,size=b.getSize(new T.Vector3()),mid=b.getCenter(new T.Vector3())
  const s=new T.Vector3(style.wCm/size.x,style.hCm/size.y,style.dCm/size.z)
  unit.scale.copy(s);unit.position.set(-mid.x*s.x,-b.min.y*s.y,-mid.z*s.z)
  const root=new T.Group()
  root.add(unit);root.name=style.id
  root.userData.span={w:style.wCm,d:style.dCm,h:style.hCm}
  return root
}
