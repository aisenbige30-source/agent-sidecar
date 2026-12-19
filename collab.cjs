const net = require('node:net'),
  fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto')
const vault = require('./vault.cjs')
const pipe = (name) =>
  '\\\\.\\pipe\\agent-sidecar-' +
  crypto.createHash('sha256').update(__dirname.toLowerCase()).digest('hex').slice(0, 16) +
  '-' +
  name
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
function listen(name, handler = (c) => c.destroy()) {
  const server = net.createServer(handler)
  return new Promise((ok, fail) => {
    server.once('error', fail)
    server.listen(pipe(name), () => {
      server.unref()
      ok(server)
    })
  })
}
function project() {
  const cwd = fs.realpathSync.native(process.cwd())
  let root = cwd
  for (let d = cwd; ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.git'))) {
      root = d
      break
    }
    if (d === path.dirname(d)) break
  }
  return crypto.createHash('sha256').update(root.toLowerCase()).digest('hex')
}
async function lock(name) {
  try {
    return await listen(name)
  } catch (e) {
    if (['EACCES', 'EADDRINUSE'].includes(e.code)) return null
    throw e
  }
}
async function writeTurn(cancel, waiting) {
  const name = 'write-' + project()
  let announced = false
  while (!cancel()) {
    const server = await lock(name)
    if (server) return server
    if (!announced) {
      waiting()
      announced = true
    }
    await pause(350)
  }
}
function context(dir, id, scope) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('任务编号无效')
  const ctx = vault.read(path.join(dir, id + '.ctx'))
  if (ctx.scope !== scope || ctx.id !== id) throw Error('会话不匹配')
  return ctx
}
function steer(ctx, message) {
  return new Promise((resolve, reject) => {
    const c = net.connect(pipe(ctx.channel))
    c.setTimeout(12000, () => c.destroy(Error('指令确认超时，请检查任务记录')))
    c.on('error', () => reject(Error('任务未就绪或已结束，请刷新')))
    c.on('connect', () => c.write(JSON.stringify({ message }) + '\n'))
    let buf = ''
    c.on('data', (s) => (buf += s))
    c.on('end', () => (buf === 'ok' ? resolve() : reject(Error('指令未确认，请查看任务记录'))))
  })
}
async function control(ctx, t, x, save) {
  let send = null,
    closing = false
  const dialogs = []
  function showDialog() {
    const q = dialogs[0]
    t.question = q
      ? x.safe(
          [
            q.title,
            q.message,
            q.placeholder,
            ...(q.options || []),
            q.method === 'confirm' ? '回复“是”或“否”' : '',
          ]
            .filter(Boolean)
            .join('\n'),
          4000,
        )
      : ''
    if (q) {
      x.log('等待你的回复', t.question)
      t.action = '等待你的回复'
    }
    save()
  }
  const pending = new Map()
  const server = await listen(ctx.channel, (c) => {
    c.on('error', () => {})
    c.setTimeout(15000, () => c.destroy())
    c.setEncoding('utf8')
    let buf = ''
    c.on('data', (s) => {
      buf += s
      if (buf.length > 65536) return c.destroy()
      if (!buf.includes('\n')) return
      c.pause()
      try {
        const message = JSON.parse(buf).message.trim()
        if (!message || message.length > 16000 || closing) return c.end('no')
        if (dialogs.length) {
          const q = dialogs[0],
            answer = { type: 'extension_ui_response', id: q.id }
          if (message === '/cancel') answer.cancelled = true
          else if (q.method === 'confirm') {
            if (!/^(是|否|yes|no)$/i.test(message)) return c.end('no')
            answer.confirmed = /^(是|yes)$/i.test(message)
          } else if (q.method === 'select') {
            answer.value = q.options.find((o) => o === message) || q.options[Number(message) - 1]
            if (!answer.value) return c.end('no')
          } else answer.value = message
          clearTimeout(q.timer)
          dialogs.shift()
          send(answer)
          x.log('已答复扩展')
          showDialog()
          return c.end('ok')
        }
        const id = crypto.randomUUID()
        pending.set(id, { message, c })
        if (send) send({ type: 'prompt', streamingBehavior: 'steer', message, id })
        else {
          x.log('排队时追加指令', message, 'instruction')
          save()
          c.end('ok')
        }
      } catch {
        c.end('no')
      }
    })
  })
  let finishTimer
  return {
    begin(child, prompt) {
      child.stdin.on('error', () => {})
      send = (msg) => child.stdin.write(JSON.stringify(msg) + '\n')
      const more = [...pending.values()].map((v) => v.message)
      pending.clear()
      send({ id: 'initial', type: 'prompt', message: [prompt, ...more].join('\n\n追加指令\n') })
    },
    event(e, child) {
      if (e.type === 'extension_ui_request') {
        if (['select', 'input', 'confirm', 'editor'].includes(e.method)) {
          dialogs.push(e)
          if (e.timeout > 0)
            e.timer = setTimeout(() => {
              const i = dialogs.indexOf(e)
              if (i < 0) return
              dialogs.splice(i, 1)
              showDialog()
            }, e.timeout)
          if (dialogs.length === 1) showDialog()
        } else if (e.method === 'notify') x.log('Pi 通知', e.message)
        return
      }
      if (e.type === 'response') {
        if (e.id === 'initial' && !e.success) {
          x.fail(e.error)
          closing = true
          child.stdin.end()
        }
        const req = pending.get(e.id)
        if (req) {
          pending.delete(e.id)
          x.log(
            e.success ? '已追加指令' : '追加失败',
            e.success ? req.message : e.error,
            e.success ? 'instruction' : 'error',
          )
          save()
          req.c.end(e.success ? 'ok' : 'no')
        }
        if (
          e.id === 'idle' &&
          e.success &&
          !pending.size &&
          !e.data.isStreaming &&
          !e.data.isCompacting &&
          !e.data.pendingMessageCount
        ) {
          closing = true
          child.stdin.end()
        }
        return
      }
      if (e.type === 'agent_settled' && !e.willRetry) {
        clearTimeout(finishTimer)
        finishTimer = setTimeout(() => {
          if (!closing) send({ type: 'get_state', id: 'idle' })
        }, 150)
      }
      x.event(e)
    },
    close() {
      for (const q of dialogs) clearTimeout(q.timer)
      t.question = ''
      closing = true
      clearTimeout(finishTimer)
      server.close()
      for (const { c } of pending.values()) c.end('no')
    },
  }
}
module.exports = { lock, writeTurn, context, steer, control }
