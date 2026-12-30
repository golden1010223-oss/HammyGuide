import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeMalt} from '../client/src/features/habitat/malt.js'
import {measureTrack,runningPose,prepareWheel} from '../client/src/features/habitat/wheel.js'
import {initGallery,lookFor,plushLook,cloneModel,groundModel} from '../client/src/features/habitat/assets.js'
import {captureRig,poseHamster,stepLength} from '../client/src/features/habitat/rig.js'
import {surfacePose} from '../client/src/features/habitat/movement.js'
import {renderThumb} from '../client/src/features/habitat/thumbs.js'
import {buildProp,disposeObject} from '../client/src/features/habitat/models.js'
import {speciesChoices} from '../client/src/data/speciesGuide.js'
import {SUPPLY_STYLES} from '@shared/habitat/supplies.js'

const $=s=>document.querySelector(s)
const stage=$('#stage'),play=$('#play'),select=$('#type'),slider=$('input')
const scene=new T.Scene(), camera=new T.PerspectiveCamera(29,1,.1,260)
const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true,alpha:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const control=new OrbitControls(camera,renderer.domElement)
control.enablePan=false
control.minDistance=10
control.maxDistance=165
control.maxPolarAngle=Math.PI*.497
scene.add(new T.HemisphereLight(0xfffbf3,0xffdecb,1.85))
for(const [x,y,z,i] of [[6,10,7,1.72],[-5,7,-8,1.8]]){
  const lamp=new T.DirectionalLight(0xfff6e6,i)
  lamp.position.set(x,y,z)
  scene.add(lamp)
}
const floor=new T.Mesh(new T.PlaneGeometry(250,250),new T.MeshBasicMaterial({color:0xf1e1ce}))
floor.rotation.x=-Math.PI/2
floor.position.y=-.03
scene.add(floor)
const rim=new T.Group()
for(let j=0;j<120;j++){
  const a=j*2.4,r=3.7+.75*Math.sin(7*j)
  const flake=new T.Mesh(new T.BoxGeometry(.8,.42,.51),new T.MeshStandardMaterial({color:[0xe0bc91,0xb89369,0xf2d3aa][j%3]}))
  flake.rotation.set(j*7,a,j*17)
  flake.position.set(Math.cos(a)*r,.18,Math.sin(a)*r-1.7)
  rim.add(flake)
}
scene.add(rim)
const actions=['scratch','groom','peek','eat','sniff','idle','wheel','walk']
let drum,pivot,belt,house,home
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches, frame=0, model,rig,action=0, viewIndex=1
const views=[[0,.14,1],[.88,.23,1],[1,.08,0],[.1,1,.16]]
let dirty=true
control.addEventListener('change',()=>{dirty=true})
function view(index){
  dirty=true
  viewIndex=index
  const running=actions[action]==='wheel'
  const compare=house&&!running
  control.target.set(0,running?belt.base+belt.radius:3.55,running?belt.offset:0)
  if(compare)control.target.set(0,home.hCm*.4,-home.dCm*.36)
  const dist=Math.max(compare?Math.max(home.hCm*3,(home.wCm+12)*2.25/camera.aspect):0,index===3?35:27.5,34/camera.aspect,running?(belt.radius+3.8)*1.15/(Math.tan(camera.fov*Math.PI/360)*Math.min(1,camera.aspect)):0)
  const dirs=running?[[1,.3,.5],[.57,.32,1],[0,.19,1],[0,1,.72]]:views
  camera.position.set(...dirs[index]).normalize().multiplyScalar(dist).add(control.target)
  control.update()
}
new ResizeObserver(()=>{
  const w=stage.clientWidth,h=stage.clientHeight
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  view(viewIndex)
}).observe(stage)
for(const [i,btn] of [...$('#views').children].entries())btn.onclick=()=>view(i)
for(const entry of speciesChoices){
  const group=speciesChoices.find(g=>g.id===entry.groupId)
  select.add(new Option((entry.primary?'':group.label+' · ')+entry.label,entry.id))
}
function pose(){
  const state=actions[action]
  const exiting=state==='peek', t=frame/60
  rim.visible=exiting && t<2.42
  model.position.set(0,0,0)
  model.rotation.x=0
  model.rotation.y=0
  if(house)house.visible=state!=='wheel'
  if(drum)drum.visible=state==='wheel'
  // Camera follows a forward stride. Feed the same displacement as the habitat.
  if(state==='walk')rig.z=-stepLength(rig)*2/60
  if(state==='wheel'){
    rig.track=runningPose({xCm:0,yCm:0},belt,model.scale.x)
    rig.track.rate=4
    model.position.set(0,rig.track.height,rig.track.z)
    model.rotation.y=rig.track.yaw
    pivot.rotation.z=-t*rig.track.rate*stepLength(rig)/rig.track.radius
  }
  if(exiting){
    const p=surfacePose(Math.min(1,t/2.45),7.6*model.scale.x,model.scale.x)
    rig.exitPose=p
    model.position.set(0,p.y,p.forward-2.6*model.scale.x)
    model.rotation.x=p.pitch
    rim.scale.setScalar(p.rim*model.scale.x)
  }
  poseHamster(rig,state!=='wheel' && state!=='walk' && t>2.94?'idle':state,1/60,t*1000,false)
}
function reset(to=0){
  dirty=true
  rig=captureRig(model)
  frame=0
  pose()
  while(frame<to){frame++;pose()}
}
function change(){
  if(model){scene.remove(model);disposeObject(model)}
  const id=select.value
  $('#coat').textContent=select.selectedOptions[0].textContent+' · '+$('#age').selectedOptions[0].textContent
  model=makeMalt(T,id,$('#age').value,lookFor(id),plushLook(id)).group

  scene.add(model)
  reset(frame)
}
select.onchange=change
$('#age').onchange=change
change()
function toggle(next){paused=next;play.textContent=paused?'播放':'暫停'}
play.onclick=()=>toggle(!paused)
toggle(paused)
let queued=0
slider.oninput=()=>{
  toggle(true)
  cancelAnimationFrame(queued)
  queued=requestAnimationFrame(()=>{
    const to=Number(slider.value)
    if(to<frame)reset(to)
    else while(frame<to){frame++;pose()}
    dirty=true
  })
}
const buttons=[...$('#actions').children]
function choose(i){
  const reframe=actions[action]==='wheel'||actions[i]==='wheel'
  action=i
  $('#wheelChoice').hidden=actions[i]!=='wheel'
  if(reframe)view(actions[action]==='wheel'?2:1)
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  reset(paused?62:0)
}
buttons.forEach((b,i)=>b.onclick=()=>choose(i))
choose(1)
let speed=1
$('#slow').onclick=()=>{
  speed=speed===1?.25:1
  $('#slow').setAttribute('aria-pressed',String(speed<1))
  toggle(false)
}
let last=performance.now(),acc=0
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.1,(now-last)/1000)
  last=now
  if(paused && !dirty)return
  dirty=false
  if(!paused){
    acc+=dt*60*speed
    while(acc>=1){acc--;frame=(frame+1)%(action>=6?240:241);pose()}
  }
  slider.value=frame
  $('output').textContent=(frame/60).toFixed(2)+' 秒'
  renderer.render(scene,camera)
})
async function gallery(){
  const loader=new GLTFLoader()
  const glbs=GALLERY_JSON
  await initGallery(T,id=>loader.parseAsync(Uint8Array.from(atob(glbs[id]),x=>x.charCodeAt(0)).buffer,''))
  function mountDrum(){
    if(drum){scene.remove(drum);disposeObject(drum)}
    drum=groundModel(cloneModel('wheel-pastel-mint'))
    prepareWheel(T,drum,Number($('#diameter').value))
    belt=measureTrack(T,drum)
    pivot=drum.getObjectByName('wheelPivot')
    drum.visible=actions[action]==='wheel'
    scene.add(drum)
  }
  mountDrum()
  $('#diameter').onchange=()=>{mountDrum();choose(6)}
  buttons[6].disabled=false
  const picker=$('#house')
  for(const s of SUPPLY_STYLES.filter(s=>s.category==='hideouts'))picker.add(new Option(s.label,s.id))
  picker.disabled=false
  picker.onchange=()=>{
    if(house){scene.remove(house);disposeObject(house);house=null}
    home=SUPPLY_STYLES.find(s=>s.id===picker.value)
    if(home){
      house=buildProp(T,home)
      house.position.set(0,0,-home.dCm*.5-8)
      scene.add(house)
    }
    choose(5)
    view(0)
  }
  if(location.hash==='#growth'){
    $('#age').value='baby'
    change()
    picker.value='birch-sleepy'
    picker.onchange()
  }
  let total=0
  for(const style of SUPPLY_STYLES){
    const fig=document.createElement('figure'),img=new Image()
    img.alt=style.label
    img.src=await renderThumb(style.id)
    await img.decode()
    fig.append(img,style.label)
    $('#items').append(fig)
    $('#count').textContent=(++total)+' / '+SUPPLY_STYLES.length+' 件'
    await new Promise(requestAnimationFrame)
  }
}
gallery().catch(()=>$('#count').textContent='請確認瀏覽器已開啟 WebGL')
