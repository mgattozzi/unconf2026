<script setup lang="ts">
import spiral from '../assets/spiral.svg'

const props = defineProps<{
  eyebrow?: string
  meta?: string
}>()
</script>

<template>
  <div class="slidev-layout layout-cover tone-dark">
    <img class="cover-art" :src="spiral" alt="">
    <div class="cover-text">
      <div class="eyebrow">{{ props.eyebrow }}</div>
      <slot />
      <div class="grow" />
      <div class="meta">{{ props.meta }}</div>
    </div>
  </div>
</template>
