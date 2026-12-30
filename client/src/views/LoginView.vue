<script setup>
import { computed, nextTick, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAccount } from '@/stores/account'
import { useUi } from '@/stores/ui'
import AccountCenter from '@/components/account/AccountCenter.vue'
const account=useAccount(), ui=useUi(), router=useRouter()
const login=ref(false), name=ref(''), password=ref(''), show=ref(false)
const pending=ref(false), done=ref(false), error=ref(''), message=ref(''), invalid=ref('')
const temporary=import.meta.env.VITE_VISITOR_PREVIEW==='yes'
const idField=ref(), pwField=ref(), recoil=ref(0), welcome=ref(false)
const ready=computed(()=>name.value.trim().length>=2 && password.value.length>=(login.value?1:6))
const reduced=()=>document.documentElement.dataset.motion==='reduced'
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const send=ref(), tick=ref(), card=ref()
// Finish the current visual beat before replacing it. A background tab may
// suspend CSS animations, so navigation must not depend on animationend alone.
async function finishBeat(node, duration, hold=0) {
  await nextTick()
  if(!active || reduced())return
  const effects=node.value?.getAnimations?.().filter(a=>a.playState!=='finished')||[]
  if(effects.length){
    await Promise.race([Promise.allSettled(effects.map(a=>a.finished)),wait(duration+800)])
  }else if(!node.value?.getAnimations)await wait(duration)
  if(hold)await wait(hold)
}
const key=ui.loginOpen?'sheet':'page'
const label=computed(()=>login.value?'登入':'建立帳號')
let active=true
onUnmounted(()=>{active=false})
function clear(){error.value='';invalid.value='';message.value=''}
function toggle(){
  if(pending.value||done.value)return
  login.value=!login.value
  show.value=false
  password.value=''
  clear()
  idField.value?.focus()
}
function fail(which,text){
  recoil.value++
  invalid.value=which
  error.value=text
  if(which==='id') idField.value.focus()
  if(which==='pw') pwField.value.focus()
  if(which==='id'&&!reduced()) idField.value.animate?.(
    [0,-6,4,-2,0].map(px=>({translate:px+'px 0'})),{duration:325,easing:'ease-out'})
}
async function submit(){
  if(pending.value||done.value||temporary)return
  clear()
  if(name.value.trim().length<2)return fail('id','請輸入至少 2 個字元的帳號或 Email。')
  if(!password.value)return fail('pw','請輸入密碼。')
  if(!login.value&&password.value.length<6)return fail('pw','請使用至少 6 個字元的密碼。')
  const route=router.currentRoute.value
  const visible=()=>active && route===router.currentRoute.value && (key!=='sheet'||ui.loginOpen)
  pending.value=true
  message.value=login.value?'正在登入…':'正在建立帳號…'
  const folded=finishBeat(send,330,60)
  try{
    if(login.value)await account.login(name.value.trim(),password.value)
    else await account.register(name.value.trim(),password.value)
    await folded
    if(!visible())return
    done.value=true
    message.value=login.value?'歡迎回來！':'帳號已建立！'
    show.value=false
    await finishBeat(tick,320,190)
    if(!visible())return
    welcome.value=true
    await finishBeat(card,600)
    await wait(reduced()?600:680)
    if(!visible())return
    password.value=''
    ui.loginOpen=false
    await router.push('/')
  }catch(e){
    if(!visible())return
    message.value=''
    pending.value=false
    if(e.status===409)fail('id','這個帳號已有人使用。請換一個或直接登入。')
    else if(e.status===400)fail('pw',e.message)
    else if(e.status===401)fail('pw','帳號或密碼不正確，請重新確認。')
    else if(e.status===429)fail('','操作太頻繁，請稍後再試。')
    else fail('',login.value?'暫時無法連線，請稍後再試。':'還無法確認是否建立成功，請先試著登入。')
  }finally{pending.value=false}
}
</script>
<template>
  <component :is="ui.loginOpen?'div':'main'" :id="ui.loginOpen?undefined:'main'" class="login-page">
    <AccountCenter v-if="account.signedIn && !pending && !done" />
    <section v-else class="malt-card" :class="{compact:ui.loginOpen}">
      <aside><div class="malt-photo" role="img" aria-label="奶油色黃金鼠捧著一顆瓜子"></div>
        <div><strong>跟麥芽打聲招呼</strong><small>黃金鼠 · 奶油色</small></div>
      </aside>
      <div class="flip" :class="{welcome}">
      <form v-if="temporary">
        <h1>鼠窩體驗版</h1>
        <p>這個預覽只會在目前的瀏覽器儲存鼠寶。請到原站使用會員帳號。</p>
        <a class="btn btn-primary" href="/">進入鼠窩</a>
        <a class="btn btn-ghost" href="/motion.html">看登入動畫</a>
        <a class="btn btn-ghost" href="/actions.html">看 3D 動作</a>
      </form>
      <form v-else @submit.prevent="submit" novalidate :inert="welcome" :class="{ready,pending,done}">

        <div class="peek-slot" aria-hidden="true">
          <svg class="peek-malt" viewBox="0 0 94 72" :class="{peek:show,glee:done}" :style="{'--watch':Math.min(2,name.length*.38)-2+'px'}">
            <g stroke="#875130" stroke-width="2.2" stroke-linejoin="round">
              <g v-for="x in [21,73]" :key="x">
                <circle :cx="x" cy="21" r="12" fill="#cc844c"/><circle :cx="x" cy="21" r="7.2" fill="#ffb7a4" stroke="none"/>
              </g>
              <path d="M10 39C13 18 26 11 47 11S81 18 84 39Q95 61 72 66Q47 72 22 66Q-1 61 10 39" fill="#edb66e"/>
              <path d="M12 47Q19 38 32 43Q47 34 62 43Q75 38 82 47Q86 65 47 66Q8 65 12 47" fill="#fff4df" stroke="none"/>
              <path d="M40 49Q44 53 47 48Q50 53 54 49" stroke-linecap="round" fill="none"/>
              <path d="M43 43Q47 41 51 43Q47 50 43 43" fill="#cf8272" stroke="#cf8272"/>
              <g v-for="s in [-1,1]" :key="s" :transform="'translate('+(47+s*17)+' 36)'">
                <ellipse :cx="s*6" cy="9" rx="5" ry="2.9" fill="#f3a492" stroke="none"/>
                <g class="watch"><ellipse rx="4" ry="4.8" fill="#402923" stroke="none"/><circle cx="-1" cy="-1.6" r="1.4" stroke="none" fill="white"/></g>
                <g class="peek-paw" :class="{right:s===1}"><rect x="-9" y="-7" width="18" height="15" rx="7.5" fill="#fff0d9"/><path d="M-3 -6v4M2 -6v4" stroke-width="1.4" stroke-linecap="round"/></g>
              </g>
            </g>
          </svg>
        </div>
        <h1 :key="login">{{login?'回到你的鼠窩':'把你的鼠窩存起來'}}</h1>
        <p>{{login?'使用註冊時的帳號或 Email 登入。':'用帳號或 Email 註冊，免收驗證信。'}}</p>
        <div class="floating">
        <input :id="key+'-user'" name="username" ref="idField" v-model="name" @input="clear" required autocomplete="username" autocapitalize="none" maxlength="80" :readonly="pending" :aria-invalid="invalid==='id'" :aria-describedby="invalid==='id'?key+'-error':undefined" placeholder=" ">
          <label :for="key+'-user'">帳號或 Email</label>
        </div>
        <small v-if="invalid==='id'" class="problem" :id="key+'-error'" role="alert">{{error}}</small>
        <div class="pass floating">
          <input placeholder=" " :id="key+'-pw'" name="password" ref="pwField" v-model="password" @input="clear" required maxlength="80" :type="show?'text':'password'" :autocomplete="login?'current-password':'new-password'" :readonly="pending" :aria-invalid="invalid==='pw'" :aria-describedby="invalid==='pw'?key+'-error':(login?undefined:key+'-rules')">
          <label :for="key+'-pw'">密碼</label>
          <svg class="cord" :key="recoil" :class="{tug:invalid==='pw'}" viewBox="0 0 300 26" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 5 Q150 5 300 5" :style="{'--fill':login?(password?1:0):Math.min(1,password.length/6)}" pathLength="1"/>
          </svg>
          <button type="button" :disabled="pending" :aria-pressed="show" :aria-label="show?'隱藏密碼':'顯示密碼'" @click="show=!show">{{show?'隱藏':'顯示'}}</button>
        </div>
        <small v-if="!login&&invalid!=='pw'" :id="key+'-rules'">至少 6 個字元，避開常見密碼。</small>
        <small v-if="error&&invalid!=='id'" class="problem" :id="key+'-error'" role="alert">{{error}}</small>
        <button ref="send" type="submit" class="btn btn-primary send" :disabled="pending||done" :aria-label="message||label" :aria-busy="pending&&!done">
          <span class="send-label">{{label}}
            <svg viewBox="0 0 28 24" aria-hidden="true"><path d="M3 12h20m-7-7 7 7-7 7"/></svg>
          </span>
          <svg class="seal" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="16" pathLength="1"/>
            <path v-if="done" ref="tick" d="M11 20l6 6 12-13" pathLength="1"/>
          </svg>
        </button>
        <span role="status" class="sr-only">{{message}}</span>
        <button type="button" class="btn btn-ghost" :disabled="pending" @click="ui.loginOpen=false;router.push('/')">先試玩，之後再綁定</button>
        <button type="button" class="switch" :disabled="pending" @click="toggle">{{login?'還沒有帳號？註冊':'已經有帳號？登入'}}</button>
      </form>
      <div v-if="welcome" ref="card" class="greeting" role="status">
        <div class="badge" aria-hidden="true">
          <i v-for="n in 8" :key="n" :style="{'--i':n}"></i><div class="malt-photo"></div><span>✓</span></div>
        <h2>{{message}}</h2><p>{{login?'麥芽又見到你了。':'歡迎加入，快來看看鼠窩吧！'}}</p>
      </div>
      </div>
    </section>
  </component>
