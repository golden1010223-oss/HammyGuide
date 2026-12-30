<script setup>
defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 22 },
})
</script>

<template>
  <svg class="icon" :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true">
    <template v-if="name === 'home'">
      <path class="ico-b" d="M4 11.2 12 4.5l8 6.7V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7.8Z" />
      <path class="ico-a" d="M9.2 21v-6.2h5.6V21" />
    </template>
    <template v-else-if="name === 'book'">
      <path class="ico-b" d="M5 5.2A2.2 2.2 0 0 1 7.2 3H19.5v15.2H7.4A2.4 2.4 0 0 0 5 20.6V5.2Z" />
      <path class="ico-a" d="M8.2 7.2h7.2M8.2 10.4h5.2" />
    </template>
    <template v-else-if="name === 'bowl'">
      <path class="ico-b" d="M4.5 10.2h15c0 4.6-3.2 8.2-7.5 8.2s-7.5-3.6-7.5-8.2Z" />
      <path class="ico-a" d="M8 10.2c.2 2.4 1.8 4.2 4 4.2s3.8-1.8 4-4.2" />
      <path class="ico-line" d="M9 6.4c.7-1.2 1.8-1.8 2.6-1.8" />
    </template>
    <template v-else-if="name === 'heart'">
      <path class="ico-a" d="M12 19.2s-6.6-4-6.6-7.6a3.4 3.4 0 0 1 6.6-1.2 3.4 3.4 0 0 1 6.6 1.2c0 3.6-6.6 7.6-6.6 7.6Z" />
    </template>
    <template v-else-if="name === 'cross'">
      <rect class="ico-b" x="3.5" y="3.5" width="17" height="17" rx="6" />
      <path class="ico-a" d="M12 7.2v9.6M8.2 11.2h7.6" />
    </template>
    <template v-else-if="name === 'cage' || name === 'house'">
      <rect class="ico-b" x="4" y="6.5" width="16" height="12.5" rx="3.5" />
      <path class="ico-a" d="M8.2 6.5v12.5M12 6.5v12.5M15.8 6.5v12.5" />
      <circle class="ico-line" cx="16.2" cy="13.2" r="1.7" />
    </template>
    <template v-else-if="name === 'chat'">
      <path class="ico-b" d="M6.2 16.2 4.4 20l3.8-1.2A7.6 7.6 0 1 0 6.2 16.2Z" />
      <circle class="ico-a" cx="9.2" cy="11.2" r="1" />
      <circle class="ico-a" cx="12.4" cy="11.2" r="1" />
      <circle class="ico-a" cx="15.6" cy="11.2" r="1" />
    </template>
    <template v-else-if="name === 'menu'">
      <path class="ico-a" d="M5 7.2h14M5 12h10.5M5 16.8h14" />
    </template>
    <template v-else-if="name === 'close'">
      <path class="ico-a" d="M6.2 6.2 17.8 17.8M17.8 6.2 6.2 17.8" />
    </template>
    <template v-else-if="name === 'settings'">
      <circle class="ico-b" cx="12" cy="12" r="3.1" />
      <path class="ico-a" d="M12 3.4v2.1M12 18.5v2.1M4.7 6.5l1.5 1.5M17.8 16l1.5 1.5M3.4 12h2.1M18.5 12h2.1M4.7 17.5l1.5-1.5M17.8 8l1.5-1.5" />
    </template>
    <template v-else-if="name === 'arrow'">
      <path class="ico-a" d="M5 12h14M13 6.2 18.8 12 13 17.8" />
    </template>
    <template v-else-if="name === 'snow'">
      <path class="ico-a" d="M12 3.2v17.6M5.2 7.2l13.6 9.6M18.8 7.2 5.2 16.8" />
    </template>
    <template v-else-if="name === 'wheel'">
      <circle class="ico-b" cx="12" cy="12" r="7.4" />
      <circle class="ico-line" cx="12" cy="12" r="4.3" />
      <circle class="ico-a" cx="12" cy="12" r="1.5" />
    </template>
    <template v-else-if="name === 'hide'">
      <path class="ico-b" d="M4.5 13.5 12 7l7.5 6.5V18a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-4.5Z" />
      <path class="ico-a" d="M10 20v-4.2h4V20" />
    </template>
    <template v-else-if="name === 'user'">
      <circle class="ico-b" cx="12" cy="8.4" r="3.3" />
      <path class="ico-a" d="M5.2 19.4c.9-3.5 3.4-5.2 6.8-5.2s5.9 1.7 6.8 5.2" />
    </template>
    <template v-else-if="name === 'shield'">
      <path class="ico-b" d="M12 3.4 19.2 6.2v5.4c0 4.4-2.9 7.4-7.2 8.9-4.3-1.5-7.2-4.5-7.2-8.9V6.2L12 3.4Z" />
      <path class="ico-a" d="M8.4 12.1 10.8 14.4 15.8 9.2" />
    </template>
    <template v-else-if="name === 'sand'">
      <path class="ico-b" d="M6 9.5h12l-1.2 8.2a2 2 0 0 1-2 1.7H9.2a2 2 0 0 1-2-1.7L6 9.5Z" />
      <path class="ico-a" d="M8.2 13.2h7.6M9 16.2h6" />
    </template>
  </svg>
</template>
