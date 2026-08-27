const getType = require('./type')

const term = require('../router/term')

const router = {
  '/read': { run: require('../router/read'), type: 'file' },
  '/save': { run: require('../router/save') },
  '/del': { run: require('../router/del') },
  '/dir': { run: require('../router/dir') },
  '/type': { run: require('../router/type') },
  '/term/create': { run: term.create },
  '/term/input': { run: term.input },
  '/term/resize': { run: term.resize },
  '/term/poll': { run: term.poll },
  '/term/sync': { run: term.sync },
  '/term/close': { run: term.close },
  '/term/list': { run: term.list },
}

module.exports = async function exec(data) {
  const api = router[data.api]

  if (!api) {
    return { body: { code: 404, msg: '不存在的接口' } }
  }

  const result = await api.run(data)

  if (result.code === 200 && api.type === 'file') {
    return { type: getType(result.data.filename), body: result.data }
  } else {
    return { body: result }
  }
}
