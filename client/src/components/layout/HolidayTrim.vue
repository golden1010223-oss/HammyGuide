<template>
  <div class="lights" aria-hidden="true">
    <svg v-for="k in 8" :key="k" width="252" height="48" viewBox="0 0 252 48">
      <path d="M0 0Q126 46 252 0" fill="none" stroke="#415b47" stroke-width="1.6"/>
      <g v-for="n in 7" :key="n" :transform="'translate('+n*31.5+' '+(92*n/8*(1-n/8))+') rotate('+((4-n)*4)+')'">
        <rect x="-2.4" width="4.8" y="0" height="5" rx="1" fill="#354c3e"/>
        <g class="lamp" :style="{ color:['#ffe384','#f98474','#fff2bc','#8ce5c2'][(n+k)%4], animationDelay:(-n*1.2-k*.75)+'s'}">
          <ellipse cy="9" rx="4" ry="5.8" fill="currentColor"/>
          <ellipse cx="-1.2" cy="7.5" rx="1.25" ry="2.2" fill="#fff9e4"/>
        </g>
      </g>
      <g transform="translate(0,3)">
        <path fill="#23624a" d="M0 2Q-10 -7 -21 4L-14 5L-17 10Q-8 11 0 2Q10 -7 21 4L14 5L17 10Q8 11 0 2"/>
        <path d="M0 5V19" stroke="#bd8435" stroke-width="1.3"/>
        <path fill="#ffda75" stroke="#c58739" d="M0 14 3 20 10 21 5 26 6 33 0 29 -6 33 -5 26 -10 21 -3 20Z"/>
        <circle r="4.5" cx="-4" cy="3" fill="#b22939"/><circle r="4.5" cx="3" cy="5" fill="#e84140"/>
      </g>
    </svg>
  </div>
</template>
<style scoped>
.lights{position:absolute;top:0;left:0;right:0;display:flex;justify-content:center;overflow:hidden;z-index:3;pointer-events:none;height:48px}
svg{flex:none;overflow:visible}
.lamp{opacity:.97}
@media(max-width:1000px){svg:nth-child(-n+2),svg:nth-last-child(-n+2){display:none}}
html[data-motion=full] .lamp{animation:glow 4.6s ease-in-out infinite}
@keyframes glow{0%,100%{opacity:.77}36%,63%{opacity:1}}
.lights.compact{position:absolute;top:100%;z-index:1;transform-origin:top;transform:scaleY(.84)}
@media(max-width:780px){.lights:not(.compact){transform:scale(.74);transform-origin:top;width:136%;left:-18%}}
</style>
