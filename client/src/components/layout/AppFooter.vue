<script setup>
import HammyCharacter from '@/components/hammy/HammyCharacter.vue'
import SourceCredit from '@/components/layout/SourceCredit.vue'
</script>

<template>
  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div>
        <HammyCharacter class="footer-hammy" expression="happy" label="湯圓" style="width:72px" />
        <strong>HammyGuide</strong>
        <p>小小的生命，值得大大的用心。多媒體設計期末專題，學生程恩俞。</p>
        <p>問答角色是湯圓。健康檢查不是診斷，也不能取代獸醫。</p>
        <SourceCredit />
      </div>
      <div>
        <p class="footer-label">網站地圖</p>
        <p><RouterLink to="/care">新手指南</RouterLink></p>
        <p><RouterLink to="/foods">飲食百科</RouterLink></p>
        <p><RouterLink to="/health-check">健康檢查</RouterLink></p>
        <p><RouterLink to="/vets">就醫資訊</RouterLink></p>
        <p><RouterLink to="/habitat">鼠窩配置器</RouterLink></p>
        <p><RouterLink to="/hammy">問湯圓</RouterLink></p>
      </div>
      <div>
        <p class="footer-label">其他</p>
        <p><RouterLink to="/care/checklist">準備清單</RouterLink></p>
        <p><RouterLink to="/supplies">用品怎麼挑</RouterLink></p>
        <p><RouterLink to="/about">豆花與鼠餅</RouterLink></p>
        <p><RouterLink to="/sources">資料來源</RouterLink></p>
      </div>
    </div>
  </footer>
</template>
