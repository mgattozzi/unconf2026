import { onBeforeUnmount, onMounted, type Ref } from 'vue'

const MIN_FONT_PX = 8

function fitOne(pre: HTMLElement, limitBottom: number, limitRight: number) {
  pre.style.removeProperty('--slidev-code-font-size')
  const base = parseFloat(getComputedStyle(pre).fontSize)
  if (!base) return
  let size = base
  for (let i = 0; i < 6; i++) {
    const rect = pre.getBoundingClientRect()
    const scale = rect.width / pre.offsetWidth || 1
    const overY = (rect.bottom - limitBottom) / scale
    const overX = Math.max((rect.right - limitRight) / scale, pre.scrollWidth - pre.clientWidth)
    if (overY <= 0.5 && overX <= 0.5) break
    const style = getComputedStyle(pre)
    const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
    const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
    const contentH = pre.offsetHeight - padY
    const contentW = Math.max(pre.scrollWidth, pre.offsetWidth) - padX
    const ratioY = overY > 0 ? Math.max(0, contentH - overY) / contentH : 1
    const ratioX = overX > 0 ? Math.max(0, contentW - overX) / contentW : 1
    const next = Math.max(MIN_FONT_PX, Math.floor(size * Math.min(ratioY, ratioX) * 4) / 4)
    if (next >= size) break
    size = next
    pre.style.setProperty('--slidev-code-font-size', `${size}px`)
  }
}

export function useFitCode(root: Ref<HTMLElement | undefined>) {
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
    el.querySelectorAll<HTMLElement>('pre.slidev-code').forEach(pre => fitOne(pre, limitBottom, limitRight))
  }

  const schedule = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(fit)
  }

  onMounted(() => {
    observer = new ResizeObserver(schedule)
    if (root.value) observer.observe(root.value)
    document.fonts?.ready.then(schedule)
    schedule()
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    cancelAnimationFrame(frame)
  })
}
