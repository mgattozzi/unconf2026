<script setup lang="ts">
const props = withDefaults(defineProps<{ cols?: number | string }>(), { cols: 3 })
</script>

<template>
  <div class="cards" :style="{ gridTemplateColumns: `repeat(${props.cols}, minmax(0, 1fr))` }">
    <slot />
  </div>
</template>
