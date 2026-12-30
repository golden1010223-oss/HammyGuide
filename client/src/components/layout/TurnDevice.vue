<script setup>
import {ref,onMounted,onUnmounted,watch} from 'vue'
import {useRoute} from 'vue-router'
const route=useRoute()
const portraitPlay=ref(false)
watch(()=>route.path,()=>{if(popup.value)sync()},{flush:'post'})
const popup=ref()
const query=matchMedia('(orientation: portrait) and (any-pointer: coarse), (orientation: portrait) and (max-width: 1024px)')
function sync(){
  if(!query.matches)portraitPlay.value=false
  const needsTurn=query.matches&&!portraitPlay.value&&(route.path==='/'||route.path.startsWith('/habitat'))
  if(needsTurn && !popup.value.open)popup.value.showModal()
  if(!needsTurn && popup.value.open)popup.value.close()
  document.documentElement.classList.toggle('turn-device',needsTurn)
}
onMounted(()=>{sync();query.addEventListener('change',sync)})
onUnmounted(()=>{query.removeEventListener('change',sync);document.documentElement.classList.remove('turn-device')})
</script>
<template>
<dialog ref="popup" class="turn-notice" @cancel.prevent aria-labelledby="turn-title" @keydown.stop>
  <div class="turn-art"><svg viewBox="0 0 104 104" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round">
    <path d="M72 14q17 6 20 23l-10-6m10 6 4-11" stroke="#bc7843"/>
    <g><rect x="31" y="15" width="42" height="76" rx="9" fill="#fff9ef"/><path d="M47 83h10"/>
      <circle cx="42" cy="42" r="5" fill="#efaf88"/><circle cx="62" cy="42" r="5" fill="#efaf88"/>
      <ellipse cx="52" cy="54" rx="15" ry="13" fill="#f9cb91" stroke-width="2"/>
      <path d="M45 51v1m14-1v1m-8 5h2"/></g>
  </svg></div>
  <h2 id="turn-title">請將裝置轉成橫向</h2>
  <p>橫放看得更清楚，也可以直向操作。</p><small>畫面沒轉動？請先解除螢幕旋轉鎖定。</small>
  <button class="btn btn-primary" style="margin:16px auto 0" @click="portraitPlay=true;sync()">繼續直向操作</button>
</dialog>
</template>
<style>
html.turn-device{overflow:hidden}
dialog.turn-notice{position:fixed;inset:0;margin:auto;border:0;border-radius:28px;padding:32px 20px;width:min(360px,88vw);background:#fff9f1;color:#543829;text-align:center;box-shadow:0 18px 70px #29120245}
.turn-notice::backdrop{background:#2f211bc9;backdrop-filter:blur(8px)}
.turn-notice h2{font-size:22px;margin:18px 0 6px}.turn-notice p{font-size:16px;margin:0 0 10px}.turn-notice small{color:#805844}
.turn-art{margin:auto;width:116px;padding:5px;border-radius:50%;background:#ffebcf}
.turn-art g{transform-origin:52px 53px;animation:rotateDevice 2.7s cubic-bezier(.35,0,.2,1) infinite}
@keyframes rotateDevice{0%,16%{transform:rotate(0)}60%,92%{transform:rotate(90deg)}100%{transform:rotate(90deg);opacity:0}}
@media(prefers-reduced-motion:reduce){.turn-art g{animation:none;transform:rotate(90deg)}}
</style>
