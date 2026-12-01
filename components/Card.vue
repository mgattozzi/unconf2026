<script setup lang="ts">
defineProps<{ title?: string, num?: string | number }>()
</script>

<template>
  <div class="card">
    <div v-if="num !== undefined" class="card-num">{{ num }}</div>
    <h3 v-if="title">{{ title }}</h3>
    <div class="card-body">
      <slot />
    </div>
  </div>
</template>
