import {createTerrain,seam} from './terrain.js'
// Keep the shared surface height unchanged while switching materials.
export function bedLayers(cage){
  const height=Math.max(0,Math.min(Number(cage.beddingDepthCm)||0,(Number(cage.heightCm)||0)-.5))
  const ratio=Math.max(20,Math.min(75,Number(cage.woodPercent)||55))/100
  const wood=Math.max(0,Math.min(height,cage.woodDepthCm??height*ratio)),paper=height-wood
  const pellets=cage.paperPellets?paper*.42:0
  return [['wood',wood],['pellet',pellets],['fluff',paper-pellets]].filter(([,h])=>h>0)
}
const tones={
  wood:['#ac7849','#cf9a5f','#dbb07b','#edc691','#c8905a'],
  pellet:['#c6aa95','#a5998a','#ebdbcc','#ccbdae','#dbd0be'],
  fluff:['#d9d3c9','#e4dfd8','#f5eee5','#fdfaf7','#fffdf7'],
  pastel:['#edc4ba','#efdfb0','#e3d5ec','#fff6ec','#c6ded4']
}
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function bedTexture(T,key){
  const rand=random(1424),colors=tones[key]
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const g=canvas.getContext('2d')
  g.fillStyle=colors[1];g.fillRect(0,0,512,512)
  for(let i=0;i<2950;i++){
    const x=rand()*512,y=rand()*512,a=(rand()-.5)*(key==='wood'?.92:6.28)
    const w=key==='wood'?12+rand()*40:key==='pellet'?13+rand()*5:11+rand()*22
    const h=key==='wood'?3+rand()*5:key==='pellet'?10:5+rand()*12
    const color=colors[Math.floor(rand()*colors.length)]
    for(const dx of [0,x<55?512:x>457?-512:0]){
      g.save();g.translate(x+dx,y);g.rotate(a)
      g.fillStyle='rgba(74,43,23,.16)'
      g.beginPath();g.roundRect(-w/2,1.5-h/2,w,h,key==='pellet'?6:1);g.fill()
      g.translate(0,-1.5);g.fillStyle=color;g.fill()
      g.fillStyle='rgba(255,255,255,.26)';g.fillRect(-w*.39,1-h*.5,w*.72,1.2)
      g.restore()
      if(x>=55&&x<=457)break
    }
  }
  const texture=new T.CanvasTexture(canvas)
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace
  return texture
}
// Each material is a loose, uneven drift. The layers share their wavy boundary,
// so the cut edge behind the glass never shows a ruler-straight line.
export function fillBedding(T,group,cage,L,W,items=[]){
  const rand=random(819),paper=cage.paperColor==='pastel'?'pastel':'fluff'
  const layers=bedLayers(cage)
  if(!layers.length)return
  let terrain=createTerrain(cage,items),total=layers.reduce((s,[,h])=>s+h,0),y=0
  const x0=Math.min(.4,L*.1),z0=Math.min(.4,W*.1),w=L-2*x0,d=W-2*z0
  const nx=Math.min(150,Math.max(8,Math.round(w/1.05))),nz=Math.min(90,Math.max(8,Math.round(d/1.05)))
  const px=i=>x0+w*i/nx,pz=j=>z0+d*j/nz
  const skirts=[]
  layers.forEach(([kind,h],index)=>{
    const top=index===layers.length-1,low=y
    const next=layers[index+1]?.[1]??0
    const join=Math.min(h,next),below=index?Math.min(h,layers[index-1][1]):0
    const roof=top?(x,z)=>total+terrain.surface(x,z):(x,z)=>low+h+seam(x,z,index,join)
    const base=index?(x,z)=>low+seam(x,z,index-1,below):()=>0
    y+=h
    // Around the perimeter: front, back, left and right cut faces.
    const pos=[],uv=[],ix=[],edges=[]
    const side=(n,at,flip)=>{
      const start=pos.length/3
      for(let i=0;i<=n;i++){
        const [x,z,u]=at(i)
        for(const up of [0,1]){edges.push([x,z,up]);pos.push(x,0,z);uv.push(u/18,0)}
        if(i){
          const a=start+2*i-2
          ix.push(...(flip?[a,a+1,a+2,a+2,a+1,a+3]:[a,a+2,a+1,a+1,a+2,a+3]))
        }
      }
    }
    side(nx*2,i=>[x0+w*i/(nx*2),z0+d,x0+w*i/(nx*2)])
    side(nx*2,i=>[x0+w*i/(nx*2),z0,x0+w*i/(nx*2)+7],true)
    side(nz*2,i=>[x0,z0+d*i/(nz*2),z0+d*i/(nz*2)])
    side(nz*2,i=>[x0+w,z0+d*i/(nz*2),z0+d*i/(nz*2)+5],true)
    const grid=pos.length/3
    if(top)for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      edges.push([px(i),pz(j),1]);pos.push(px(i),0,pz(j));uv.push(px(i)/18,pz(j)/18)
      if(i&&j){const a=grid+j*(nx+1)+i;ix.push(a-nx-2,a-1,a-nx-1,a-nx-1,a-1,a)}
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(ix)
    const shape=()=>{
      const p=geo.attributes.position,t=geo.attributes.uv
      edges.forEach(([x,z,up],i)=>{
        const at=Math.max(0,up?roof(x,z):base(x,z))
        p.setY(i,at)
        if(i<grid)t.setY(i,at/18)
      })
      p.needsUpdate=t.needsUpdate=true
      geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox()
    }
    shape()
    if(top)skirts.push(shape)
    const block=new T.Mesh(geo,new T.MeshStandardMaterial({color:kind==='fluff'?0xf3ebe0:0xffffff,map:bedTexture(T,kind==='fluff'?paper:kind),roughness:.98}))
    block.receiveShadow=true
    block.name=top?'beddingTop':'bedding-'+kind
    group.add(block)
    if(top)group.userData.beddingTop=block
  })
  if(W>=3&&L>=3)skirts.push(strewFlakes(T,group,L,W,total,()=>terrain,layers.at(-1)[0]==='wood'?'wood':paper,rand))
  group.userData.settle=list=>{
    terrain=createTerrain(cage,list)
    for(const shape of skirts)shape()
  }
}
// Low, folded torn strips and a few stray shavings, batched into one draw call.
function strewFlakes(T,group,L,W,y,ground,paper,rand){
  const positions=[],colors=[],indices=[],roots=[]
  for(let i=0;i<Math.min(3000,L*W*.42);i++){
    const x=1.25+rand()*(L-2.5),z=1.25+rand()*(W-2.5),a=rand()*6.283
    const chip=rand()<.07,curl=rand()<.3
    const c=Math.cos(a),s=Math.sin(a),r=(curl?.45:.22)+rand()*.6,w=.10+rand()*(curl?.26:.16)
    const tone=tones[chip?'wood':paper]
    const tint=new T.Color(tone[Math.floor(rand()*5)])
    const j=positions.length/3,lean=(rand()-.5)*(curl?.5:.12)
    for(const t of [-1,0,1]){
      const ridge=t===0?(curl?.2+.3*rand():.055+.108*rand()):.015+Math.max(0,t*lean)
      for(const k of [-1,1]){
        const u=t*r+(rand()-.5)*.11,v=k*w
        positions.push(x+c*u+s*v,0,z+s*u-c*v)
        roots.push(y+ridge+rand()*.026)
        colors.push(tint.r,tint.g,tint.b)
      }
    }
    for(const k of [j,j+2])indices.push(k,k+2,k+1,k+1,k+2,k+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices)
  const shape=()=>{
    const p=geo.attributes.position
    for(let i=0;i<roots.length;i++)p.setY(i,roots[i]+ground().surface(p.getX(i),p.getZ(i)))
    p.needsUpdate=true
    geo.computeVertexNormals();geo.computeBoundingSphere()
  }
  shape()
  const flakes=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}))
  flakes.name='PaperFlakes';flakes.receiveShadow=true;group.add(flakes)
  return shape
}
