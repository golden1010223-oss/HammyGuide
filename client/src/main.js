import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import App from './App.vue'
import router from './router/index.js'
import './styles/tokens.css'
import './styles/base.css'
import './styles/motion.css'
import './styles/craft.css'
import './styles/boutique.css'
import './styles/ios-motion.css'
import './styles/malt.css'

gsap.registerPlugin(ScrollTrigger, Flip)

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
import './styles/polish.css'
import './styles/layout-fixes.css'
