import {clearance} from './approach.js'
import {bedDepth,pressing} from './terrain.js'

// A burrow along the front glass: a sloping run that ends in a larder and nest.
const POINTS=12
export const CLING=.86 // Feet stand this fraction of the radius below the centre line.
const mix=(a,b,t)=>a+(b-a)*t

// Depends on the adult size, so the same burrow fits while the animal grows.
export function planBurrow(cage,items,scale,keep=null){
  const bed=bedDepth(cage),L=cage.lengthCm,W=cage.widthCm
  const r=5.5*scale+.5,R=r*1.3
  if(bed<2*r+4.4||L<r*9||W<r*4)return null
  const z=W-.4-.72*r,deep=Math.max(R+.8,Math.min(bed*.42,bed-R-3))
  const solid=items.filter(pressing),reach=6.9*r+R
  const fits=(x,dir)=>{
    const end=x+dir*reach,spot={x:x-dir*2.5*r,z:W-8.2*scale-1}
    return Math.min(end,spot.x-8*scale)>1&&Math.max(end,spot.x+8*scale)<L-1&&
      solid.every(i=>clearance(x,z,i)>r+1.4&&clearance(spot.x,spot.z,i)>4.6*scale)
  }
  let best=null
  if(keep&&fits(keep.x,keep.dir))best=keep
  else for(let x=10;x<=L-10;x+=2)for(const dir of [1,-1]){
    if(!fits(x,dir))continue
    const score=Math.abs(x+dir*reach*.6-L/2)
    if(!best||score<best.score)best={x,dir,score}
  }
  if(!best)return null
  const {x,dir}=best
  const line=[[-.95,bed+CLING*r,r],[.35,bed-.45*r,r],[1.5,mix(bed-r,deep,.62),r],[2.7,deep+.25,r*.97],[4,deep,r],[5,deep,R*.97],[6.2,deep,R],[6.9,deep,R*.9]]
  const path=Array.from({length:POINTS},(_,i)=>{
    const u=i/(POINTS-1)*(line.length-1),k=Math.min(line.length-2,Math.floor(u)),t=u-k
    const p=n=>line[Math.min(line.length-1,Math.max(0,n))]
    const cubic=j=>{
      const [a,b,c,d]=[p(k-1)[j],p(k)[j],p(k+1)[j],p(k+2)[j]]
      return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
    }
    return {x:x+dir*r*cubic(0),y:cubic(1),z,r:cubic(2)}
  })
  // Foot positions from the surface into the chamber.
  const feet=[{x:x-dir*2.5*r,y:bed,z:W-8.2*scale-1},...path.slice(0,-2).map(p=>({x:p.x,y:p.y-CLING*p.r,z:p.z}))]
  const far=[0]
  for(let i=1;i<feet.length;i++)far.push(far[i-1]+Math.hypot(feet[i].x-feet[i-1].x,feet[i].y-feet[i-1].y,feet[i].z-feet[i-1].z))
  return {x,dir,z,r,R,bed,deep,path,feet,far,length:far.at(-1),
    press:{type:'burrow',xCm:x,yCm:z,wCm:r*2.4,dCm:r*1.6,rotationDeg:0}}
}
export function footing(plan,s){
  const {feet,far}=plan
  let i=1
  while(i<far.length-1&&far[i]<s)i++
  const a=feet[i-1],b=feet[i],t=Math.min(1,Math.max(0,(s-far[i-1])/(far[i]-far[i-1]||1)))
  return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),
    yaw:Math.atan2(b.x-a.x,b.z-a.z),pitch:-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),
    node:i-1+t} // 0 is the approach spot, 1 is the first path point.
}

