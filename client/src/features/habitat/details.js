// Small-scale anatomy. Units are centimetres in each part's local frame.
export function makeDetails(T,palette,rand){
  const light=new T.Color(palette.belly), fur=new T.Color(palette.fur)
  const ivory=new T.Color(0xffecdb), rose=new T.Color(0xe9ad99)
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89})
  const {sin,cos,PI}=Math
  function mesh(sample,hairs=0){
    const pos=[],rgb=[],ix=[]
    const push=(p,c)=>{
      pos.push(...p.map(x=>x*.01))
      rgb.push(c.r,c.g,c.b)
    }
    const n=20, rings=18
    for(let i=0;i<=rings;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n
      const [p,c]=sample(i/rings,j*2*PI/n)
      push(p,c.multiplyScalar(.93+.11*rand()))
      if(i<rings)ix.push(a,b,a+n,b,b+n,a+n)
    }
    for(let k=0;k<hairs;k++){
      const u=.08+.78*rand(), v=2*PI*rand()
      const [p,c]=sample(u,v)
      const [q]=sample(u,v+.074)
      const [r]=sample(u+.045+.036*rand(),v+.04)
      const i=pos.length/3
      const m=.88+.28*rand()
      push(p,c.multiplyScalar(m));push(q,c)
      push(r.map((x,j)=>x+(p[j]-sample(u,v+PI)[0][j])*.046),c.multiplyScalar(1.06))
      ix.push(i,i+1,i+2)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(ix)
    g.computeVertexNormals()
    return g
  }
  const coat=u=>light.clone().lerp(fur,.22*(1-u))
  const paw=mesh((u,v)=>{
    const r=Math.pow(sin(PI*u),.56)*(1.14-.29*u)
    return [[cos(v)*r,sin(v)*r*(sin(v)<0?.83:1)-.11*u,-cos(PI*u)],coat(u).lerp(rose,.5*Math.max(0,u-.58)+.77*Math.max(0,-sin(v))**3*Math.sin(PI*u)**2)]
  },240)
  // One gently arcing digit blends into a narrow translucent-looking nail.
  const nail=mesh((u,v)=>{
    const r=u<.53?.094-.041*u:.071*Math.pow((1-u)/.47,.72)
    const tip=Math.max(0,(u-.52)/.48)
    return [[cos(v)*r,sin(v)*r-.048*u-.079*tip*tip,.43*u],rose.clone().lerp(ivory,Math.min(1,tip*2.7))]
  })
  const tail=mesh((u,v)=>{
    const r=.24*(1-.92*u**1.6)
    return [[.18*u*u+r*cos(v),r*sin(v)-.38*u*u,-1.04*u],coat(u).lerp(rose,.58*u)]
  },110)
  function part(parent,shape,name,x,y,z,w=1,h=1,d=1){
    const node=new T.Mesh(shape,material)
    node.name=name
    node.position.set(x*.01,y*.01,z*.01)
    node.scale.set(w,h,d)
    node.castShadow=true
    parent.add(node)
    return node
  }
  return {
    tail(body){part(body,tail,'Tail',0,-1.18,-4.45)},
    foot(root,joint,hind,side){
      part(joint,paw,'Pad',0,0,.19,hind?.39:.34,hind?.275:.242,hind?.69:.62)
      const count=hind?5:4
      for(let j=0;j<count;j++){
        const off=j-(count-1)/2
        const digit=part(joint,nail,'Claw',.156*off,-.11,(hind?.79:.72)-.058*off*off)
        digit.rotation.y=off*.115
      }
    }
  }
}
