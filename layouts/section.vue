<script setup lang="ts">
const props = withDefaults(defineProps<{
  num?: string | number
  tone?: 'dark'
}>(), { tone: 'dark' })
</script>

<template>
  <div class="slidev-layout layout-section" :class="`tone-${props.tone}`">
    <div class="section-num">{{ props.num }}</div>
    <slot />
  </div>
</template>
