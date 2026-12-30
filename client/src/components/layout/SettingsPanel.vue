<script setup>
import { useSettings } from '@/stores/settings'

const settings = useSettings()
</script>

<template>
  <Transition name="ios-sheet">
  <div v-if="settings.panel" class="drawer-back" @click="settings.panel = false" />
  </Transition>
  <Transition name="ios-sheet">
  <aside v-if="settings.panel" class="settings panel" role="dialog" aria-label="網站設定">
    <h2>設定</h2>
    <fieldset class="field">
      <legend>動態</legend>
      <label v-for="item in [['auto', '跟隨系統'], ['full', '完整'], ['lite', '精簡'], ['reduced', '減少動態']]" :key="item[0]">
        <input v-model="settings.motion" type="radio" name="motion" :value="item[0]" /> {{ item[1] }}
      </label>
      <p>目前是「{{ settings.effectiveMotion }}」。</p>
    </fieldset>
    <p>顏色、下雪和節日裝飾在右上角的主題設定。</p>
    <label class="field"><input v-model="settings.hammy" type="checkbox" /> 顯示湯圓的動畫</label>
    <button class="btn btn-soft btn-sm" type="button" :aria-pressed="settings.sound" @click="settings.sound=!settings.sound">鼠窩音樂 · {{ settings.sound ? "開啟" : "關閉" }}</button>
    <button class="btn btn-ghost btn-sm" type="button" @click="settings.panel = false">關閉</button>
  </aside>
  </Transition>
</template>
