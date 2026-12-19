const fs = require('node:fs'),
  path = require('node:path'),
  http = require('node:http'),
  cp = require('node:child_process'),
  crypto = require('node:crypto')
const port = Number(process.env.SIDECAR_PORT || 48763)
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid SIDECAR_PORT')
const host = '127.0.0.1:' + port,
  origin = 'http://' + host,
  root = path.join(__dirname, 'runs')
fs.mkdirSync(root, { recursive: true })
const team = require('./collab.cjs')
const resuming = new Set()
async function instruct(req, dir, scope, id, action) {
  let body = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    body += chunk
    if (body.length > 16000) throw Error('指令过长')
  }
  const message = body.trim()
  if (!message) throw Error('请输入指令')
  const t = tasks(scope).find((t) => t.id === id)
  if (!t?.interactive) throw Error('当前任务不支持追加')
  const ctx = team.context(dir, id, scope)
  if (binding({ CODEX_THREAD_ID: ctx.thread }).scope !== scope) throw Error('对话不匹配')
  if (action === 'steer' && !t.end) return team.steer(ctx, message)
  if (action !== 'resume' || !t.end || !t.resumable || resuming.has(id)) throw Error('任务状态有变化，请刷新')
  resuming.add(id)
  try {
    await new Promise((resolve, reject) => {
      const worker = cp.spawn(
        process.execPath,
        ['--no-warnings', path.join(__dirname, 'worker.cjs'), 'resume', id],
        {
          cwd: ctx.cwd,
          env: { ...process.env, CODEX_THREAD_ID: ctx.thread },
          windowsHide: true,
          stdio: ['pipe', 'ignore', 'pipe', 'ipc'],
        },
      )
      worker.stdin.on('error', () => {})
      worker.stdin.end(message)
      let err = ''
      worker.stderr.setEncoding('utf8')
      worker.stderr.on('data', (s) => (err = (err + s).slice(-300)))
      worker.once('message', (m) => {
        if (m.ready) resolve()
      })
      worker.once('error', () => reject(Error('原项目目录或启动程序不可用')))
      worker.once('exit', () =>
        reject(
          Error(err.includes('3 个外部任务') ? '并发已满，请稍后再试' : '无法续接，请检查原项目和模型配置'),
        ),
      )
    })
  } finally {
    resuming.delete(id)
  }
}
const directory = require('./directory.cjs')
const vault = require('./vault.cjs'),
  { job } = require('./guard.cjs')
const version =
    'agent-panel-hub-6-' +
    crypto
      .createHash('sha256')
      .update(__dirname.toLowerCase())
      .update(
        ['board.cjs', 'directory.cjs', 'vault.cjs', 'guard.cjs', 'collab.cjs']
          .map((f) => fs.readFileSync(path.join(__dirname, f)))
          .join(''),
      )
      .digest('hex')
      .slice(0, 12),
  scopePattern = /^[a-f0-9]{32}$/
