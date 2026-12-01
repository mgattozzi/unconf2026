import { onBeforeUnmount, onMounted, toValue, type MaybeRefOrGetter, type Ref } from 'vue'

const MIN_FONT_PX = 8
const SPLIT_GAP_PX = 32
const FONT_STEP_PX = 0.25

export type SplitChoice =
  | { kind: 'auto' }
  | { kind: 'at-line', line: number }

interface Layout {
  leftLines: number
  font: number
}

interface Measured {
  font: number
  lineHeight: number
  widths: number[]
}

class Columns {
  private readonly prefixMax: number[]
  private readonly suffixMax: number[]

  constructor(readonly widths: number[]) {
    const n = widths.length
    this.prefixMax = new Array<number>(n + 1).fill(0)
    this.suffixMax = new Array<number>(n + 1).fill(0)
    for (let i = 0; i < n; i++) this.prefixMax[i + 1] = Math.max(this.prefixMax[i], widths[i])
    for (let i = n - 1; i >= 0; i--) this.suffixMax[i] = Math.max(widths[i], this.suffixMax[i + 1])
  }

  get count() {
    return this.widths.length
  }

  rows(leftLines: number) {
    return Math.max(leftLines, this.count - leftLines)
  }

  width(leftLines: number) {
    const split = leftLines < this.count
    return this.prefixMax[leftLines] + (split ? SPLIT_GAP_PX + this.suffixMax[leftLines] : 0)
  }

  textWidth(leftLines: number) {
    return this.prefixMax[leftLines] + this.suffixMax[leftLines]
  }

  candidates(choice: SplitChoice): number[] {
    if (choice.kind === 'at-line') return [Math.min(this.count, Math.max(1, choice.line - 1))]
    const all: number[] = []
    for (let k = this.count; k >= 1 && k >= this.count - k; k--) all.push(k)
    return all
  }
}

function estimate(measured: Measured, choice: SplitChoice, availW: number, availH: number): Layout {
  const columns = new Columns(measured.widths)
  let best: Layout = { leftLines: columns.candidates(choice)[0], font: MIN_FONT_PX }
  for (const k of columns.candidates(choice)) {
    const split = k < columns.count
    const textW = columns.textWidth(k)
    const roomW = availW - (split ? SPLIT_GAP_PX : 0)
    const byWidth = textW > 0 ? measured.font * roomW / textW : measured.font
    const byHeight = measured.font * availH / (columns.rows(k) * measured.lineHeight)
    const font = Math.max(MIN_FONT_PX, Math.floor(Math.min(measured.font, byWidth, byHeight) / FONT_STEP_PX) * FONT_STEP_PX)
    if (font > best.font) best = { leftLines: k, font }
  }
  return best
}

function leftLinesAt(measured: Measured, choice: SplitChoice, availW: number, availH: number): number | undefined {
  const columns = new Columns(measured.widths)
  return columns.candidates(choice).find(k =>
    columns.rows(k) * measured.lineHeight <= availH + 0.5 && columns.width(k) <= availW + 0.5,
  )
}

function place(lines: HTMLElement[], leftLines: number) {
  lines.forEach((line, i) => {
    const second = i >= leftLines
    line.classList.toggle('split-second', second)
    line.style.gridColumn = second ? '2' : '1'
    line.style.gridRow = String(second ? i - leftLines + 1 : i + 1)
  })
}

function measure(pre: HTMLElement, lines: HTMLElement[], font: number | undefined): Measured {
  if (font === undefined) pre.style.removeProperty('--slidev-code-font-size')
  else pre.style.setProperty('--slidev-code-font-size', `${font}px`)
  place(lines, lines.length)
  const style = getComputedStyle(pre)
  return {
    font: parseFloat(style.fontSize),
    lineHeight: parseFloat(style.lineHeight),
    widths: lines.map(line => line.offsetWidth),
  }
}

function apply(pre: HTMLElement, lines: HTMLElement[], layout: Layout) {
  pre.style.setProperty('--slidev-code-font-size', `${layout.font}px`)
  place(lines, layout.leftLines)
}

function fitBlock(pre: HTMLElement, choice: SplitChoice) {
  const code = pre.querySelector<HTMLElement>(':scope > code')
  const box = pre.parentElement
  if (!code || !box) return
  const lines = Array.from(code.querySelectorAll<HTMLElement>(':scope > .line'))
  if (!lines.length) return

  code.style.setProperty('--split-gap', `${SPLIT_GAP_PX}px`)
  const style = getComputedStyle(pre)
  const availW = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  const availH = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
  if (availW <= 0 || availH <= 0) return

  const initial = measure(pre, lines, undefined)
  if (!initial.font || !initial.lineHeight) return
  const guess = estimate(initial, choice, availW, availH)
  const start = Math.min(initial.font, guess.font + 1)
  for (let font = start; font >= MIN_FONT_PX; font -= FONT_STEP_PX) {
    const measured = measure(pre, lines, font)
    const leftLines = leftLinesAt(measured, choice, availW, availH)
    if (leftLines === undefined) continue
    apply(pre, lines, { leftLines, font })
    if (code.scrollWidth <= availW + 0.5 && code.scrollHeight <= availH + 0.5) return
  }
  apply(pre, lines, { leftLines: guess.leftLines, font: MIN_FONT_PX })
}

export function useSplitCode(root: Ref<HTMLElement | undefined>, choice: MaybeRefOrGetter<SplitChoice>) {
  let resize: ResizeObserver | undefined
  let mutation: MutationObserver | undefined
  let frame = 0

  const fit = () => {
    const el = root.value
    if (!el || !el.offsetWidth) return
    const current = toValue(choice)
    el.querySelectorAll<HTMLElement>('pre.slidev-code').forEach(pre => fitBlock(pre, current))
  }

  const schedule = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(fit)
  }

  onMounted(() => {
    resize = new ResizeObserver(schedule)
    mutation = new MutationObserver(schedule)
    if (root.value) {
      resize.observe(root.value)
      mutation.observe(root.value, { childList: true, subtree: true })
    }
    document.fonts?.ready.then(schedule)
    schedule()
  })

  onBeforeUnmount(() => {
    resize?.disconnect()
    mutation?.disconnect()
    cancelAnimationFrame(frame)
  })

  return { refit: schedule }
}
