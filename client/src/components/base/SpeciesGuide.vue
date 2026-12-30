<script setup>
import { speciesGroups } from '@/data/speciesGuide.js'
</script>

<template>
  <div class="species-guide">
    <article v-for="group in speciesGroups" :key="group.id" class="panel species-card">
      <p class="kicker">{{ group.scientific }}</p>
      <h2>{{ group.title }}</h2>
      <p>{{ group.blurb }}</p>
      <div class="chip-row">
        <span v-for="choice in group.choices" :key="choice.id" class="chip">{{ choice.label }} · {{ choice.kind }}</span>
      </div>
      <p>{{ group.cage.floor }}</p>
      <p>{{ group.cage.bedding }}</p>
      <p>{{ group.cage.wheel }}</p>
      <p v-for="choice in group.choices.filter((item) => item.note)" :key="choice.id + '-note'" class="species-note">{{ choice.label }}：{{ choice.note }}</p>
      <p class="source-credit">
        <a v-for="source in group.sources" :key="source.href" :href="source.href" target="_blank" rel="noopener">{{ source.label }}</a>
        <template v-for="choice in group.choices" :key="choice.id">
          <a v-for="source in choice.sources || []" :key="source.href" :href="source.href" target="_blank" rel="noopener">{{ source.label }}</a>
        </template>
      </p>
    </article>
  </div>
</template>