</template>
<style scoped>
.login-page{height:calc(100dvh - var(--header) - var(--bottom-bar-height,78px) - env(safe-area-inset-bottom));overflow:auto;display:grid;justify-items:center;align-items:safe center;padding:14px 12px 28px}
.malt-card{display:grid;grid-template-columns:1fr 1.1fr;width:min(920px,100%);background:var(--c-surface);color:var(--c-ink);border:1px solid var(--c-line);border-radius:26px;overflow:hidden;box-shadow:0 16px 44px #48241314}
aside{background:#f0ded3;color:#603923;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px}
.malt-photo{width:100%;aspect-ratio:1.38;background:url('../assets/malt.png') left bottom / 200% auto no-repeat;mask-image:linear-gradient(transparent,#000 6%,#000 95%,transparent)}
form{padding:clamp(24px,3vw,44px);display:grid;align-content:center;min-width:0}
h1{font-size:clamp(22px,3.1vw,29px);margin:0;line-height:1.3}
form p,small{font-size:14px;display:block;margin:5px 0;color:var(--c-muted)}
aside small{color:#714a37}
label{margin:12px 0 5px;font-weight:700}
input{font:inherit;height:48px;padding:8px 12px;width:100%;min-width:0;border:1px solid var(--c-line);border-radius:13px;background:var(--c-cream);color:var(--c-ink)}
input[aria-invalid=true]{border-color:var(--c-avoid)}
.pass{position:relative}.pass input{padding-right:70px}
form button{font:inherit;font-weight:700;cursor:pointer;min-height:44px}
.pass button,.switch{color:var(--c-ink);background:none;border:0;font-size:14px}
.pass button{position:absolute;right:4px;top:2px;width:60px}
.problem{color:var(--c-avoid);font-weight:700}
form .btn{width:100%;margin-top:10px;min-height:47px}
form button:disabled{opacity:.7;cursor:wait}
.sr-only{position:absolute;clip-path:inset(100%);width:1px;height:1px;overflow:hidden}
.compact{grid-template-columns:1fr}.compact aside{display:none}.compact form{padding:44px 22px 12px}
@media(max-width:780px){
.malt-card{width:min(100%,450px);grid-template-columns:1fr}
aside{flex-direction:row;justify-content:start;text-align:left;gap:10px;font-size:16px}
.malt-photo{width:min(39%,138px)}
form{padding:20px 20px 8px}
}
@media(max-height:650px){aside{display:none}.malt-card{width:min(450px,100%);grid-template-columns:1fr}form{padding:16px}.login-page{padding-top:5px}}

.flip{position:relative;min-width:0;perspective:950px}
.flip form,.greeting{backface-visibility:hidden}
h1{animation:arrive .34s ease-out}
@keyframes arrive{from{opacity:0;transform:translateY(5px)}}
label{transition:translate .2s,color .2s}
label:has(+ input:focus),label:has(+ .pass:focus-within){translate:0 -3px;color:var(--c-accent,var(--c-ink))}
.cord{position:absolute;bottom:-18px;left:12px;width:calc(100% - 24px);height:26px;fill:none;pointer-events:none;overflow:visible}
.cord path{stroke:#bd733f;stroke-width:3;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--fill));transition:stroke-dashoffset .24s ease,stroke .25s}
.ready .cord path{stroke:#528463}
.tug path{stroke:var(--c-avoid);stroke-dashoffset:0;animation:tension .55s ease-in-out}
@keyframes tension{28%{d:path('M0 5 Q150 30 300 5')}48%{d:path('M0 5 Q150 -12 300 5')}70%{d:path('M0 5 Q150 13 300 5')}86%{d:path('M0 5 Q150 1 300 5')}}
.login-page .malt-card form .send{height:48px;justify-self:center;position:relative;overflow:hidden;padding:0;border-radius:28px;transition:width .32s cubic-bezier(.6,0,.22,1),background .3s,box-shadow .3s}
.send svg{fill:none;stroke:currentColor;stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round}
.send-label{display:inline-flex;align-items:center;gap:9px;white-space:nowrap;transition:opacity .13s,transform .2s}
.send-label svg{width:23px;transition:transform .45s cubic-bezier(.22,1.7,.36,1)}
form:not(.ready) .send:hover .send-label svg{transform:translateX(-6px) rotate(-23deg)}
form:not(.ready) .send-label{transition:translate .47s cubic-bezier(.22,1.7,.36,1)}
@media(hover:hover){
  form:not(.ready) .send:hover .send-label{translate:-10px 0}
  form:not(.ready):has(input:not(:placeholder-shown)[name=username]) .send:hover .send-label{translate:-4px 0}
}
.ready .send-label svg{animation:hop .52s ease-out}
.ready .send{box-shadow:0 4px 14px #a7542836}
@keyframes hop{35%{transform:translateX(8px)}65%{transform:translateX(-3px)}}
.login-page .malt-card form.pending .send{width:48px;min-width:0;opacity:1;transition:background .2s;animation:foldSend .32s cubic-bezier(.6,0,.22,1) backwards}
@keyframes foldSend{from{width:100%}to{width:48px}}
.pending .send-label{opacity:0;transition:none;animation:foldLabel .15s ease-out both}
@keyframes foldLabel{from{opacity:1}to{opacity:0;transform:translateX(22px)}}
.seal{position:absolute;inset:5px;width:36px;margin:auto;opacity:0}
.pending .seal{opacity:1;animation:showSeal .32s ease both}
.seal circle{stroke-dasharray:.68 .32;transform-origin:center}
.pending .seal circle{animation:spin .76s linear infinite}
.login-page .malt-card form.done .send{background:#457a5b;border-color:transparent;color:white}
.done .seal circle{animation:none;stroke-dasharray:1;opacity:.35}
.seal path{animation:draw .32s ease-out both}
@keyframes showSeal{0%,42%{opacity:0}100%{opacity:1}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes draw{from{stroke-dashoffset:1}}
.welcome form{animation:turnOut .27s ease-in forwards}
.greeting{position:absolute;inset:0;background:var(--c-surface);display:grid;align-content:center;justify-items:center;animation:turnIn .34s .26s cubic-bezier(.16,.82,.3,1.1) both}
@keyframes turnOut{to{transform:rotateY(-90deg);opacity:.25}}
@keyframes turnIn{from{transform:rotateY(90deg);opacity:.25}}
.badge{width:126px;position:relative;margin-bottom:18px}
.badge .malt-photo{background-color:#f0ded3;width:100%;aspect-ratio:1;border-radius:50%;background-size:290% auto;background-position:12% 94%;mask-image:none}
.badge span{position:absolute;bottom:0;right:0;border-radius:50%;background:#457a5b;color:white;font:bold 22px/36px system-ui;text-align:center;width:42px;border:3px solid var(--c-surface);animation:popIn .28s .48s both}
@keyframes popIn{from{transform:scale(0)}75%{transform:scale(1.14)}}
.greeting h2,.greeting p{margin:3px}
:global(html[data-motion=reduced] .login-page *){animation:none!important;transition:none!important}
.welcome form[inert]{pointer-events:none}
:global(html[data-motion=reduced] .login-page .welcome form){opacity:0}

.peek-slot{height:63px;display:flex;align-items:end;justify-content:center;margin-bottom:8px;overflow:hidden}
.peek-malt{width:86px;flex-shrink:0;transform-origin:50% 85%;animation:popIn .46s both}
.peek-paw{transform:translate(-3px,25px) rotate(10deg);transition:transform .44s cubic-bezier(.18,.94,.28,1.2)}
.peek-paw.right{transform:translate(3px,25px) rotate(-10deg);transition-delay:.055s}
.watch{translate:var(--watch) 1px;transition:translate .19s}
form:has(.pass:focus-within) .peek-malt:not(.peek) .peek-paw{transform:translate(0,0) rotate(-12deg)}
form:has(.pass:focus-within) .peek-malt:not(.peek) .peek-paw.right{transform:translate(0,0) rotate(12deg)}
form .peek-malt.peek .peek-paw.right{transform:translate(0,6px) rotate(23deg)}
form.ready .peek-malt:not(.glee){animation:hello .53s ease both}
@keyframes hello{38%{transform:translateY(-4px) rotate(-6deg)}67%{transform:rotate(3deg)}}
form .peek-malt.glee{animation:hello .41s ease-in-out}
.floating{position:relative;margin-top:15px}
.floating input{height:54px;padding-top:19px;padding-bottom:3px;transition:box-shadow .2s,border-color .2s}
.floating label{position:absolute;top:50%;left:13px;transform:translateY(-50%);margin:0;font-size:15px;color:var(--c-muted);transform-origin:left;cursor:text;transition:transform .25s cubic-bezier(.2,.82,.23,1.16),color .2s}
.floating input:is(:focus,:not(:placeholder-shown)) + label{transform:translateY(-104%) scale(.79);color:var(--c-ink)}
.floating input:focus{box-shadow:0 0 0 5px #da955e1a}
.floating.pass button{top:5px}
.badge i{position:absolute;top:50%;left:50%;width:7px;height:12px;background:#db905c;border-radius:90% 20% 90% 20%;opacity:0;animation:seedSpray .58s .44s ease-out both}
.badge i:nth-child(even){background:#8da780}
@keyframes seedSpray{0%{transform:rotate(calc(var(--i)*45deg)) translateY(-40px) scale(.3);opacity:0}25%{opacity:1}100%{transform:rotate(calc(var(--i)*45deg)) translateY(-104px) scale(.18);opacity:0}}
@media(max-height:720px){.peek-slot{height:46px;margin:0 0 3px}.peek-malt{width:60px}.floating{margin-top:10px}}
@media(max-height:560px){.peek-slot{height:38px}.peek-malt{width:48px}}
</style>
