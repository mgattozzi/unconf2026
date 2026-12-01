<script setup lang="ts">
import { ref } from 'vue'
import { useFitCode } from '../composables/useFitCode'

const props = defineProps<{
  eyebrow?: string
}>()

const root = ref<HTMLElement>()
useFitCode(root)
</script>

<template>
  <div ref="root" class="slidev-layout layout-code tone-dark">
    <SlideHeader :eyebrow="props.eyebrow" />
    <div class="slide-body">
      <slot />
    </div>
  </div>
</template>
