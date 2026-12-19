const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  cp = require('node:child_process')
const { tracker, cut } = require('./events.cjs'),
  { ensure, binding } = require('./board.cjs')
let [alias, mode, ...args] = process.argv.slice(2)
const providers = require('./providers.cjs'),
  guard = require('./guard.cjs'),
  vault = require('./vault.cjs')
const { locate } = require('./cli.cjs')
const team = require('./collab.cjs'),
  crypto = require('node:crypto')
let temp
// Keep the per-task model & session private, but discover the user's installed Pi resources.
function nativeResources() {
  const home = path.resolve(process.env.PI_CODING_AGENT_DIR || path.join(os.homedir(), '.pi', 'agent'))
  for (const name of [
    'extensions',
    'skills',
    'prompts',
    'themes',
    'npm',
    'git',
    'bin',
    'mcp',
    'node_modules',
  ]) {
    const src = path.join(home, name)
    if (fs.existsSync(src) && fs.statSync(src).isDirectory())
      fs.symlinkSync(src, path.join(temp, name), 'junction')
  }
  for (const name of [
    'AGENTS.md',
    'CLAUDE.md',
    'SYSTEM.md',
    'APPEND_SYSTEM.md',
    'mcp.json',
    'keybindings.json',
  ]) {
    const src = path.join(home, name)
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(temp, name))
  }
  const file = path.join(home, 'settings.json')
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) : {}
}
async function run() {
  const action = alias
  let ctx, prev
  if (['resume', 'steer', 'result'].includes(action)) {
    const { scope, dir } = binding(),
      id = mode
    if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('任务编号无效')
    const file = path.join(dir, id + '.json')
    if (action === 'result') {
      const t = vault.read(file)
      if (t.scope !== scope || t.id !== id || !t.end) throw Error('结果不可用')
      console.log(t.reply || t.action)
      return
    }
    ctx = team.context(dir, id, scope)
    if (action === 'steer')
      return team
        .steer(ctx, args.join(' ') || fs.readFileSync(0, 'utf8'))
        .then(() => console.log('指令已接收'))
    if (!(await team.lock('resume-' + id))) throw Error('该任务正在续接')
    prev = vault.read(file)
    if (
      !prev.end ||
      prev.scope !== scope ||
      !ctx.session ||
      prev.id !== id ||
      ctx.cwd !== fs.realpathSync.native(process.cwd())
    )
      throw Error('请在原项目目录续接已结束的任务')
    alias = ctx.alias
    mode = prev.mode
  }
  const pi = Object.hasOwn(providers.rules, alias)
  if (pi && mode === 'native') mode = 'edit'
  if (pi && !mode) mode = 'read'
  if ((!pi && !['codex', 'claude'].includes(alias)) || !['read', 'edit', 'test', 'check'].includes(mode))
    throw Error('Use flash|pro|m4 read|native <task> or claude|codex read|edit <task>')
  const task =
    mode === 'test'
      ? 'Reply only OK.'
      : mode === 'check'
        ? 'check'
        : args.join(' ') || fs.readFileSync(0, 'utf8').trim()
  if (!task.trim()) throw Error('请提供任务说明')
  const prompt = /^\s*[-@]/.test(task) ? '任务说明\n' + task : task
  const commands = mode === 'edit'
  const minutes = Number(process.env.CC_TIMEOUT_MINUTES ?? 0)
  if (!Number.isFinite(minutes) || minutes < 0) throw Error('CC_TIMEOUT_MINUTES 必须为非负数字')
  const timeout = mode === 'test' ? 60000 : minutes * 60000
  const edit = mode === 'edit',
    env = { ...process.env }
  let session,
    exe,
    flags,
    secret,
    model = '默认配置',
    engine
  if (pi) {
    const { id, url, m, d, contextWindow, cost } = providers.resolve(alias)
    // Pi clamps generation to remaining physical context. Keep the earlier history threshold independently.
    const physicalWindow = 1000000,
      maxTokens = alias === 'm4' ? 262144 : 393216
    engine = 'Pi'
    model = id
    secret = d.apiKey
    temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-worker-'))
    session = path.join(temp, 'conversation.jsonl')
    if (ctx) {
      if (ctx.model !== model) throw Error('原模型已更改，请检查供应商配置')
      fs.writeFileSync(session, ctx.session)
    }
    const write = (file, obj) => fs.writeFileSync(path.join(temp, file), JSON.stringify(obj))
    write('models.json', {
      providers: {
        official: {
          api: d.api,
          baseUrl: url,
          apiKey: '$WORKER_TOKEN',
          models: [
            {
              id,
              name: id,
              reasoning: true,
              input: ['text'],
              thinkingLevelMap: m.thinkingLevelMap,
              contextWindow: physicalWindow,
              cost,
              maxTokens,
            },
          ],
        },
      },
    })
    const user = edit ? nativeResources() : {}
    const bash = 'C:/Program Files/Git/bin/bash.exe'
    write('settings.json', {
      ...user,
      compaction: {
        enabled: true,
        reserveTokens: physicalWindow - contextWindow + 16384,
        keepRecentTokens: Math.min(20000, Math.floor(contextWindow / 4)),
      },
      retry: { enabled: true, maxRetries: 3, baseDelayMs: 2000, maxDelayMs: 30000 },
      shellPath: commands ? user.shellPath || (fs.existsSync(bash) ? bash : undefined) : undefined,
    })
    Object.assign(env, { PI_CODING_AGENT_DIR: temp, WORKER_TOKEN: secret, PI_SKIP_VERSION_CHECK: '1' })
    exe = process.execPath
    flags = [locate('pi'), '--session', session]
    if (edit) flags.push('--approve')
    else
      flags.push(
        '--no-mcp',
        '--no-extensions',
        '--no-skills',
        '--no-prompt-templates',
        '--no-themes',
        '--no-context-files',
        '--no-approve',
      )
    if (mode === 'check') {
      const r = cp.spawnSync(exe, [...flags, '--list-models', id], { env, stdio: 'inherit' })
      process.exitCode = r.status ?? 1
      return
    }
    if (mode !== 'test')
      flags.push(
        '--append-system-prompt',
        'For multi-step work, briefly report observable progress in the user language at major milestones. End with findings, file changes, checks and outstanding items as applicable. Respect requested output formats. Never expose secrets or private reasoning.',
      )
    flags.push(
      '--thinking',
      alias === 'm4' ? 'xhigh' : 'high',
      '--mode',
      'rpc',
      '--provider',
      'official',
      '--model',
      id,
      ...(mode === 'test' ? ['--no-tools'] : ['--tools', edit ? '*' : 'read,grep,find,ls']),
    )
  } else if (alias === 'claude') {
    engine = 'Claude Code'
    exe = locate('claude')
    const tools = 'Read,Glob,Grep' + (edit ? ',Edit,Write' : '') + (commands ? ',Bash' : '')
    flags = [
      '-p',
      '--verbose',
      '--include-partial-messages',
      '--output-format',
      'stream-json',
      '--strict-mcp-config',
      '--no-session-persistence',
      '--tools',
      tools,
      '--allowedTools',
      tools,
      '--permission-mode',
      'dontAsk',
      '--',
      prompt,
    ]
  } else {
    engine = 'Codex CLI'
    exe = cp.execFileSync('where.exe', ['codex.exe'], { encoding: 'utf8', cwd: __dirname }).split(/\r?\n/)[0]
    flags = [
      'exec',
      '--json',
      '--no-subagents',
      '--ephemeral',
      '--skip-git-repo-check',
      '--sandbox',
      edit ? 'workspace-write' : 'read-only',
      '--',
      prompt,
    ]
  }
  if (mode === 'check') {
    cp.execFileSync(exe, ['--version'], { stdio: 'inherit' })
    return
  }
  const { scope, dir } = binding()
  const url = await ensure()
  await guard.slot()
  vault.load()
  const id = prev?.id || crypto.randomUUID(),
    file = path.join(dir, id + '.json'),
    stop = path.join(dir, id + '.stop')
  const parents = new Set([process.ppid, Number(guard.job(id))].filter(Boolean))
  const t = {
    ...prev,
    id,
    scope,
    nativePi: pi && edit,
    guardPid: process.pid,
    commands: commands || alias === 'codex',
    project: cut(process.env.AGENT_PROJECT || path.basename(process.cwd())),
    engine,
    model,
    mode,
    title: prev?.title || cut(process.env.AGENT_TITLE || task, 120),
    start: Date.now(),
    events: prev?.events || [],
    files: prev?.files || [],
    turns: prev?.turns || 0,
    calls: prev?.calls || 0,
    status: 'run',
    end: 0,
    preview: '',
    reply: '',
    registered: false,
    interactive: pi && mode !== 'test',
    round: (prev?.round || 0) + 1,
  }
  const x = tracker(t, secret)
  t.title = x.safe(t.title, 120)
  t.prompt = prev?.prompt || x.safe(task, Infinity)
  let dirty = true
  function save() {
    dirty = false
    t.beat = Date.now()
    vault.write(file, t)
    if (t.end || !t.registered) {
      try {
        const h = require('./directory.cjs')
        if (h.external(t)) {
          h.record(dir, t)
          t.registered = true
        }
      } catch {}
    }
  }
  const contextFile = path.join(dir, id + '.ctx')
  let control,
    p,
    buf = '',
    err = '',
    reason = '',
    stopping = false
  if (pi) {
    ctx = {
      ...ctx,
      id,
      scope,
      alias,
      model,
      cwd: fs.realpathSync.native(process.cwd()),
      thread: process.env.CODEX_THREAD_ID,
      channel: crypto.randomUUID(),
    }
    control = await team.control(ctx, t, x, save)
    vault.write(contextFile, ctx)
  }
  if (prev) {
    for (const e of t.events) if (e.final) e.final = false
    x.log('继续任务 · 第 ' + t.round + ' 轮', task, 'instruction')
  } else x.log('启动任务')
  save()
  console.error('Agent 看板 ' + url + '  · ' + t.title + ' · ' + id)
  process.send?.({ ready: true })
  function cancel(why) {
    if (stopping) return
    if (!p) {
      reason = why
      stopping = true
      return
    }
    if (p.exitCode !== null || !p.pid) return
    stopping = true
    reason = why
    x.log('正在停止')
    cp.execFile(
      path.join(process.env.SystemRoot, 'System32/taskkill.exe'),
      ['/PID', String(p.pid), '/T', '/F'],
      { windowsHide: true },
      (error) => {
        if (error && p.exitCode === null) p.kill()
      },
    )
  }
  const timer = setInterval(() => {
    for (const pid of parents)
      try {
        process.kill(pid, 0)
      } catch (e) {
        if (e.code === 'ESRCH') cancel('启动进程已退出')
      }
    if (fs.existsSync(stop)) cancel('用户已停止')
    if (timeout && Date.now() - t.start > timeout) cancel('超时停止')
    if (dirty || Date.now() - t.beat > 5000) save()
  }, 600)
  process.on('SIGINT', () => cancel('已取消'))
  process.on('SIGTERM', () => cancel('已取消'))
  if (edit) {
    const turn = await team.writeTurn(
      () => stopping,
      () => {
        t.waiting = true
        x.log('等待同项目的编辑任务释放写入权')
        save()
      },
    )
    t.waiting = false
    if (!turn) {
      clearInterval(timer)
      control?.close()
      t.status = 'stop'
      t.end = Date.now()
      x.log(reason)
      save()
      fs.rmSync(stop, { force: true })
      process.exitCode = 1
      return
    }
    x.log('已获得项目写入权')
    save()
  }
  p = cp.spawn(exe, flags, { env, windowsHide: true, stdio: [pi ? 'pipe' : 'ignore', 'pipe', 'pipe'] })
  control?.begin(p, prompt)
  p.stdout.setEncoding('utf8')
  p.stderr.setEncoding('utf8')
  p.stderr.on('data', (s) => (err = (err + s).slice(-2000)))
  function line(s) {
    if (!s.trim()) return
    dirty = true
    try {
      const e = JSON.parse(s)
      if (control) control.event(e, p)
      else x.event(e)
    } catch {
      x.log('收到无法解析的事件', '', 'error')
    }
  }
  p.stdout.on('data', (s) => {
    const lines = (buf + s).split('\n')
    buf = lines.pop()
    for (const l of lines) line(l)
  })
  p.on('error', (e) => x.fail(e.code))
  const code = await new Promise((resolve) => p.on('close', resolve))
  clearInterval(timer)
  line(buf)
  control?.close()
  if (pi && fs.existsSync(session)) {
    const data = fs.readFileSync(session, 'utf8')
    if (data.trim()) {
      ctx.session = data
      vault.write(contextFile, ctx)
      t.resumable = true
    }
  }
  if (reason) {
    t.status = 'stop'
    x.log(reason)
  } else if (code !== 0 || x.bad || !x.answer) {
    t.status = 'error'
    if (!x.bad) x.fail(err.trim().split('\n').pop() || '没有收到最终回复，退出码 ' + code)
  } else {
    t.status = 'done'
    x.log('任务完成')
  }
  x.settle()
  t.end = Date.now()
  save()
  fs.rmSync(stop, { force: true })
  if (t.status === 'done') console.log(x.safe(x.answer, Infinity))
  else {
    console.error(x.bad || reason)
    process.exitCode = 1
  }
}
run()
  .catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
  .finally(() => {
    if (temp) fs.rmSync(temp, { recursive: true, force: true })
  })
