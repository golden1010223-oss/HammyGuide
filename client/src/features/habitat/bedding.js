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
export function fillBedding(T,group,cage,L,W){
  const rand=random(819),paper=cage.paperColor==='pastel'?'pastel':'fluff'
  let y=0
  for(const [kind,h] of bedLayers(cage)){
    const key=kind==='fluff'?paper:kind
    const tex=bedTexture(T,key)
    const make=(w,d)=>{
      const map=tex.clone()
      map.repeat.set(w/18,d/18)
      return new T.MeshStandardMaterial({map,roughness:.98})
    }
    const side=make(W,h),front=make(L,h),top=make(L,W)
    const block=new T.Mesh(new T.BoxGeometry(Math.max(1,L-.8),h,Math.max(1,W-.8)),[side,side,top,top,front,front])
    block.position.set(L/2,y+h/2,W/2)
    block.receiveShadow=true
    block.name='bedding-'+kind
    group.add(block)
    y+=h
    if(kind==='fluff'){
      block.name='beddingTop'
      group.userData.beddingTop=block
    }
  }
  if(y<=0 || W<3 || L<3)return
  // Low, folded torn strips on top, batched into one draw call.
  const positions=[],colors=[],indices=[]
  for(let i=0;i<Math.min(2100,L*W*.29);i++){
    const x=1.25+rand()*(L-2.5),z=1.25+rand()*(W-2.5),a=rand()*6.283
    const c=Math.cos(a),s=Math.sin(a),r=.22+rand()*.55,w=.10+rand()*.16
    const tint=new T.Color(tones[paper][Math.floor(rand()*5)])
    const j=positions.length/3
    for(const t of [-1,0,1]){
      const ridge=t===0?.055+.108*rand():.015
      for(const k of [-1,1]){
        const u=t*r+(rand()-.5)*.11,v=k*w
        positions.push(x+c*u+s*v,y+ridge+rand()*.026,z+s*u-c*v)
        colors.push(tint.r,tint.g,tint.b)
      }
    }
    for(const k of [j,j+2])indices.push(k,k+2,k+1,k+1,k+2,k+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals()
  const flakes=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}))
  flakes.name='PaperFlakes';flakes.receiveShadow=true;group.add(flakes)
}
