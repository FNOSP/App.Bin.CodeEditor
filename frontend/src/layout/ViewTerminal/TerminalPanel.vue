<template>
  <div id="terminal-view" :style="{ height: `${terminal.cfg.height}px` }">
    <ClickMove type="y" @move="(v) => terminal.setHeight(terminal.cfg.height - v.y)" />

    <div class="content">
      <el-tabs class="view" v-model="active" type="card" closable @tab-remove="removeTab">
        <el-tab-pane v-for="item in terminal.tabs" :key="item.id" :name="item.id">
          <template #label>
            <div>{{ item.title }}</div>
          </template>

          <TerminalView :session-id="item.id" :restored="item.restored" />
        </el-tab-pane>

        <el-tab-pane :name="-1" disabled>
          <template #label>
            <div class="add" @click="terminal.add()">
              <el-icon><Plus /></el-icon>
            </div>
          </template>
        </el-tab-pane>
      </el-tabs>

      <el-tooltip content="关闭终端面板" placement="top">
        <el-icon class="close" @click="terminal.setVisible(false)"><Close /></el-icon>
      </el-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { Plus, Close } from '@element-plus/icons-vue'

import ClickMove from '@/components/ClickMove.vue'
import TerminalView from './TerminalView.vue'

import { useTerminalStore } from '@/store/terminal'

const terminal = useTerminalStore()

const { active } = storeToRefs(terminal)

const removeTab = (v: string | number) => terminal.remove(String(v))
</script>

<style lang="scss">
#terminal-view {
  position: relative;
  flex-shrink: 0;
  border-top: 1px solid var(--el-border-color);
  display: flex;
  flex-direction: column;

  > .click-move {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 7px;
    transform: translateY(-4px);
    cursor: n-resize;
    z-index: 1;

    &:hover {
      background-color: var(--el-text-color-placeholder);
    }
  }

  > .content {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;

    > .view {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;

      > .el-tabs__header {
        height: 36px;
        padding-right: 32px;
        margin: 0;

        .el-tabs__nav {
          border-radius: 0;
          border: none;

          .el-tabs__item {
            height: 36px;
            display: flex;
            align-items: center;
            gap: 6px;
            border-bottom: none;

            &.is-disabled {
              > .add {
                position: absolute;
                left: 0;
                top: 0;
                width: 100%;
                height: 100%;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                pointer-events: all;
              }
            }

            > * {
              margin: 0;
            }
          }
        }
      }

      > .el-tabs__content {
        flex: 1;
        min-height: 0;

        > .el-tab-pane {
          position: relative;
          height: 100%;
        }
      }
    }

    > .close {
      position: absolute;
      right: 8px;
      top: 8px;
      color: var(--el-text-color-regular);
      cursor: pointer;

      &:hover {
        color: var(--el-color-primary);
      }
    }
  }
}
</style>
