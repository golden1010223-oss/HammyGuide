// A short plush coat drawn as stacked shells in one instanced call. Each shell is
// the skin pushed outwards; a strand pattern fixed to the rest pose is cut from it,
// so the hair bends with the skeleton and never swims over the body.
const smooth=(a,b,v)=>{const u=Math.min(1,Math.max(0,(v-a)/(b-a)));return u*u*(3-2*u)}

// Hair length in cm at a rest position in cm. Short on the face, clear of the eyes.
export function furLength({x,y,z},fluffy=1){
  const side=Math.abs(x)
  const eye=Math.hypot(side-1.63,y-4.85,z-5.25)
  const face=smooth(3.3,6.2,z)
  const ruff=Math.exp(-((z-2.9)**2)/2.2)*smooth(1.4,2.8,side)*.20
  const rump=(1-smooth(-5.6,-2.4,z))*.07
  const low=1-smooth(.5,2.4,y)
  const body=(.37+ruff+rump-.11*low)*fluffy
  const length=body+(.10-body)*face
  // The mouth is a separate piece with its own hair; stay low underneath it.
  const lips=smooth(.62,1,Math.hypot(side/1.3,(y-2.8)/1.15))+(1-smooth(5.6,6.1,z))
  return Math.max(.012,Math.min(1,lips)*length*(.16+.84*smooth(.52,1.25,eye))*(1-.72*smooth(6.7,7.15,z)))
}

export function furCoat(T,skin,{ids,roots,lengths,shells=20,density=14}){
  const source=skin.geometry,index=source.index.array,keep=new Uint8Array(source.attributes.position.count)
  for(const i of ids)keep[i]=1
  const faces=[]
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    if(keep[a]&&keep[b]&&keep[c]&&lengths[a]+lengths[b]+lengths[c]>.045)faces.push(a,b,c)
  }
  const geo=new T.InstancedBufferGeometry()
  for(const key in source.attributes)geo.setAttribute(key,source.attributes[key])
  geo.morphAttributes=source.morphAttributes;geo.morphTargetsRelative=source.morphTargetsRelative
  geo.setAttribute('furRoot',new T.Float32BufferAttribute(roots,3))
  geo.setAttribute('furLength',new T.Float32BufferAttribute(lengths,1))
  geo.setAttribute('furLayer',new T.InstancedBufferAttribute(Float32Array.from({length:shells},(_,i)=>i+1),1))
  geo.setIndex(faces)
  geo.instanceCount=shells
  const layers={value:shells}
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,alphaToCoverage:true,
    // Coverage needs a fractional alpha, but the canvas itself must stay opaque.
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
  material.onBeforeCompile=shader=>{
    shader.uniforms.furLayers=layers
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec3 furRoot;
attribute float furLength;
attribute float furLayer;
uniform float furLayers;
varying vec3 vFurRoot;
varying float vFurHeight;`).replace('#include <begin_vertex>',`#include <begin_vertex>
// Turned off-axis so the cells never line up with the body.
vFurRoot=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*furRoot*${density.toFixed(1)};
vFurHeight=furLayer/furLayers;
{
  // Lie back along the body and sag a little, more so toward the tip.
  vec3 sweep=vec3(0.,-.32,-1.);
  sweep-=normal*dot(sweep,normal);
  float h=vFurHeight;
  transformed+=(normal*(h-.24*h*h)+sweep*.62*h*h)*furLength*.01;
}`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vFurRoot;
varying float vFurHeight;
vec3 furHash(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx);
}`).replace('#include <color_fragment>',`#include <color_fragment>
{
  vec3 cell=floor(vFurRoot);
  vec3 rnd=furHash(cell);
  float reach=.62+.38*rnd.z;
  float body=1.-pow(vFurHeight/reach,1.35);
  float radius=.60*sqrt(max(body,0.));
  float d=length(fract(vFurRoot)-(.28+.44*rnd));
  float width=max(length(fwidth(vFurRoot)),.0001);
  // Strands finer than a pixel fade into an even, soft cover.
  float strand=clamp((radius-d)/width+.5,0.,1.);
  float cover=mix(strand,clamp(radius*1.35,0.,1.),smoothstep(.55,1.5,width));
  if(body<=0.||cover<.06)discard;
  diffuseColor.a=cover;
  diffuseColor.rgb*=mix(.72,1.07,smoothstep(0.,.8,vFurHeight))*(.94+.12*rnd.x);
}`)
  }
  const coat=skin.isSkinnedMesh?new T.SkinnedMesh(geo,material):new T.Mesh(geo,material)
  coat.name='FurCoat'
  if(skin.isSkinnedMesh)coat.bind(skin.skeleton,skin.bindMatrix)
  else coat.morphTargetInfluences=skin.morphTargetInfluences
  coat.frustumCulled=false
  coat.receiveShadow=true
  // Hair cannot be picked; the skin underneath answers taps.
  coat.raycast=()=>{}
  // Far away fewer shells give the same silhouette.
  coat.detail=n=>{
    const count=Math.max(4,Math.min(shells,Math.round(n)))
    if(geo.instanceCount===count)return
    geo.instanceCount=count;layers.value=count
  }
  return coat
}
