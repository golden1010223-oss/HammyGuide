<script setup>
import { photos } from '@/data/photos.js'
import PhotoFrame from '@/components/base/PhotoFrame.vue'

import {ref, onMounted, onBeforeUnmount, watch} from 'vue'
import {gsap} from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {useSettings} from '@/stores/settings'
const settings=useSettings(),album=ref(null)
let context
function parallax(){
  context?.revert()
  const el=album.value
  if(!el||settings.effectiveMotion==='reduced')return
  context=gsap.context(()=>{
    const depth=settings.effectiveMotion==='full'?1:.55
    el.querySelectorAll('.photo').forEach((frame,i)=>{
      const img=frame.querySelector('img')
      if(!img)return
      const travel=[8,4,-6,5][i%4]*depth
      gsap.fromTo(img,{scale:1.19,yPercent:-travel},{
        yPercent:travel,ease:'none',scrollTrigger:{
          trigger:frame,start:'top bottom',end:'bottom top',scrub:true,invalidateOnRefresh:true
        }
      })
    })
    ScrollTrigger.refresh()
  },el)
}
onMounted(parallax)
watch(()=>settings.effectiveMotion,parallax,{flush:'post'})
onBeforeUnmount(()=>context?.revert())
const ids = Object.keys(photos)
</script>

<template>
  <main id="main" class="wrap section">
    <p class="kicker">About</p>
    <h1>認識豆花與鼠餅</h1>
    <p>HammyGuide 是多媒體設計系期末專題，學生程恩俞。豆花是黃金鼠，鼠餅是三線鼠（冬白侏儒倉鼠）。照片都是家裡拍的生活紀錄，用來說明牠們長什麼樣子，不用來證明籠子、跑輪、沙盆或碗裡的食物合格。</p>
    <div class="stars">
      <article class="star-card panel">
        <PhotoFrame id="douhua-07" :credit="false" sizes="320px" />
        <div>
          <h2>豆花</h2>
          <p>黃金鼠，學名 Mesocricetus auratus。體型比鼠餅大很多。</p>
        </div>
      </article>
      <article class="star-card panel">
        <PhotoFrame id="shubing-04" :credit="false" sizes="320px" />
        <div>
          <h2>鼠餅</h2>
          <p>三線鼠，學名 Phodopus sungorus。灰色，不是黃金鼠的幼鼠。</p>
        </div>
      </article>
    </div>
    <h2 style="margin-top:28px">照片</h2>
    <div class="gallery" ref="album">
      <PhotoFrame v-for="id in ids" :key="id" :id="id" sizes="(max-width: 800px) 50vw, 480px" />
    </div>
    <p>模糊的另一張沒有放進頁面。角色湯圓是專題繪製的 SVG，照護觀念參考 Rodents Care 鼠鼠照護。</p>
  </main>
</template>

<style scoped>
.gallery :deep(.photo){overflow:hidden;isolation:isolate}
.gallery :deep(picture){display:block;overflow:hidden}
.gallery :deep(img){display:block;transform-origin:center}
</style>