function binding(env = process.env) {
  const thread = env.CODEX_THREAD_ID?.trim()
  if (!thread || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(thread))
    throw Error('未获取有效的 Codex 对话 ID。请从当前 Codex 对话启动，未使用公共记录。')
  const scope = crypto
    .createHash('sha256')
    .update('cc-worker-thread-v3:' + thread.toLowerCase())
    .digest('hex')
    .slice(0, 32)
  return { scope, dir: path.join(root, scope), url: origin + '/c/' + scope + '/' }
}
function tasks(scope) {
  if (!scopePattern.test(scope)) return []
  const dir = path.join(root, scope),
    all = []
  if (!fs.existsSync(dir) || !fs.lstatSync(dir).isDirectory()) return []
  for (const f of fs.readdirSync(dir).filter((f) => /^[a-f0-9-]{36}\.json$/.test(f))) {
    try {
      const file = path.join(dir, f)
      const st = fs.lstatSync(file)
      if (!st.isFile()) continue
      const rev = st.mtimeMs + '-' + st.size
      const t = { ...vault.read(file, rev), rev }
      if (t.scope !== scope || t.id + '.json' !== f) continue
      if (!t.end && Date.now() - t.beat > 20000) {
        t.status = 'lost'
        t.end = t.beat
        if (t.guardPid)
          try {
            process.kill(t.guardPid, 0)
            t.end = 0
          } catch {}
      }
      if (t.end && Date.now() - t.end > 30 * 86400000) {
        directory.record(dir, t)
        fs.rmSync(path.join(dir, t.id + '.ctx'), { force: true })
        fs.unlinkSync(file)
        vault.forget(file)
        continue
      }
      all.push(t)
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
    }
  }
  return all.sort((a, b) => Number(!!a.end) - Number(!!b.end) || b.start - a.start)
}
async function ensure(service = false) {
  const current = service ? { dir: root, url: origin } : binding()
  fs.mkdirSync(current.dir, { recursive: true })
  if (!fs.lstatSync(current.dir).isDirectory()) throw Error('记录目录无效')
  const ready = async () => {
    try {
      return (
        (await (
          await fetch(origin + '/ping', { signal: AbortSignal.timeout(600), redirect: 'error' })
        ).text()) === version
      )
    } catch {
      return false
    }
  }
  if (!(await ready())) {
    let previous = ''
    try {
      previous = await (
        await fetch(origin + '/ping', { signal: AbortSignal.timeout(3000), redirect: 'error' })
      ).text()
    } catch {}
    if (previous === version) return current.url
    if (previous)
      throw Error(
        'Port ' + port + ' is in use. Set SIDECAR_PORT to an unused port. No processes were stopped.',
      )
    const p = cp.spawn(process.execPath, [__filename, 'serve'], {
      windowsHide: true,
      detached: true,
      stdio: 'ignore',
      cwd: __dirname,
    })
    p.unref()
    for (let i = 0; i < 70; i++) {
      await new Promise((r) => setTimeout(r, 110))
      if (await ready()) return current.url
    }
    throw Error('看板无法启动，未关闭未知进程。请设置其他 SIDECAR_PORT，或检查 .records.dpapi 是否可用')
  }
  return current.url
}
module.exports = { ensure, binding, tasks }
if (require.main === module) {
  if (process.argv[2] !== 'serve') {
    ensure(process.argv[2] === '--startup')
      .then((url) => console.log(process.argv[2] === '--home' ? origin + '/conversations/' : url))
      .catch((e) => {
        console.error(e.message)
        process.exitCode = 1
      })
    return
  }
  vault.load()
  const server = http.createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    )
    function send(code, body = '', type = 'text/plain') {
      res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' })
      res.end(body)
    }
    try {
      if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origin)) return send(403)
      if (req.url === '/ping') return send(200, version)
      if (req.url === '/')
        return send(
          200,
          '<meta charset="utf-8"><title>子智能体</title><body style="color-scheme:light dark;background:Canvas;color:CanvasText;font:14px system-ui;padding:24px"><a href="/conversations/">打开外部智能体主对话首页</a></body>',
          'text/html',
        )
      if (req.method === 'GET' && (req.url === '/conversations/' || req.url === '/conversations/?return'))
        return send(200, fs.readFileSync(path.join(__dirname, 'home.html')), 'text/html')
      if (req.method === 'GET' && req.url === '/conversations/home.js')
        return send(200, fs.readFileSync(path.join(__dirname, 'home.js')), 'text/javascript')
      if (req.method === 'GET' && req.url === '/conversations/index') {
        if (
          req.headers['x-agent-view'] !== 'directory-v1' ||
          (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
        )
          return send(403)

        return send(
          200,
          JSON.stringify(
            directory.catalog(
              root,
              tasks,
              decodeURIComponent(req.headers['x-agent-search'] || '').slice(0, 200),
            ),
          ),
          'application/json',
        )
      }
      const match = req.url.match(/^\/c\/([0-9a-f]{32})\/(.*)$/)
      if (!match) return send(404)
      const [, scope, route] = match,
        dir = path.join(root, scope)
      if (!fs.existsSync(dir) || !fs.lstatSync(dir).isDirectory()) return send(404)
      if (req.method === 'GET' && route === '')
        return send(200, fs.readFileSync(path.join(__dirname, 'panel.html')), 'text/html')
      if (req.method === 'GET' && route === 'panel.js')
        return send(200, fs.readFileSync(path.join(__dirname, 'panel.js')), 'text/javascript')
      if (
        req.headers['x-agent-view'] !== scope ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
      )
        return send(403)

      if (route === 'tasks' && req.method === 'GET') {
        const name = directory.threads([scope]).get(scope)?.name
        const list = directory.history(root, scope, tasks(scope))
        const tag =
          '"' +
          crypto
            .createHash('sha256')
            .update(JSON.stringify([name, list.map((t) => [t.id, t.rev, t.status, t.end])]))
            .digest('hex') +
          '"'
        res.setHeader('ETag', tag)
        if (req.headers['if-none-match'] === tag) return send(304)
        const delta = req.headers['x-agent-delta'] === '1'
        return send(
          200,
          JSON.stringify({
            scope,
            name,
            tasks: list.map((t) =>
              delta && t.end && !t.compact ? { id: t.id, scope, rev: t.rev, status: t.status, ref: true } : t,
            ),
          }),
          'application/json',
        )
      }
      if (req.method === 'POST' && req.headers.origin === origin) {
        const command = route.match(/^(steer|resume)\/([a-f0-9-]{36})$/)
        if (command) {
          if (
            req.headers['content-type'] !== 'text/plain;charset=UTF-8' &&
            req.headers['content-type'] !== 'text/plain'
          )
            return send(415)
          instruct(req, dir, scope, command[2], command[1]).then(
            () => send(200),
            (e) => send(409, e.message),
          )
          return
        }
        const m = route.match(/^stop\/([a-f0-9-]{36})$/)
        const task = m && tasks(scope).find((t) => !t.end && t.id === m[1])
        if (task) {
          fs.writeFileSync(path.join(dir, task.id + '.stop'), '')
          if (task.status === 'lost' && task.guardPid && job(task.id, true) !== 'True') return send(409)
          return send(200)
        }
        if (route === 'clear') {
          for (let t of directory.history(root, scope, tasks(scope)))
            if (t.end && !resuming.has(t.id)) {
              vault.forget(path.join(dir, t.id + '.json'))
              for (let ext of ['.json', '.meta', '.stop', '.ctx'])
                fs.rmSync(path.join(dir, t.id + ext), { force: true })
            }
          return send(200)
        }
      }
      send(404)
    } catch {
      send(500)
    }
  })
  server.on('error', () => process.exit(1))
  server.listen(port, '127.0.0.1')
  function sweep() {
    for (const s of fs.readdirSync(root).filter((n) => scopePattern.test(n))) {
      try {
        tasks(s)
        directory.history(root, s, [])
      } catch (e) {
        console.error('无法读取历史记录', e.code || e.name)
      }
    }
  }
  sweep()
  setInterval(sweep, 3600000)
}
