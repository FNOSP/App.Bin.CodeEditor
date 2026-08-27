const fs = require('fs')
const net = require('net')
const path = require('path')
const { spawn } = require('child_process')

const { RUN_DIR, SOCK_PATH } = require('./paths')
const log = require('./log')

const send = (payload, timeout) =>
  new Promise((resolve, reject) => {
    const socket = net.connect({ path: SOCK_PATH })

    let buf = ''
    let settled = false

    const finish = (err, data) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      socket.destroy()
      err ? reject(err) : resolve(data)
    }

    const timer = setTimeout(() => finish(new Error('终端服务响应超时')), timeout)

    socket.on('connect', () => socket.write(`${JSON.stringify(payload)}\n`))

    socket.on('data', (chunk) => {
      buf += chunk.toString('utf8')
      const idx = buf.indexOf('\n')
      if (idx === -1) return

      try {
        finish(null, JSON.parse(buf.slice(0, idx)))
      } catch (err) {
        finish(err)
      }
    })

    socket.on('error', (err) => finish(err))
    socket.on('close', () => finish(new Error('终端服务连接已断开')))
  })

const STDIO_LOG_PATH = path.join(RUN_DIR, 'daemon-stdio.log')

/**
 * 拉起守护进程。这里刻意不再用 stdio:'ignore'——如果子进程在写自己的
 * daemon.log 之前就崩溃或者被系统杀掉，'ignore' 会让我们什么线索都拿不到。
 * 改成把子进程自己的 stdout/stderr（包括 Node 运行时本身的报错、
 * 原生模块加载失败的堆栈等）重定向到一个文件，方便事后排查。
 */
const spawnDaemon = () => {
  fs.mkdirSync(RUN_DIR, { recursive: true })

  let outFd
  try {
    outFd = fs.openSync(STDIO_LOG_PATH, 'a')
  } catch (err) {
    log('client', `打开 daemon-stdio.log 失败: ${err.message}`)
  }

  const stdio = outFd !== undefined ? ['ignore', outFd, outFd] : 'ignore'

  // 生产环境（pkg 打包）：守护进程是单独打包出来的一个可执行文件（term-daemon），
  // 和主程序（api）放在同一目录下，裸调用即可，不需要任何参数或环境变量。
  //
  // 之前尝试过“复用主程序自身、靠命令行参数/环境变量区分模式”的方案，
  // 结果发现 pkg 打包出来的可执行文件在“被其他进程用特殊参数重新拉起自己”
  // 这件事上行为很不稳定：传参数会被它自己的启动引导代码（pkg/prelude/bootstrap.js）
  // 当成“要运行的外部脚本路径”去解析，传空参数又会导致它自己内部逻辑因为
  // 拿不到预期的 argv 而抛异常——这两种情况都是在我们自己的代码开始执行之前
  // 就已经崩溃了。为了彻底避开这个问题，改成把 daemon.js 单独编译成一个
  // 独立的可执行文件，运行时就是最基础、最没有歧义的“裸调用一个可执行文件”，
  // 不依赖任何 pkg 内部对 argv 的特殊处理逻辑。
  //
  // 开发环境（未经 pkg 打包）：process.execPath 是系统的 node 可执行文件，
  // 直接把 daemon.js 的真实磁盘路径当作脚本参数传进去即可，daemon.js 自身
  // 会在作为主模块被直接运行时自动启动（见文件末尾 require.main === module 判断）。
  const execPath = process.pkg ? path.join(path.dirname(process.execPath), 'term-daemon') : process.execPath
  const args = process.pkg ? [] : [path.join(__dirname, 'daemon.js')]

  log('client', `pid=${process.pid} 拉起守护进程: ${execPath} ${args.join(' ')} (pkg=${!!process.pkg})`)

  const child = spawn(execPath, args, { detached: true, stdio })

  child.on('error', (err) => log('client', `spawn 守护进程失败: ${err.message}`))
  child.on('exit', (code, signal) => log('client', `守护进程子进程退出: code=${code}, signal=${signal}`))

  child.unref()

  if (outFd !== undefined) {
    try {
      fs.closeSync(outFd)
    } catch {
      // 忽略：子进程已经拿到了自己的 fd 副本
    }
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * 向终端守护进程发送一条请求，如果守护进程尚未启动（或刚被回收），
 * 会自动拉起一个新的守护进程并重试。
 */
const request = async (payload, { timeout = 5000 } = {}) => {
  try {
    return await send(payload, timeout)
  } catch (firstErr) {
    log('client', `首次连接守护进程失败(${firstErr.message})，cmd=${payload.cmd}，尝试拉起并重试`)

    try {
      spawnDaemon()
    } catch (spawnErr) {
      log('client', `拉起守护进程失败: ${spawnErr.message}`)
    }

    // 给新启动的守护进程一点时间完成监听，期间做几次短间隔重试
    for (let i = 0; i < 15; i++) {
      await wait(200)
      try {
        const result = await send(payload, timeout)
        log('client', `第 ${i + 1} 次重试后连接成功，cmd=${payload.cmd}`)
        return result
      } catch {
        // 继续重试
      }
    }

    log('client', `重试 15 次后仍无法连接守护进程，cmd=${payload.cmd}，放弃`)
    throw new Error('终端服务启动失败，详情请查看 daemon-stdio.log / daemon.log')
  }
}

module.exports = { request }
