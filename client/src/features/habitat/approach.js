// Capsule clearance in the horizontal plane. Distances are in centimetres.
export function clearance(x,z,item){
  const a=(item.rotationDeg||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
  const dx=x-item.xCm,dz=z-item.yCm
  const u=Math.abs(dx*c+dz*s)-item.wCm/2
  const v=Math.abs(dz*c-dx*s)-item.dCm/2
  return Math.hypot(Math.max(0,u),Math.max(0,v))+Math.min(0,Math.max(u,v))
}

// Find a reachable spot next to the requested prop. A short breadth-first
// flood is computed once per trip, then waypoints are joined by clear lines.
export function approach(start,goal,items,cage,scale,kind){
  const objects=items.filter(o=>!o.dying && o.layer!=='zone')
  const type=({food:'foodBowl',water:'waterBottle',wheel:'wheel',sand:'sandBath'})[kind]
  const requested=objects.find(o=>o.type===type && o.xCm===goal.x && o.yCm===goal.z)||objects.find(o=>o.type===type)
  const target=objects.find(o=>o.uid && o.uid===requested?.props?.supportId)||requested
  const margin=Math.max(6,7.5*scale),L=cage.lengthCm,W=cage.widthCm
  const radius=4.45*scale, reach=7.5*scale
  const solid=objects.filter(o=>o!==target || kind!=='sand')
  const free=p=>p.x>=margin && p.z>=margin && p.x<=L-margin && p.z<=W-margin &&
    solid.every(o=>clearance(p.x,p.z,o)>=(o===target && kind!=='wheel'?reach:radius))
  const line=(p,q)=>{
    const steps=Math.ceil(Math.hypot(p.x-q.x,p.z-q.z)/.8)
    for(let i=1;i<=steps;i++){
      if(!free({x:p.x+(q.x-p.x)*i/steps,z:p.z+(q.z-p.z)*i/steps}))return false
    }
    return true
  }
  const origin={x:start.x,z:start.z}
  const candidates=[]
  if(target && (kind==='food'||kind==='water')){
    const size=reach+.46
    const rot=(target.rotationDeg||0)*Math.PI/180
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a)
      // A diagonal approach follows the rounded offset of the corners.
      let lo=0,hi=size+Math.hypot(target.wCm,target.dCm)/2
      for(let n=0;n<12;n++){
        const mid=(lo+hi)/2
        const gap=Math.hypot(Math.max(0,mid*Math.abs(c)-target.wCm/2),Math.max(0,mid*Math.abs(s)-target.dCm/2))
        if(gap>size)hi=mid
        else lo=mid
      }
      const r=hi
      const x=target.xCm+r*Math.cos(a+rot),z=target.yCm+r*Math.sin(a+rot)
      if(free({x,z}))candidates.push({x,z})
    }
    const dist=p=>Math.hypot(p.x-origin.x,p.z-origin.z)
    candidates.sort((a,b)=>dist(a)-dist(b))
  }else if(free(goal)) candidates.push(goal)
  const direct=candidates.find(q=>line(origin,q))
  if(direct)return [direct]
  const queue=[origin],seen=new Set(),step=2
  let best=origin, score=Infinity
  for(let i=0;i<queue.length;i++){
    const p=queue[i], d=Math.hypot(p.x-goal.x,p.z-goal.z)
    if(d<score){score=d;best=p}
    const hit=candidates.find(q=>Math.hypot(p.x-q.x,p.z-q.z)<3 && line(p,q))
    if(hit){best={...hit,prev:p};break}
    for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const q={x:p.x+step*dx,z:p.z+step*dz,prev:p}
      const key=Math.round(q.x)*10000+Math.round(q.z)
      if(seen.has(key))continue
      seen.add(key)
      if(free(q)&&(p===origin||line(p,q)))queue.push(q)
    }
  }
  const path=[]
  while(best.prev){
    path.unshift({x:best.x,z:best.z})
    let parent=best.prev
    while(parent.prev&&line(parent.prev,best))parent=parent.prev
    best=parent
  }
  return path
}
