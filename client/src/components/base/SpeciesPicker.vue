<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { choiceForSlug, speciesChoices, speciesGroups } from '@/data/speciesGuide.js'

const props = defineProps({
  modelValue: { type: String, default: '' },
  allowAll: Boolean,
  allLabel: { type: String, default: '不特別指定' },
})
const emit = defineEmits(['update:modelValue'])
const open = ref(false)
const dropUp = ref(false)
const root = ref(null)
const pickedId = ref('')

watch(() => props.modelValue, (slug) => {
  const current = speciesChoices.find((choice) => choice.id === pickedId.value)
  if (current && current.slug === slug) return
  pickedId.value = choiceForSlug(slug)?.id || ''
}, { immediate: true })

const picked = computed(() => speciesChoices.find((choice) => choice.id === pickedId.value) || null)
const label = computed(() => picked.value?.label || props.allLabel)

function toggle() {
  const rect = root.value?.getBoundingClientRect()
  dropUp.value = !!rect && rect.bottom > window.innerHeight * 0.58
  open.value = !open.value
}

function choose(choice) {
  pickedId.value = choice?.id || ''
  emit('update:modelValue', choice?.slug || '')
  open.value = false
}

function onDoc(event) {
  if (!root.value?.contains(event.target)) open.value = false
}
onMounted(() => document.addEventListener('pointerdown', onDoc))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDoc))
</script>

<template>
  <div ref="root" class="species-picker">
    <button class="species-trigger" type="button" :aria-expanded="open" @click="toggle">
      <span>{{ label }}</span>
      <small v-if="picked">{{ picked.kind }}</small>
    </button>
    <div v-if="open" class="species-pop" :class="{ 'drop-up': dropUp }" role="listbox">
      <button v-if="allowAll" class="species-option" type="button" @click="choose(null)">{{ allLabel }}</button>
      <section v-for="group in speciesGroups" :key="group.id">
        <p>{{ group.title }}</p>
        <button
          v-for="choice in group.choices"
          :key="choice.id"
          class="species-option"
          type="button"
          :aria-selected="pickedId === choice.id"
          @click="choose(choice)"
        >
          <strong>{{ choice.label }}</strong>
          <span>{{ choice.kind }}</span>
        </button>
      </section>
    </div>
    <p v-if="picked?.note" class="species-note">{{ picked.note }}</p>
  </div>
</template>
