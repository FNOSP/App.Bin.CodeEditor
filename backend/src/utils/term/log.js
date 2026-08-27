const fs = require('fs')

const { RUN_DIR, LOG_PATH } = require('./paths')

/**
 * 追加一行日志到 daemon.log。特意做成“打不开就算了”的静默失败，
 * 绝不能因为日志写不了而影响终端功能本身。
 */
module.exports = function log(tag, msg) {
  try {
    fs.mkdirSync(RUN_DIR, { recursive: true })
    fs.appendFileSync(LOG_PATH, `${new Date().toISOString()} [${tag}] ${msg}\n`)
  } catch {
    // 忽略：日志只是排查手段，不应该影响主流程
  }
}
