<script setup>
import HammyCharacter from '@/components/hammy/HammyCharacter.vue'
</script>

<template>
  <main id="main" class="wrap section">
    <HammyCharacter expression="shy" style="width:140px" />
    <h1>這頁不在籠子裡</h1>
    <p>網址沒有對上任何頁面。</p>
    <RouterLink class="btn btn-primary" to="/">回首頁</RouterLink>
  </main>
</template>
