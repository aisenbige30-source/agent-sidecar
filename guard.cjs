const cp = require('node:child_process'),
  path = require('node:path'),
  net = require('node:net')
const namespace = require('node:crypto')
  .createHash('sha256')
  .update(__dirname.toLowerCase())
  .digest('hex')
  .slice(0, 16)
const shell = path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe')
function ps(code, input = '') {
  return cp
    .execFileSync(
      shell,
      ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop';" + code],
      { input, encoding: 'utf8', windowsHide: true, timeout: 15000 },
    )
    .trim()
}
// A non-inheritable job handle lives only in the worker after setup.
function job(id, stop = false) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('无效任务 ID')
  return ps(
    "Add-Type -Path '" +
      path.join(__dirname, 'Job.cs').replaceAll("'", "''") +
      "';[Job]::" +
      (stop ? 'Stop(' : 'Attach(' + process.pid + ',') +
      "'Local\\agent-sidecar-" +
      id +
      "')" +
      (stop
        ? ''
        : `;
 $ancestor=${process.ppid}
 for($i=0;$i -lt 5 -and $ancestor -gt 0;$i++){
  $w=Get-CimInstance Win32_Process -Filter ("ProcessId="+$ancestor) -ErrorAction SilentlyContinue
  if(!$w){break}
  if($w.Name -in @('codex.exe','ChatGPT.exe')){$ancestor;break}
  if($w.Name -notin @('pwsh.exe','powershell.exe','cmd.exe')){break}
  $ancestor=$w.ParentProcessId
 }`),
  )
}
async function slot() {
  for (let i = 0; i < 3; i++) {
    const server = net.createServer((c) => c.destroy())
    const ok = await new Promise((resolve, reject) => {
      server.once('error', (e) => (['EADDRINUSE', 'EACCES'].includes(e.code) ? resolve(false) : reject(e)))
      server.listen('\\\\.\\pipe\\agent-sidecar-' + namespace + '-' + i, () => resolve(true))
    })
    if (ok) {
      server.unref()
      return server
    }
  }
  throw Error('已有 3 个外部任务，请等其中一个结束再派发。')
}
module.exports = { ps, job, slot, shell }
