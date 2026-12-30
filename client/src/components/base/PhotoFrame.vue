<script setup>
import { computed } from 'vue'
import { photos } from '@/data/photos.js'

const props = defineProps({
  id: { type: String, required: true },
  sizes: { type: String, default: '(max-width: 768px) 100vw, 960px' },
  eager: Boolean,
  ratio: { type: String, default: '' },
})
const photo = computed(() => photos[props.id])
</script>

<template>
  <figure v-if="photo" class="photo" :style="ratio ? { '--ratio': ratio } : null">
    <picture>
      <source type="image/avif" :srcset="photo.avif" :sizes="sizes" />
      <source type="image/webp" :srcset="photo.webp" :sizes="sizes" />
      <img
        :src="photo.fallback"
        :alt="photo.alt"
        :width="photo.width"
        :height="photo.height"
        :style="{ objectPosition: photo.objectPosition }"
        :loading="eager ? 'eager' : 'lazy'"
        :fetchpriority="eager ? 'high' : 'auto'"
        decoding="async"
      />
    </picture>
  </figure>
</template>
