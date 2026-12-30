<script setup>
defineProps({
  expression: { type: String, default: 'happy' },
  label: { type: String, default: '' },
})
</script>

<template>
  <svg class="hammy-svg" :class="expression" viewBox="0 0 200 220" role="img" :aria-label="label || undefined" :aria-hidden="label ? undefined : true">
    <defs>
      <radialGradient id="ty-fluff" cx="42%" cy="38%" r="68%">
        <stop offset="0%" stop-color="#FFFFFF" />
        <stop offset="55%" stop-color="#FFF9F3" />
        <stop offset="100%" stop-color="#F3E4D4" />
      </radialGradient>
      <radialGradient id="ty-belly" cx="50%" cy="40%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" />
        <stop offset="100%" stop-color="#F7EDE3" />
      </radialGradient>
      <radialGradient id="ty-ear" cx="40%" cy="35%" r="70%">
        <stop offset="0%" stop-color="#FFE7DC" />
        <stop offset="100%" stop-color="#F3C2B4" />
      </radialGradient>
      <radialGradient id="ty-blush" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#F7B7A8" stop-opacity="0.9" />
        <stop offset="100%" stop-color="#F7B7A8" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="ty-seed" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#E7C27A" />
        <stop offset="100%" stop-color="#A66B45" />
      </linearGradient>
    </defs>
    <ellipse cx="100" cy="198" rx="46" ry="8" fill="#40332B" opacity="0.08" />
    <g class="santa-hat">
      <path d="M62 78c10-36 52-40 66-8l-10 8-22-10-18 8z" fill="#b23a2e" />
      <ellipse cx="128" cy="64" rx="9" ry="9" fill="#fff" />
      <rect x="54" y="78" width="74" height="12" rx="6" fill="#fff" />
    </g>
    <g class="ear ear-l">
      <ellipse cx="58" cy="78" rx="22" ry="20" fill="url(#ty-fluff)" />
      <ellipse cx="58" cy="80" rx="12" ry="11" fill="url(#ty-ear)" />
    </g>
    <g class="ear ear-r">
      <ellipse cx="142" cy="78" rx="22" ry="20" fill="url(#ty-fluff)" />
      <ellipse cx="142" cy="80" rx="12" ry="11" fill="url(#ty-ear)" />
    </g>
    <g class="body">
      <ellipse cx="100" cy="132" rx="72" ry="64" fill="url(#ty-fluff)" />
      <ellipse cx="78" cy="118" rx="16" ry="10" fill="#fff" opacity="0.45" />
      <ellipse cx="100" cy="150" rx="40" ry="32" fill="url(#ty-belly)" />
    </g>
    <ellipse cx="68" cy="132" rx="16" ry="10" fill="url(#ty-blush)" />
    <ellipse cx="132" cy="132" rx="16" ry="10" fill="url(#ty-blush)" />
    <g class="hammy-eyes">
      <ellipse cx="80" cy="122" rx="11" ry="13" fill="#24180F" />
      <ellipse cx="120" cy="122" rx="11" ry="13" fill="#24180F" />
      <ellipse cx="84" cy="116" rx="4" ry="4.5" fill="#fff" />
      <ellipse cx="124" cy="116" rx="4" ry="4.5" fill="#fff" />
      <ellipse cx="76" cy="126" rx="1.6" ry="1.6" fill="#fff" opacity="0.85" />
      <ellipse cx="116" cy="126" rx="1.6" ry="1.6" fill="#fff" opacity="0.85" />
      <ellipse class="lid" cx="80" cy="122" rx="12" ry="14" fill="#FFF9F3" />
      <ellipse class="lid" cx="120" cy="122" rx="12" ry="14" fill="#FFF9F3" />
    </g>
    <ellipse cx="100" cy="138" rx="5.5" ry="4.2" fill="#F3A7A0" />
    <path class="mouth" d="M90 146c6 7 14 7 20 0" fill="none" stroke="#C48A78" stroke-width="2.4" stroke-linecap="round" />
    <ellipse class="mouth-open" cx="100" cy="148" rx="6" ry="4" fill="#C47A72" />
    <g class="paws">
      <ellipse cx="86" cy="162" rx="10" ry="7" fill="#FFF9F3" />
      <ellipse cx="114" cy="162" rx="10" ry="7" fill="#FFF9F3" />
      <ellipse cx="84" cy="164" rx="2" ry="2" fill="#F3C2B4" />
      <ellipse cx="90" cy="165" rx="2" ry="2" fill="#F3C2B4" />
      <ellipse cx="110" cy="165" rx="2" ry="2" fill="#F3C2B4" />
      <ellipse cx="116" cy="164" rx="2" ry="2" fill="#F3C2B4" />
    </g>
    <g class="seed">
      <ellipse cx="100" cy="166" rx="7" ry="9" fill="url(#ty-seed)" transform="rotate(-18 100 166)" />
      <path d="M98 160c2-6 6-6 7 0" fill="none" stroke="#53694F" stroke-width="1.4" stroke-linecap="round" />
    </g>
    <ellipse cx="78" cy="186" rx="12" ry="6" fill="#F7E1D4" />
    <ellipse cx="122" cy="186" rx="12" ry="6" fill="#F7E1D4" />
    <text class="zzz" x="150" y="70" fill="#8A5535" font-size="20" font-family="Nunito, sans-serif">z</text>
  </svg>
</template>
