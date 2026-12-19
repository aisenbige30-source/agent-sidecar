const fs = require('node:fs')
const path = require('node:path')
const { locate } = require('./cli.cjs')
let failed = false
function check(label, ok, hint) {
  if (!ok) failed = true
  console.log(ok ? 'OK   ' : 'FIX  ', label, ok ? '' : '— ' + hint)
}
check(
  'Windows',
  process.platform === 'win32',
  'Live workers use Windows job objects and DPAPI. For a demo, run npm run demo.',
)
check('Node.js', Number(process.versions.node.split('.')[0]) >= 24, 'Use Node.js 24 or newer.')
try {
  console.log('OK    Pi CLI', locate('pi'))
} catch (e) {
  check('Pi CLI', false, e.message)
}
const db = path.join(require('node:os').homedir(), '.cc-switch', 'cc-switch.db')
check('CC Switch', fs.existsSync(db), 'Configure a Pi provider in CC Switch first.')
if (fs.existsSync(db)) {
  const providers = require('./providers.cjs')
  const available = Object.keys(providers.rules).filter((alias) => {
    try {
      providers.resolve(alias)
      return true
    } catch {
      return false
    }
  })
  check(
    'Pi provider ' + available.join(', '),
    available.length > 0,
    'Check CC Switch provider type, URL and model. See docs/SETUP.md.',
  )
}
console.log(
  process.env.CODEX_THREAD_ID
    ? 'INFO  Thread variable present'
    : 'INFO  Run live commands from a Codex conversation.',
)
console.log('No model request was sent.')
process.exitCode = failed ? 1 : 0
