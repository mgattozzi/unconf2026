<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useSplitCode, type SplitChoice } from '../composables/useSplitCode'

const props = defineProps<{
  eyebrow?: string
  split?: number | 'auto'
}>()

const choice = computed<SplitChoice>(() => {
  const line = Number(props.split)
  return Number.isInteger(line) && line > 1 ? { kind: 'at-line', line } : { kind: 'auto' }
})

const root = ref<HTMLElement>()
const { refit } = useSplitCode(root, choice)
watch(choice, refit)
</script>

<template>
  <div ref="root" class="slidev-layout layout-split-code tone-dark">
    <SlideHeader :eyebrow="props.eyebrow" />
    <div class="slide-body">
      <slot />
    </div>
  </div>
</template>
