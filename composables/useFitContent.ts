import { onBeforeUnmount, onMounted, type Ref } from 'vue'

const MIN_ZOOM = 0.5
const SEARCH_STEPS = 8

function overflow(target: HTMLElement, limitBottom: number, limitRight: number) {
  let bottom = -Infinity
  let right = -Infinity
  for (const child of Array.from(target.children)) {
    const rect = child.getBoundingClientRect()
    if (!rect.width && !rect.height) continue
    bottom = Math.max(bottom, rect.bottom)
    right = Math.max(right, rect.right)
  }
  return Math.max(bottom - limitBottom, right - limitRight)
}

function setZoom(items: HTMLElement[], zoom: number | undefined) {
  items.forEach((item) => {
    if (zoom === undefined) item.style.removeProperty('zoom')
    else item.style.zoom = String(zoom)
  })
}

function fitTarget(target: HTMLElement, limitBottom: number, limitRight: number) {
  const items = Array.from(target.children).filter((child): child is HTMLElement =>
    child instanceof HTMLElement && !child.matches('h1, h2'))
  setZoom(items, undefined)
  if (target.querySelector('pre.slidev-code')) return
  if (overflow(target, limitBottom, limitRight) <= 0.5) return
  let fits = MIN_ZOOM
  let fails = 1
  for (let i = 0; i < SEARCH_STEPS; i++) {
    const mid = (fits + fails) / 2
    setZoom(items, mid)
    if (overflow(target, limitBottom, limitRight) <= 0.5) fits = mid
    else fails = mid
  }
  setZoom(items, Math.floor(fits * 100) / 100)
}

export function useFitContent(root: Ref<HTMLElement | undefined>, selector: string) {
  let observer: ResizeObserver | undefined
  let frame = 0

  const fit = () => {
    const el = root.value
    if (!el || !el.offsetWidth) return
    const rect = el.getBoundingClientRect()
    const scale = rect.width / el.offsetWidth || 1
    const style = getComputedStyle(el)
    const limitBottom = rect.bottom - parseFloat(style.paddingBottom) * scale
    const limitRight = rect.right - parseFloat(style.paddingRight) * scale
    el.querySelectorAll<HTMLElement>(selector).forEach(target => fitTarget(target, limitBottom, limitRight))
  }

  const schedule = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(fit)
  }

  onMounted(() => {
    observer = new ResizeObserver(schedule)
    if (root.value) {
      observer.observe(root.value)
      root.value.addEventListener('load', schedule, true)
    }
    document.fonts?.ready.then(schedule)
    schedule()
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    root.value?.removeEventListener('load', schedule, true)
    cancelAnimationFrame(frame)
  })
}
