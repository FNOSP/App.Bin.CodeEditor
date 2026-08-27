import { reactive, ref } from 'vue'
import { defineStore } from 'pinia'
import { ElMessage } from 'element-plus'

import localStorage from '@/utils/localStorage'
import { termCreate, termClose, termList } from '@/utils/terminal'

import { useLikeStore } from '@/store/like'
import { useUserStore } from '@/store/user'

export interface TerminalTab {
  id: string
  title: string
  // 页面刷新后从服务端恢复的会话，用于前端做一点提示区分
  restored: boolean
}

interface StoreConfig {
  height: number
  visible: boolean
}

const key = 'terminal_v1'

const getDef = (): StoreConfig => ({ height: 260, visible: false })

export const useTerminalStore = defineStore('terminal', () => {
  const like = useLikeStore()
  const user = useUserStore()

  const cfg = ref(Object.assign({}, getDef(), localStorage.get<StoreConfig>(key)))

  const tabs = reactive<TerminalTab[]>([])
  const active = ref('')

  // 是否已经尝试过恢复刷新前遗留在服务端的终端会话
  const initialized = ref(false)

  const save = () => localStorage.set(key, cfg.value)

  const setHeight = (v: number) => {
    if (v < 120 || v > 800) {
      return
    }
    cfg.value.height = v
    save()
  }

  const setVisible = (v: boolean) => {
    cfg.value.visible = v
    save()
  }

  const toggle = async () => {
    if (!initialized.value) {
      await init()
    }

    const next = !cfg.value.visible
    setVisible(next)

    // 面板从关闭切到打开、且还没有任何终端时，自动开一个，体验上贴近 VS Code
    if (next && tabs.length === 0) {
      await add()
    }
  }

  // 打开面板前尝试把守护进程里仍然存活的终端（比如刷新页面前忘记关闭的）恢复成标签页
  const init = async () => {
    initialized.value = true

    try {
      const { data } = await termList()

      data
        .filter((i) => !i.exited)
        .forEach((i) => {
          tabs.push({ id: i.id, title: i.shell.split('/').pop() || 'shell', restored: true })
        })

      if (!active.value && tabs.length) {
        active.value = tabs[0]!.id
      }
    } catch {
      // 拿不到历史会话不影响后续新建终端，静默忽略即可
    }
  }

  const add = async () => {
    try {
      const { code, msg, data } = await termCreate({ cwd: like.cfg.folderActive || user.cfg.dir[0] })

      if (code !== 200 || !data?.id) {
        throw new Error(msg || '创建终端失败')
      }

      tabs.push({ id: data.id, title: `终端 ${tabs.length + 1}`, restored: false })
      active.value = data.id

      setVisible(true)
    } catch (err) {
      ElMessage.error(err instanceof Error ? err.message : '创建终端失败，请检查后端服务')
    }
  }

  const remove = async (id: string) => {
    const index = tabs.findIndex((i) => i.id === id)
    if (index === -1) {
      return
    }

    tabs.splice(index, 1)

    if (active.value === id) {
      active.value = tabs[index]?.id || tabs[tabs.length - 1]?.id || ''
    }

    termClose(id).catch(() => {
      // 关闭失败（比如已经退出）不影响前端移除标签页
    })
  }

  return { cfg, tabs, active, initialized, toggle, setHeight, setVisible, init, add, remove }
})
