<script setup>
defineProps({ kind: { type: String, default: 'paw' } })
</script>

<template>
  <svg v-if="kind === 'paw'" class="doodle" viewBox="0 0 64 64" aria-hidden="true">
    <ellipse cx="32" cy="40" rx="12" ry="10" fill="currentColor" />
    <circle cx="18" cy="24" r="6" fill="currentColor" />
    <circle cx="30" cy="16" r="6" fill="currentColor" />
    <circle cx="44" cy="22" r="6" fill="currentColor" />
  </svg>
  <svg v-else-if="kind === 'seed'" class="doodle" viewBox="0 0 64 64" aria-hidden="true">
    <ellipse cx="32" cy="34" rx="14" ry="20" fill="currentColor" />
    <path d="M32 14c6 8 6 14 0 18" fill="none" stroke="#4F6E52" stroke-width="3" stroke-linecap="round" />
  </svg>
  <svg v-else class="doodle peek" viewBox="0 0 120 80" aria-hidden="true">
    <ellipse cx="60" cy="70" rx="46" ry="28" fill="#F3D7B5" />
    <ellipse cx="34" cy="28" rx="12" ry="14" fill="#E8CDAF" />
    <ellipse cx="86" cy="28" rx="12" ry="14" fill="#E8CDAF" />
    <circle cx="48" cy="48" r="4" fill="#49372C" />
    <circle cx="72" cy="48" r="4" fill="#49372C" />
    <ellipse cx="60" cy="58" rx="4" ry="3" fill="#C47A62" />
  </svg>
</template>
