<template>
  <div class="terminal-view">
    <div v-if="$props.restored" class="tip">已恢复此前的终端会话（进程在后台一直运行，未随页面刷新而结束）</div>

    <div ref="containerRef" class="xterm-container"></div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'

import { termInput, termPoll, termResize } from '@/utils/terminal'
import { THEME_OPTIONS } from '@/utils/option'

import { useUserStore } from '@/store/user'

import '@xterm/xterm/css/xterm.css'

const $props = defineProps<{ sessionId: string; restored: boolean }>()

const user = useUserStore()

const containerRef = ref<HTMLDivElement>()

const isDark = computed(() => !!THEME_OPTIONS.find((i) => i.value === user.cfg.theme)?.dark)

const DARK_THEME = { background: '#1e1e1e', foreground: '#d4d4d4', cursor: '#d4d4d4' }
const LIGHT_THEME = { background: '#ffffff', foreground: '#333333', cursor: '#333333' }

let term: Terminal | undefined
let fitAddon: FitAddon | undefined
let resizeObserver: ResizeObserver | undefined
let stopped = false
let pendingInput = ''
let sendingInput = false
let inputTimer: ReturnType<typeof setTimeout> | undefined
let resizeTimer: ReturnType<typeof setTimeout> | undefined
let lastSize = ''

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const flushInput = async () => {
  if (stopped || sendingInput || !pendingInput) return

  const data = pendingInput
  pendingInput = ''
  sendingInput = true

  try {
    await termInput($props.sessionId, data)
  } catch {
    pendingInput = data + pendingInput
  } finally {
    sendingInput = false
    if (pendingInput) queueInput(true)
  }
}

const queueInput = (immediate = false) => {
  if (stopped) return
  if (inputTimer) clearTimeout(inputTimer)
  inputTimer = setTimeout(() => {
    flushInput()
  }, immediate ? 0 : 16)
}

const reportResize = () => {
  if (!term) return

  const next = `${term.cols}x${term.rows}`
  if (next === lastSize) return
  lastSize = next

  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    if (!term) return
    termResize($props.sessionId, term.cols, term.rows).catch(() => {
      // 会话可能已经关闭，忽略即可
    })
  }, 80)
}

const pollLoop = async () => {
  let seq = 0

  while (!stopped) {
    try {
      const { data: res } = await termPoll($props.sessionId, seq)

      if (res.data && term) {
        term.write(res.data)
      }

      seq = res.seq

      if (res.exited) {
        term?.write(`\r\n\x1b[90m[进程已退出${res.exitCode !== null && res.exitCode !== undefined ? `，退出码 ${res.exitCode}` : ''}]\x1b[0m\r\n`)
        break
      }
    } catch {
      if (stopped) break
      await sleep(2000)
    }
  }
}

onMounted(async () => {
  term = new Terminal({
    cursorBlink: true,
    fontSize: user.cfg.editorOption.fontSize || 14,
    fontFamily: 'Menlo, Consolas, "Courier New", monospace',
    theme: isDark.value ? DARK_THEME : LIGHT_THEME,
    scrollback: 5000,
  })

  fitAddon = new FitAddon()
  term.loadAddon(fitAddon)

  await nextTick()

  if (!containerRef.value) return

  term.open(containerRef.value)
  fitAddon.fit()
  lastSize = `${term.cols}x${term.rows}`
  reportResize()

  term.onData((data) => {
    pendingInput += data
    queueInput()
  })

  term.onResize(() => reportResize())

  resizeObserver = new ResizeObserver(() => fitAddon?.fit())
  resizeObserver.observe(containerRef.value)

  pollLoop()
})

watch(isDark, (v) => {
  if (term) {
    term.options.theme = v ? DARK_THEME : LIGHT_THEME
  }
})

watch(
  () => user.cfg.editorOption.fontSize,
  (v) => {
    if (term) {
      term.options.fontSize = v || 14
      fitAddon?.fit()
    }
  },
)

onBeforeUnmount(() => {
  stopped = true
  if (inputTimer) clearTimeout(inputTimer)
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeObserver?.disconnect()
  term?.dispose()
})

defineExpose({
  fit: () => fitAddon?.fit(),
  focus: () => term?.focus(),
})
</script>

<style lang="scss" scoped>
.terminal-view {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;

  > .tip {
    flex-shrink: 0;
    padding: 4px 12px;
    font-size: 12px;
    color: var(--el-text-color-placeholder);
    border-bottom: 1px solid var(--el-border-color);
  }

  > .xterm-container {
    flex: 1;
    min-height: 0;
    padding: 4px 8px;
  }
}
</style>
