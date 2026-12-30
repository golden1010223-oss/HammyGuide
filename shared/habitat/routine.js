import {core} from './core.js'
export const cleanName=s=>String(s??'').replace(/[\u200b-\u200f\u2060\ufeff]/g,'').trim()
export const hasStaple=foods=>Array.isArray(foods)&&foods.includes('pellets')
export const recentTask=(now,when)=>Number.isFinite(when)&&when>0&&when<=now&&!core.overdue(now,when,86400000)
export function routine(life,now,scene){
  const list=[
    ['water','換清水','洗淨容器，再換新水。'],
    ['meal','補充主食','選「顆粒飼料」，再按「放入食盆」。'],
    ['sand','清理浴砂','點按或滑動，鏟完所有髒砂。'],
    ['event','觀察鼠寶',scene?.title||'等待下一個觀察事件。']
  ]
  return list.map(([id,title,tip])=>{
    const done=recentTask(now,life[id])
    const extra=id==='event'?!!scene:id==='sand'?!!life.clumps.length:false
    const active=extra||(!done&&id!=='sand'&&id!=='event')
    const time=done?new Date(life[id]).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false}):''
    const minutes=done?Math.max(1,Math.ceil((life[id]+86400000-now)/60000)):0
    const remaining=minutes>=60?Math.floor(minutes/60)+' 小時'+(minutes%60?' '+minutes%60+' 分':''):minutes+' 分'
    return {id,title,tip,time,active,done,remaining}
  })
}
