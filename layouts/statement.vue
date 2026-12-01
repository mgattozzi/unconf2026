<script setup lang="ts">
const props = withDefaults(defineProps<{
  attrib?: string
  tone?: 'accent' | 'dark'
}>(), { tone: 'accent' })
</script>

<template>
  <div class="slidev-layout layout-statement" :class="`tone-${props.tone}`">
    <slot />
    <p v-if="props.attrib" class="attrib">{{ props.attrib }}</p>
  </div>
</template>
