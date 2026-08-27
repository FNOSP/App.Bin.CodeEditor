const client = require('../utils/term/client')

// 创建一个新的终端会话
exports.create = async function ({ body }) {
  try {
    const result = await client.request({
      cmd: 'create',
      cols: body.cols,
      rows: body.rows,
      cwd: body.cwd,
      shell: body.shell,
    })

    return { code: 200, msg: '操作成功', data: { id: result.id, mode: result.mode } }
  } catch (err) {
    return { code: 500, msg: `创建终端失败: ${err.message}` }
  }
}

// 向终端写入用户输入（键盘输入 / 粘贴内容）
exports.input = async function ({ body }) {
  if (!body.id) {
    return { code: 400, msg: '缺少终端 ID' }
  }

  try {
    const result = await client.request({ cmd: 'input', id: body.id, data: body.data || '' })

    if (!result.ok) {
      return { code: 404, msg: result.msg || '终端不存在或已关闭' }
    }

    return { code: 200, msg: '操作成功', data: {} }
  } catch (err) {
    return { code: 500, msg: `发送指令失败: ${err.message}` }
  }
}

// 前端窗口大小变化时，同步终端的行列数
exports.resize = async function ({ body }) {
  if (!body.id) {
    return { code: 400, msg: '缺少终端 ID' }
  }

  try {
    const result = await client.request({ cmd: 'resize', id: body.id, cols: body.cols, rows: body.rows })

    if (!result.ok) {
      return { code: 404, msg: result.msg || '终端不存在或已关闭' }
    }

    return { code: 200, msg: '操作成功', data: {} }
  } catch (err) {
    return { code: 500, msg: `调整终端大小失败: ${err.message}` }
  }
}

// 拉取终端自上次拉取以来的新输出（长轮询）
exports.poll = async function ({ query }) {
  if (!query.id) {
    return { code: 400, msg: '缺少终端 ID' }
  }

  try {
    const result = await client.request({ cmd: 'poll', id: query.id, seq: query.seq }, { timeout: 12000 })

    if (!result.ok) {
      return { code: 404, msg: result.msg || '终端不存在或已关闭' }
    }

    return { code: 200, msg: '操作成功', data: result }
  } catch (err) {
    return { code: 500, msg: `读取终端输出失败: ${err.message}` }
  }
}

// 一次请求同时提交输入/窗口大小，并取回新输出，减少飞牛 CGI 往返
exports.sync = async function ({ body }) {
  if (!body.id) {
    return { code: 400, msg: '缺少终端 ID' }
  }

  try {
    const result = await client.request(
      {
        cmd: 'sync',
        id: body.id,
        seq: body.seq,
        data: body.data || '',
        cols: body.cols,
        rows: body.rows,
      },
      { timeout: 12000 },
    )

    if (!result.ok) {
      return { code: 404, msg: result.msg || '终端不存在或已关闭' }
    }

    return { code: 200, msg: '操作成功', data: result }
  } catch (err) {
    return { code: 500, msg: `同步终端失败: ${err.message}` }
  }
}

// 关闭并销毁终端会话
exports.close = async function ({ body }) {
  if (!body.id) {
    return { code: 400, msg: '缺少终端 ID' }
  }

  try {
    await client.request({ cmd: 'close', id: body.id })

    return { code: 200, msg: '操作成功', data: {} }
  } catch (err) {
    return { code: 500, msg: `关闭终端失败: ${err.message}` }
  }
}

// 列出当前仍然存活的终端会话（用于刷新页面后恢复终端标签页）
exports.list = async function () {
  try {
    const result = await client.request({ cmd: 'list' })

    return { code: 200, msg: '操作成功', data: result.list || [] }
  } catch (err) {
    return { code: 500, msg: `获取终端列表失败: ${err.message}` }
  }
}
