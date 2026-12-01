<script setup lang="ts">
import { ref } from 'vue'
import { useFitCode } from '../composables/useFitCode'
import { useFitContent } from '../composables/useFitContent'

const props = withDefaults(defineProps<{
  eyebrow?: string
  tone?: 'dark' | 'accent'
}>(), { tone: 'dark' })

const root = ref<HTMLElement>()
useFitCode(root)
useFitContent(root, '.slide-body')
</script>

<template>
  <div ref="root" class="slidev-layout layout-default" :class="`tone-${props.tone}`">
    <SlideHeader :eyebrow="props.eyebrow" />
    <div class="slide-body">
      <slot />
    </div>
  </div>
</template>
