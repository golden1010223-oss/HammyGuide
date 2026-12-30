<script setup>
const props = defineProps({ safety: { type: String, default: 'unknown' } })
const labels = { safe: '適當餵食', caution: '需限制或注意', avoid: '不適合', unknown: '資料不足' }
const icons = { safe: '✓', caution: '!', avoid: '✕', unknown: '?' }
</script>

<template>
  <span class="badge" :class="`badge-${safety || 'unknown'}`">
    <span aria-hidden="true">{{ icons[safety] || '?' }}</span>
    {{ labels[safety] || labels.unknown }}
  </span>
</template>
