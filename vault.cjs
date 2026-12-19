const crypto = require('node:crypto'),
  fs = require('node:fs'),
  path = require('node:path')
const { ps } = require('./guard.cjs')
const keyfile = path.join(__dirname, '.records.dpapi')
let key
function load() {
  if (key) return key
  const setup =
    'Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd());'
  const run = (op, b) =>
    Buffer.from(
      ps(
        setup +
          '[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::' +
          op +
          '($b,$null,"CurrentUser"))',
        b.toString('base64'),
      ),
      'base64',
    )
  if (!fs.existsSync(keyfile)) {
    const data = run('Protect', crypto.randomBytes(32)),
      tmp = keyfile + '.' + crypto.randomUUID()
    fs.writeFileSync(tmp, data)
    try {
      fs.linkSync(tmp, keyfile)
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    } finally {
      fs.unlinkSync(tmp)
    }
  }
  key = run('Unprotect', fs.readFileSync(keyfile))
  if (key.length !== 32) throw Error('本机记录密钥不可用')
  return key
}
function write(file, t) {
  const iv = crypto.randomBytes(12),
    cipher = crypto.createCipheriv('aes-256-gcm', load(), iv)
  const buf = Buffer.concat([
    Buffer.from('CCv1'),
    iv,
    cipher.update(JSON.stringify(t), 'utf8'),
    cipher.final(),
    cipher.getAuthTag(),
  ])
  const tmp = file + '.' + crypto.randomUUID() + '.tmp'
  try {
    fs.writeFileSync(tmp, buf)
    fs.renameSync(tmp, file)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}
const cache = new Map()
function read(file, stamp) {
  const hit = cache.get(file)
  if (hit && stamp && hit.stamp === stamp) return hit.value
  const b = fs.readFileSync(file)
  let value
  if (b.subarray(0, 4).toString() === 'CCv1') {
    const d = crypto.createDecipheriv('aes-256-gcm', load(), b.subarray(4, 16))
    d.setAuthTag(b.subarray(-16))
    value = JSON.parse(Buffer.concat([d.update(b.subarray(16, -16)), d.final()]).toString())
  } else {
    value = JSON.parse(b.toString())
    if (value.end || file.endsWith('.meta')) write(file, value)
  }
  if (stamp) {
    cache.set(file, { stamp, value })
    if (cache.size > 1500) cache.delete(cache.keys().next().value)
  }
  return value
}
module.exports = { read, write, load, forget: (file) => cache.delete(file) }
