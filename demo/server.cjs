// Synthetic, in-memory playground. No import of board, worker, provider or vault.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')

function createDemo() {
  const now = Date.now()
  const groups = []
  function conversation(prefix, name, project) {
    const scope = prefix.padEnd(32, '0')
    const tasks = []
    groups.push({ scope, name, project, tasks })
    return (title, model, status, minutes, options = {}) => {
      const start = now - minutes * 60000
      const end = status === 'run' ? 0 : start + 86000
      const task = {
        title,
        prompt: title,
        project,
        engine: 'Pi',
        id: randomUUID(),
        scope,
        status,
        model,
        mode: 'read',
        start,
        end,
        beat: now,
        events: [],
        files: [],
        reply: '',
        preview: '',
        version: 3,
        interactive: true,
        resumable: !!end,
        action: '正在分析',
        round: 1,
        ...options,
      }
      task.calls = task.events.filter((e) => e.kind === 'tool').length
      task.events.forEach((e, i) => {
        e.time = start + 5000 + i * 11000
        if (e.ms) e.end = e.time + e.ms
      })
      tasks.push(task)
    }
  }
  const note = (detail) => ({ kind: 'message', detail })
  const step = (label, name, detail, ms, extra = {}) => ({
    kind: 'tool',
    label,
    name,
    detail,
    state: ms ? 'done' : 'run',
    ms,
    ...extra,
  })
  const flash = 'deepseek-flash',
    pro = 'deepseek-v4-pro',
    m4 = 'MiniMax-M4'
  const add = conversation('a72f19', '结账流程 · 修复重复提交', 'orbit-store')
  add('修复重试时重复创建订单的问题', pro, 'run', 3, {
    nativePi: true,
    commands: true,
    mode: 'edit',
    action: '正在执行回归测试',
    usage: { tokens: 14860 },
    prompt: '修复重复扣款风险，补上超时后重试的回归测试。保持现有接口不变。',
    events: [
      note('两次请求使用了不同的幂等键。我会把它移到重试循环外，让同一笔订单复用同一个键。'),
      step('读取', 'read', 'src/checkout.ts', 51, {
        output: 'export async function checkout(cart: Cart) { … }',
      }),
      step('搜索', 'grep', 'createOrder', 89, { output: 'src/checkout.ts\ntests/checkout.test.ts' }),
      step('编辑', 'edit', 'src/checkout.ts', 126, {
        file: 'src/checkout.ts',
        patch:
          '- return retry(() => createOrder(cart, uuid()))\n+ const key = uuid()\n+ return retry(() => createOrder(cart, key))',
      }),
      { kind: 'instruction', label: '已追加指令', detail: '也覆盖用户连续点击两次付款的情况。' },
      step('编辑', 'edit', 'tests/checkout.test.ts', 94, {
        file: 'tests/checkout.test.ts',
        patch:
          '+ it("reuses the order key on retry", retryCase)\n+ it("coalesces double clicks", doubleClickCase)',
      }),
      step('执行命令', 'bash', '命令内容已隐藏', 0),
    ],
    files: ['src/checkout.ts', 'tests/checkout.test.ts'],
  })
  add('检查支付接口的兼容性', m4, 'done', 5, {
    usage: { tokens: 6312 },
    events: [
      step('读取', 'read', 'src/api/orders.ts', 62),
      step('读取', 'read', 'src/api/schema.ts', 43),
      step('搜索', 'grep', 'Idempotency-Key', 107),
    ],
    reply:
      '接口保持兼容。请求体和返回值都没变。建议补测网络超时后重试时，第二个请求是否复用第一个请求的幂等键。',
  })
  add('定位失败用例，列出复现步骤', flash, 'done', 8, {
    usage: { tokens: 4280 },
    events: [step('搜索', 'grep', 'timeout', 68), step('读取', 'read', 'tests/checkout.test.ts', 46)],
    reply: '超时后第二次提交会创建新订单。将第一次响应延迟 5 秒即可复现。',
  })
  add('梳理结账页的调用链', flash, 'done', 12, {
    usage: { tokens: 3514 },
    events: [step('读取', 'read', 'src/cart.ts', 78)],
    reply: '从购物车沿 checkout → retry → createOrder 进入支付接口。',
  })
  conversation('b61e08', '文档站 · 搜索结果高亮', 'paper-docs')('校对搜索示例', m4, 'done', 48, {
    reply: '已核对三组示例，中文和日文搜索均有结果。',
  })
  conversation('ca3072', '移动端 · 离线同步', 'luna-mobile')('复查同步队列', flash, 'error', 105, {
    reply: '测试数据缺少离线样本。',
    action: '测试数据缺失',
  })
  conversation('d4108a', '日志工具 · 发布前检查', 'logbook')('整理更新说明', pro, 'done', 432, {
    reply: '本次改动包括日志分组、过滤与导出。',
  })
  function index(query) {
    return groups
      .filter((g) => g.tasks.length)
      .map(({ scope, name, project, tasks }) => {
        const hit =
          query &&
          tasks.find((t) =>
            JSON.stringify([t.title, t.prompt, t.reply, t.events]).toLowerCase().includes(query),
          )
        return {
          scope,
          name,
          projects: [project],
          models: [...new Set(tasks.map((t) => t.model))],
          total: tasks.length,
          available: tasks.length,
          active: tasks.filter((t) => !t.end).length,
          alert: tasks.filter((t) => t.end && t.status !== 'done').length,
          latest: Math.max(...tasks.map((t) => t.end || t.start)),
          hitId: hit?.id,
          hit: hit?.title || '',
        }
      })
  }
  const server = http.createServer(async (req, res) => {
    const origin = 'http://127.0.0.1:' + server.address().port
    const send = (status, body = '', type = 'text/plain') => {
      res.writeHead(status, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
      })
      res.end(body)
    }
    try {
      if (req.headers.host !== origin.slice(7) || (req.headers.origin && req.headers.origin !== origin))
        return send(403)
      const url = new URL(req.url, origin).pathname
      const json = (data) => send(200, JSON.stringify(data), 'application/json')
      const asset = (file) => {
        let data = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
        if (file.endsWith('.html'))
          data = data.replace(
            '<body>',
            '<body><div style="flex:none;padding:6px;text-align:center;font:12px system-ui;color:#a0ead7;background:#12352e">Agent Sidecar &nbsp; / &nbsp; DEMO · 模拟数据 · 仅本次演示有效</div>',
          )
        send(200, data, file.endsWith('.html') ? 'text/html' : 'text/javascript')
      }
      if (url === '/') {
        res.writeHead(302, { Location: '/conversations/' })
        return res.end()
      }
      if (url === '/conversations/') return asset('home.html')
      if (url === '/conversations/home.js') return asset('home.js')
      if (url === '/conversations/index')
        return json(index(decodeURIComponent(req.headers['x-agent-search'] || '').toLowerCase()))
      const [, scope, action, id] = url.match(/^\/c\/([0-9a-f]{32})\/([^/]*)(?:\/([0-9a-f-]{36}))?$/) || []
      const g = groups.find((item) => item.scope === scope)
      if (!g) return send(404)
      if (!action) return asset('panel.html')
      if (action === 'panel.js') return asset('panel.js')
      if (action === 'tasks')
        return json({
          scope,
          name: g.name,
          tasks: g.tasks.map((t) => ({
            ...t,
            beat: Date.now(),
            rev: String(t.events.length) + '-' + t.status,
          })),
        })
      if (req.method !== 'POST' || req.headers.origin !== origin || req.headers['x-agent-view'] !== scope)
        return send(403)
      if (action === 'clear') {
        g.tasks = g.tasks.filter((t) => !t.end)
        return send(200)
      }
      const t = g.tasks.find((item) => item.id === id)
      if (!t) return send(404)
      if (action === 'stop') {
        t.status = 'stop'
        t.end = Date.now()
        t.resumable = true
        return send(200)
      }
      if (!['steer', 'resume'].includes(action)) return send(404)
      let detail = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        detail += chunk
        if (detail.length > 16000) return send(413)
      }
      t.events.push({
        time: Date.now(),
        kind: 'instruction',
        label: action === 'steer' ? '已追加指令' : '继续任务',
        detail,
      })
      t.status = 'done'
      t.end = Date.now()
      t.resumable = true
      for (const e of t.events)
        if (e.state === 'run') {
          e.state = 'done'
          e.ms = 2300
        }
      t.reply = '演示完成。指令已记录在这次演示里。没有调用模型，也没有执行命令。'
      send(200)
    } catch {
      send(400)
    }
  })
  return server
}
module.exports = { createDemo }
if (require.main === module) {
  const server = createDemo()
  server.listen(0, '127.0.0.1', () =>
    console.log(
      'Agent Sidecar demo · sample data only\nhttp://127.0.0.1:' +
        server.address().port +
        '/conversations/\nCtrl+C to exit',
    ),
  )
}
