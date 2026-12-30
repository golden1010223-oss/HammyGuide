<script setup>
import { onMounted, ref, watch } from 'vue'
import { renderThumb } from './thumbs.js'

const props = defineProps({
  type: { type: String, required: true },
  styleId: { type: String, default: '' },
})
const src = ref('')
let job=0
const failed=ref(false)

async function load() {
  const token=++job
  failed.value=false
  src.value=''
  const next=await renderThumb(props.styleId || props.type).catch(()=>'')
  if(token===job){src.value=next;failed.value=!next}
}

onMounted(load)
watch(() => [props.type, props.styleId], load)
</script>

<template>
  <span class="thumb" aria-hidden="true"><img v-if="src" :src="src" draggable="false" alt="" /><small v-else>{{failed?'預覽暫不可用':'載入中…'}}</small></span>
</template>
