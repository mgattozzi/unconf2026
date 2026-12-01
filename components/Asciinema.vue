<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { onSlideEnter, onSlideLeave } from '@slidev/client'
import * as AsciinemaPlayer from 'asciinema-player'
import 'asciinema-player/dist/bundle/asciinema-player.css'

type Player = ReturnType<typeof AsciinemaPlayer.create>

const casts = import.meta.glob<string>('../assets/*.cast', { query: '?url', import: 'default', eager: true })

const props = withDefaults(defineProps<{
  src: string
  speed?: number
  idleTimeLimit?: number
  autoplay?: boolean
  loop?: boolean
}>(), { speed: 1, idleTimeLimit: 2, autoplay: true, loop: false })

const container = ref<HTMLElement>()
let player: Player | undefined

const resolveCast = (name: string) => {
  const url = casts[`../assets/${name}`]
  if (!url) throw new Error(`No cast named ${name} in assets/`)
  return url
}

onMounted(() => {
  if (!container.value) return
  player = AsciinemaPlayer.create(resolveCast(props.src), container.value, {
    fit: 'both',
    preload: true,
    theme: 'whorl',
    speed: props.speed,
    idleTimeLimit: props.idleTimeLimit,
    loop: props.loop,
    terminalFontFamily: "'Roboto Mono', monospace",
  })
})

onSlideEnter(() => {
  if (props.autoplay) player?.play()
})

onSlideLeave(() => {
  player?.pause()
})

onBeforeUnmount(() => {
  player?.dispose()
  player = undefined
})
</script>

<template>
  <div ref="container" class="cast" />
</template>
