<template>
  <template v-if="user.initialized">
    <ViewMenu />

    <div id="main-view">
      <div id="main-view-top">
        <ViewLeft />
        <ViewRight />
      </div>

      <ViewTerminal v-if="terminal.initialized" v-show="terminal.cfg.visible" />
    </div>

    <DialogLike />
    <DialogOpen />
    <DialogCamera />
  </template>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'

import ViewMenu from '@/layout/ViewMenu.vue'
import ViewLeft from '@/layout/ViewLeft/LeftBox.vue'
import ViewRight from '@/layout/ViewRight/RightBox.vue'
import ViewTerminal from '@/layout/ViewTerminal/TerminalPanel.vue'
import DialogLike from '@/layout/DialogLike.vue'
import DialogOpen from '@/layout/DialogOpen.vue'
import DialogCamera from '@/layout/DialogCamera.vue'

import { useUserStore } from '@/store/user'
import { useTerminalStore } from '@/store/terminal'

const user = useUserStore()
const terminal = useTerminalStore()

// 类似 VS Code 的 Ctrl+` / Cmd+` 快捷键，用于呼出或收起终端面板
const onKeydown = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.key === '`') {
    e.preventDefault()
    terminal.toggle()
  }
}

onMounted(() => {
  user.load()
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style lang="scss">
html,
body {
  height: 100%;
}

body {
  background-color: var(--el-bg-color);
}

#app {
  height: 100%;
  display: flex;
  user-select: none;
}

#main-view {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;

  > #main-view-top {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
  }
}
</style>
