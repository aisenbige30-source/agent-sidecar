// Real Pi, empty test profile and a loopback-only model stub.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  cp = require('node:child_process'),
  crypto = require('node:crypto'),
  assert = require('node:assert/strict')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-offline-'))
const file = (f) => path.join(tmp, f)
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function until(test) {
  for (let i = 0; i < 180; i++) {
    const r = await test()
    if (r) return r
    await pause(150)
  }
  throw Error('Timed out: ' + test.toString())
}
const alive = (pid) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
let server, worker, api, browser, page
async function main() {
  const port = await new Promise((resolve) => {
    const s = require('node:net')
      .createServer()
      .listen(0, '127.0.0.1', () => {
        const n = s.address().port
        s.close(() => resolve(n))
      })
  })
  for (const f of [
    'panel.js',
    'panel.html',
    'cli.cjs',
    'collab.cjs',
    'board.cjs',
    'directory.cjs',
    'events.cjs',
    'worker.cjs',
    'guard.cjs',
    'Job.cs',
    'vault.cjs',
  ]) {
    let s = fs.readFileSync(path.join(__dirname, f), 'utf8')

    fs.writeFileSync(file(f), s)
  }

  fs.writeFileSync(file('AGENTS.md'), 'project-native-probe')
  const history = []
  api = require('http').createServer((req, res) => {
    let body = ''
    req.on('data', (s) => (body += s))
    req.on('end', () => {
      const b = JSON.parse(body)
      history.push(b)
      console.log(
        'local request',
        history.length,
        b.messages.map((m) => m.role),
        b.tools?.map((t) => t.function.name),
      )
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      const chunk = {
        id: 'x',
        object: 'chat.completion.chunk',
        created: 1,
        model: b.model,
        choices: [
          {
            index: 0,
            delta: { role: 'assistant', content: 'OK-' + history.length + 'x'.repeat(2500) },
            finish_reason: 'stop',
          },
        ],
      }
      if (history.length === 3) {
        chunk.choices = [
          {
            index: 0,
            delta: {
              role: 'assistant',
              tool_calls: [
                {
                  index: 0,
                  id: 'call_test',
                  type: 'function',
                  function: {
                    name: 'bash',
                    arguments: JSON.stringify({
                      command:
                        'printf "console.log(123)" > native-probe.js && node native-probe.js && ' +
                        (process.env.CC_TEST_NETWORK === '1'
                          ? 'curl -fsSI --max-time 8 https://github.com/ >/dev/null && '
                          : '') +
                        'printf verification-ok',
                    }),
                  },
                },
              ],
            },
            finish_reason: 'tool_calls',
          },
        ]
      }
      setTimeout(
        () => res.end('data: ' + JSON.stringify(chunk) + '\n\ndata: [DONE]\n\n'),
        history.length === 1 ? (page ? 5000 : 2400) : 150,
      )
    })
  })
  await new Promise((r) => api.listen(0, '127.0.0.1', r))
  fs.writeFileSync(
    file('providers.cjs'),
    "module.exports={rules:{flash:1},resolve:()=>({id:'deepseek-flash',url:'http://127.0.0.1:" +
      api.address().port +
      "/v1',m:{},d:{apiKey:'fake-key',api:'openai-completions'},contextWindow:300000})}",
  )
  process.env.SIDECAR_PORT = String(port)
  process.env.CODEX_HOME = file('empty-codex')
  const env = {
    ...process.env,
    PI_CODING_AGENT_DIR: file('empty-pi'),
    USERPROFILE: tmp,
    HOME: tmp,
    CODEX_THREAD_ID: crypto.randomUUID(),
    SIDECAR_PI_CLI: require('./cli.cjs').locate('pi'),
  }
  const board = require(file('board.cjs')),
    vault = require(file('vault.cjs'))
  const { scope, dir, url } = board.binding(env),
    origin = new URL(url).origin
  const opt = { env, cwd: tmp, windowsHide: true }
  const headers = { 'X-Agent-View': scope, Origin: origin }
  const post = async (route) =>
    assert.equal((await fetch(url + route, { method: 'POST', headers })).status, 200)
  const list = async () => (await (await fetch(url + 'tasks', { headers })).json()).tasks
  server = cp.spawn(process.execPath, ['--no-warnings', file('board.cjs'), 'serve'], {
    ...opt,
    stdio: 'ignore',
  })
  await until(() => fetch(origin + '/ping').catch(() => false))
  assert.throws(() => board.binding({}))
  assert.notEqual(scope, board.binding({ CODEX_THREAD_ID: crypto.randomUUID() }).scope)
  const start = (task) => {
    worker = cp.spawn(process.execPath, [file('worker.cjs'), 'flash', 'native', task], opt)
    let stdout = '',
      stderr = ''
    worker.stderr.pipe(process.stderr)
    worker.stdout.on('data', (s) => (stdout += s))
    worker.stderr.on('data', (s) => (stderr += s))
    return new Promise((resolve) => worker.on('exit', (code) => resolve({ code, stdout, stderr })))
  }

  if (process.env.CC_TEST_PLAYWRIGHT) {
    browser = await require(process.env.CC_TEST_PLAYWRIGHT).chromium.launch({
      executablePath: process.env.CC_TEST_CHROME,
      headless: true,
    })
    page = await browser.newPage({ viewport: { width: 430, height: 840 } })
    page.setDefaultTimeout(10000)
    page.on('pageerror', (e) => console.error(e.message))
  }
  const team = require(file('collab.cjs'))
  const cwd = process.cwd()
  process.chdir(tmp)
  const held = await team.writeTurn(
    () => false,
    () => {},
  )
  process.chdir(cwd)
  fs.mkdirSync(dir, { recursive: true })
  const run = start('first task')
  await until(async () => (await list()).some((t) => t.waiting))
  assert.equal(history.length, 0)
  if (page) {
    await page.goto(url)
    await page.click('button.item')
    await page.waitForSelector('#instruction')
  }
  held.close()
  console.log('PASS competing writer queued until release')
  await until(() => history.length)
  const [t] = await list()
  const command = async (a, body) => {
    if (page) {
      await page.waitForSelector(
        '#sendInstruction:text-is("' + (a === 'resume' ? '继续任务' : '追加指令') + '")',
      )
      await page.fill('#instruction', body)
      await page.click('#sendInstruction')
      await page.waitForFunction(() => document.querySelector('#instruction').value === '')
      return
    }
    const r = await fetch(url + a + '/' + t.id, { method: 'POST', headers, body })
    assert.equal(r.status, 200, await r.text())
  }
  await command('steer', 'added instructions')
  const result = await run
  assert.equal(result.code, 0, result.stderr)
  assert(result.stdout.length > 2400)
  assert(JSON.stringify(history[0].messages).includes('project-native-probe'), 'project context missing')
  for (const name of ['read', 'write', 'edit', 'powershell', 'find', 'grep', 'ls'])
    assert(
      history[0].tools.some((t) => t.function.name === name),
      name,
    )
  assert(history[0].tools.some((t) => t.function.name === 'bash'))
  assert(history.some((b) => JSON.stringify(b.messages).includes('added instructions')))
  assert((await list())[0].resumable)
  const n = history.length
  await command('resume', 'resume original')
  await until(async () => (await list())[0]?.end)
  assert(history.length > n)
  const msgs = JSON.stringify(history.at(-1).messages)
  assert(fs.readFileSync(file('native-probe.js'), 'utf8').includes('123'))
  assert(
    msgs.includes('verification-ok') &&
      history
        .at(-1)
        .messages.some((m) => m.role === 'tool' && JSON.stringify(m.content).includes('verification-ok')),
    'command did not run',
  )
  for (const text of ['first task', 'added instructions', 'resume original', 'OK-1'])
    assert(msgs.includes(text), text)
  console.log('PASS real Pi RPC, edit tools, live steer, full stdout, encrypted session resume')
  if (page) {
    await page.waitForSelector('.summary')
    console.log('PASS browser steer and resume')
  }
  await post('clear')
  assert(!fs.existsSync(path.join(dir, t.id + '.ctx')))
}
main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(async () => {
    if (worker && worker.exitCode === null) worker.kill()
    await browser?.close()
    api?.close()
    if (server) server.kill()
    await pause(300)
    if (path.dirname(tmp) === os.tmpdir() && path.basename(tmp).startsWith('cc-offline-'))
      fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
  })
