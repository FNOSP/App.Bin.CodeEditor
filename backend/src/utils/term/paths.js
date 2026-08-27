const os = require('os')
const path = require('path')

// 由于生产环境以 CGI 方式运行（每次请求都是一个全新进程，进程退出后内存状态即丢失），
// 终端会话必须由一个独立的常驻后台进程（daemon）持有，各次 CGI 请求仅作为“客户端”
// 通过本地 Unix Domain Socket 与其通信。这里统一存放该 socket 的路径，避免多处硬编码。
//
// 注意：这里不能简单用 os.tmpdir()——部分 NAS/CGI 运行环境会给每一次请求分配独立的
// 临时目录（每次调用 TMPDIR 都不一样），如果这样，daemon 监听的 socket 路径和后续
// 请求去连接的路径就会对不上，导致“连不上就一直重新拉起、但永远连不上”。
// 生产环境下这里改用可执行文件自身所在目录（pkg 打包后是一个固定的安装路径，
// 例如 /var/apps/code.editor/target/server/api），把运行时数据放在它旁边，
// 这个路径在整个应用生命周期内是稳定不变的。开发环境（未经 pkg 打包）则仍使用
// os.tmpdir()，因为本地开发时不存在“每次请求独立沙箱目录”的问题。
const RUN_DIR = process.pkg
  ? path.join(path.dirname(process.execPath), 'runtime', 'term')
  : path.join(os.tmpdir(), 'code.editor-term')

module.exports = {
  RUN_DIR,
  SOCK_PATH: path.join(RUN_DIR, 'daemon.sock'),
  // 排查用的日志文件：daemon 和各次 CGI 客户端调用都会往这里追加记录，
  // 方便直接用代码编辑器本身打开查看，不需要登录 NAS 控制台。
  LOG_PATH: path.join(RUN_DIR, 'daemon.log'),
}