const field=`
varying vec3 vSoil;
uniform vec4 burrowPath[${POINTS}];
uniform float burrowReach;
float burrowGap(vec3 p){
  float best=1000.;
  for(int i=0;i<${POINTS-1};i++){
    float open=min(1.,burrowReach-float(i));
    if(open<=0.)break;
    vec3 a=burrowPath[i].xyz,e=burrowPath[i+1].xyz-a;
    float h=clamp(dot(p-a,e)/dot(e,e),0.,open);
    best=min(best,length(p-a-e*h)-mix(burrowPath[i].w,burrowPath[i+1].w,h));
  }
  return best;
}`
export function createBurrow(T,texture){
  const uniforms={burrowPath:{value:Array.from({length:POINTS},()=>new T.Vector4(0,-999,0,1))},burrowReach:{value:0}}
  const patch=(material,test)=>{
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSoil;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvSoil=position;')
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>'+field)
        .replace('#include <color_fragment>','#include <color_fragment>\n'+test)
    }
    material.customProgramCacheKey=()=>test
    return material
  }
  const group=new T.Group()
  group.name='burrow'
  let plan=null,lining=null,larder=null
  return {
    group,
    get plan(){return plan},
    get reach(){return uniforms.burrowReach.value},
    set reach(v){uniforms.burrowReach.value=Math.min(POINTS-1,Math.max(0,v))},
    full:POINTS-1,
    // Cut the run out of a bedding material. The edge is left slightly ragged.
    cut:material=>patch(material,`if(burrowReach>0.&&burrowGap(vSoil)<.16*sin(vSoil.x*3.1+vSoil.y*2.3)+.1*sin(vSoil.y*7.+vSoil.z*5.))discard;`),
    set(next){
      plan=next
      for(const n of [...group.children]){n.removeFromParent();n.geometry.dispose();n.material.dispose()}
      lining=larder=null
      if(!plan){uniforms.burrowReach.value=0;return}
      plan.path.forEach((p,i)=>uniforms.burrowPath.value[i].set(p.x,p.y,p.z,p.r))
      const pos=[],uv=[],rgb=[],ix=[],n=36,rings=[]
      for(let i=0;i<=44;i++){
        const u=i/44*(POINTS-1),k=Math.min(POINTS-2,Math.floor(u)),t=u-k,a=plan.path[k],b=plan.path[k+1]
        rings.push([mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.r,b.r,t),b.x-a.x,b.y-a.y])
      }
      const last=rings.at(-1)
      for(let j=1;j<=8;j++){const q=j/8*Math.PI/2;rings.push([last[0]+plan.dir*last[2]*Math.sin(q),last[1],last[2]*Math.cos(q)+.001,last[3],0])}
      rings.forEach(([x,y,r,dx,dy],i)=>{
        const len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len,up=plan.dir
        for(let j=0;j<=n;j++){
          const q=j/n*2*Math.PI,lump=1+.022*Math.sin(5*q+i*1.3)+.018*Math.sin(9*q-i*.9)
          const c=Math.cos(q)*(r+.2)*lump,d=Math.sin(q)*(r+.2)*lump
          pos.push(x+nx*c*up,y+ny*c*up,plan.z+d)
          uv.push(i*.11,j/n*2)
          // Warmer and darker toward the back of the tunnel.
          const shade=.6+.34*Math.max(0,Math.sin(q))+.1*Math.cos(q)*-1
          rgb.push(shade,shade*.95,shade*.88)
          if(i&&j){const a=i*(n+1)+j;ix.push(a-n-2,a-1,a-n-1,a-n-1,a-1,a)}
        }
      })
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(ix);geo.computeVertexNormals()
      const edge=(plan.z+.72*plan.r).toFixed(2),top=(plan.bed+.1).toFixed(2)
      lining=new T.Mesh(geo,patch(new T.MeshStandardMaterial({map:texture(),vertexColors:true,roughness:1,side:T.DoubleSide}),
        `if(vSoil.z>${edge}||vSoil.y>${top}||burrowGap(vSoil)>.9)discard;`))
      lining.receiveShadow=true;group.add(lining)
      const seed=new T.SphereGeometry(1,10,8);seed.scale(.36,.24,.62)
      larder=new T.InstancedMesh(seed,new T.MeshStandardMaterial({color:0xffffff,roughness:.7}),18)
      const m=new T.Matrix4(),q=new T.Quaternion(),tone=new T.Color()
      for(let i=0;i<18;i++){
        const layer=i<9?0:i<15?1:2,a=i*2.4,wide=(1.9-.55*layer)*Math.sqrt((i%7+1)/7)
        q.setFromEuler(new T.Euler(.3*Math.sin(i),a,.3*Math.cos(i*2)))
        m.compose(new T.Vector3(last[0]+plan.dir*(plan.R*.34)+wide*Math.cos(a),plan.deep-plan.R*.78+.42*layer,plan.z+plan.r*.18+wide*.8*Math.sin(a)),q,new T.Vector3(1,1,1))
        larder.setMatrixAt(i,m);larder.setColorAt(i,tone.set([0x6b4a33,0xe0b56a,0x8a5634,0xd9c08c][i%4]))
      }
      larder.count=0;larder.castShadow=true;group.add(larder)
    },
    set stash(n){if(larder)larder.count=Math.min(18,n)},
  }
}
