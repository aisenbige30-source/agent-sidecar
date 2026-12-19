// Offline checks. Only the copied runner sees a fake provider and a fake CLI.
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
let server, worker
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
  fs.writeFileSync(
    file('providers.cjs'),
    "module.exports={rules:{flash:1},resolve:()=>({id:'deepseek-flash',url:'http://127.0.0.1:1',m:{},d:{apiKey:'fake-key',api:'openai-completions'},contextWindow:300000})}",
  )
  fs.writeFileSync(
    file('fake.cjs'),
    `
 const send=v=>console.log(JSON.stringify(v))
 process.stdin.once('data',line=>{
 process.stdin.destroy();const {message}=JSON.parse(line)
 if(message.includes('wait')){
  require('fs').writeFileSync('pid',String(process.pid))
  setInterval(()=>{},1000)
 }else{
  if(!message.startsWith('任务说明'))process.exit(9)
  send({type:'tool_execution_start',toolCallId:'x',toolName:'bash',args:{command:'PRIVATE'}})
  send({type:'tool_execution_end',toolCallId:'x',result:{content:'PRIVATE'}})
  const msg=(stopReason,text)=>send({type:'message_end',message:{stopReason,role:'assistant',usage:{totalTokens:50,cost:{total:0.01}},content:[{type:'text',text}]}})
  msg('error','')
  send({type:'auto_retry_start'})
  send({type:'auto_retry_end',success:true})
  msg('stop','needle fake-key '+ 'a'.repeat(2400))
 }\n})`,
  )
  process.env.SIDECAR_PORT = String(port)
  process.env.CODEX_HOME = file('empty-codex')
  const env = {
    ...process.env,
    PI_CODING_AGENT_DIR: file('empty-pi'),
    USERPROFILE: tmp,
    HOME: tmp,
    CODEX_THREAD_ID: crypto.randomUUID(),
    SIDECAR_PI_CLI: file('fake.cjs'),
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
    worker = cp.spawn(process.execPath, [file('worker.cjs'), 'flash', 'read', task], opt)
    let stdout = '',
      stderr = ''
    worker.stdout.on('data', (s) => (stdout += s))
    worker.stderr.on('data', (s) => (stderr += s))
    return new Promise((resolve) => worker.on('exit', (code) => resolve({ code, stdout, stderr })))
  }
  const r = await start('@literal')
  assert.equal(r.code, 0, r.stderr)
  assert(r.stdout.length > 2400)
  const [t] = await list()
  assert.equal(t.usage.tokens, 100)
  assert.equal(t.usage.usd, 0.02)
  assert(!JSON.stringify(t).match(/PRIVATE|fake-key/))
  const filename = path.join(dir, t.id + '.json')
  assert(!fs.readFileSync(filename).includes('needle'))
  const index = await (
    await fetch(origin + '/conversations/index', {
      headers: { 'X-Agent-View': 'directory-v1', 'X-Agent-Search': 'needle' },
    })
  ).json()
  assert(index[0].hit)
  const tag = (await fetch(url + 'tasks', { headers })).headers.get('etag')
  assert.equal((await fetch(url + 'tasks', { headers: { ...headers, 'If-None-Match': tag } })).status, 304)
  assert.equal((await fetch(url + 'tasks', { headers: { 'X-Agent-View': 'invalid' } })).status, 403)
  t.end = Date.now() - 31 * 86400000
  vault.write(filename, t)
  const [archived] = await list()
  assert(archived.compact && archived.reply.includes('needle'))
  await post('clear')
  assert.equal((await list()).length, 0)
  console.log('PASS scope, literal prompt, retry, costs, privacy, search, 304, archive, clear')
  for (const hard of [false, true]) {
    const done = start('-wait')
    const child = await until(() => fs.existsSync(file('pid')) && Number(fs.readFileSync(file('pid'))))
    const [running] = await list()
    if (hard) worker.kill()
    else await post('stop/' + running.id)
    await done
    await until(() => !alive(child))
    if (hard) {
      const f = path.join(dir, running.id + '.json')
      vault.write(f, { ...running, beat: Date.now() - 30000 })
    }
    const [ended] = await list()
    assert.equal(ended.status, hard ? 'lost' : 'stop')
    await post('clear')
    assert.equal((await list()).length, 0)
    fs.unlinkSync(file('pid'))
    console.log('PASS ' + (hard ? 'hard kill and lost cleanup' : 'stop'))
  }
}
main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(async () => {
    if (worker && worker.exitCode === null) worker.kill()
    if (server) server.kill()
    await pause(300)
    if (path.dirname(tmp) === os.tmpdir() && path.basename(tmp).startsWith('cc-offline-'))
      fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
  })
