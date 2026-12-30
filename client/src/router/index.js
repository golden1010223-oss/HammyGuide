import { createRouter, createWebHistory } from 'vue-router'
import HabitatView from '@/views/HabitatView.vue'

const tabs={
  '/foods':()=>import('@/views/FoodsView.vue'),
  '/care':()=>import('@/views/CareView.vue'),
  '/vets':()=>import('@/views/VetsView.vue')
}
export function primeTab(path) { tabs[path]?.().catch(()=>{}) }
const router = createRouter({
  history: createWebHistory(),
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.hash) return { el: to.hash, top: 80 }
    return { top: 0 }
  },
  routes: [
    { path: '/', name: 'home', component: HabitatView, meta: { title: '鼠窩養成' } },
    { path: '/care', component: tabs['/care'], meta: { title: '新手指南' } },
    { path: '/care/checklist', component: () => import('@/views/ChecklistView.vue'), meta: { title: '準備清單' } },
    { path: '/care/:slug', component: () => import('@/views/ArticleView.vue'), meta: { title: '飼養指南' } },
    { path: '/foods', component: tabs['/foods'], meta: { title: '飲食百科' } },
    { path: '/foods/:slug', component: () => import('@/views/FoodsView.vue'), meta: { title: '食物' } },
    { path: '/health-check', component: () => import('@/views/HealthView.vue'), meta: { title: '健康檢查', calm: true } },
    { path: '/health-check/result', component: () => import('@/views/HealthResultView.vue'), meta: { title: '評估結果', calm: true } },
    { path: '/habitat', component: HabitatView, meta: { title: '鼠窩養成' } },
    { path: '/habitat/:shareId', component: HabitatView, meta: { title: '我的配置' } },
    { path: '/login', component: () => import('@/views/LoginView.vue'), meta: { title: '帳號' } },
    { path: '/supplies', component: () => import('@/views/SuppliesView.vue'), meta: { title: '用品' } },
    { path: '/supplies/:slug', component: () => import('@/views/SuppliesView.vue'), meta: { title: '用品' } },
    { path: '/vets', component: tabs['/vets'], meta: { title: '就醫資訊' } },
    { path: '/hammy', component: () => import('@/views/HammyView.vue'), meta: { title: '問湯圓' } },
    { path: '/about', component: () => import('@/views/AboutView.vue'), meta: { title: '關於' } },
    { path: '/sources', component: () => import('@/views/SourcesView.vue'), meta: { title: '資料來源' } },
    { path: '/:pathMatch(.*)*', component: () => import('@/views/NotFoundView.vue'), meta: { title: '找不到頁面' } },
  ],
})

router.afterEach((to) => {
  document.title = `${to.meta.title || 'HammyGuide'}｜HammyGuide`
})

export default router
