<script setup lang="ts">
import { ref } from 'vue'
import { useFitCode } from '../composables/useFitCode'
import { useFitContent } from '../composables/useFitContent'

const props = withDefaults(defineProps<{
  eyebrow?: string
  tone?: 'dark'
  cols?: string
}>(), { tone: 'dark', cols: 'auto 1fr' })

const root = ref<HTMLElement>()
useFitCode(root)
useFitContent(root, '.split-left, .split-right')
</script>

<template>
  <div ref="root" class="slidev-layout layout-split" :class="`tone-${props.tone}`">
    <SlideHeader :eyebrow="props.eyebrow" />
    <div class="split-head">
      <slot />
    </div>
    <div class="split-grid" :style="{ gridTemplateColumns: props.cols }">
      <div class="split-left">
        <slot name="left" />
      </div>
      <div class="split-right">
        <slot name="right" />
      </div>
    </div>
  </div>
</template>
