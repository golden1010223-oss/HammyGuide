<script setup>
defineProps({
  to: String,
  variant: { type: String, default: 'primary' },
  type: { type: String, default: 'button' },
  small: Boolean,
})
</script>

<template>
  <RouterLink v-if="to" :to="to" class="btn" :class="[`btn-${variant}`, { 'btn-sm': small }]"><slot /></RouterLink>
  <button v-else :type="type" class="btn" :class="[`btn-${variant}`, { 'btn-sm': small }]"><slot /></button>
</template>
