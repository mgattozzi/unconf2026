<script setup lang="ts">
import { useSlideContext } from '@slidev/client'

defineProps<{ eyebrow?: string }>()
const { $page } = useSlideContext()
</script>

<template>
  <header class="slide-header">
    <span class="eyebrow">{{ eyebrow }}</span>
    <span class="page-no">{{ $page }}</span>
  </header>
</template>
