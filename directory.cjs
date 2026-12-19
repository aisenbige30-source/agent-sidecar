const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  crypto = require('node:crypto')
const { cut } = require('./events.cjs')
const vault = require('./vault.cjs')
const base = process.env.CODEX_HOME || path.join(os.homedir(), '.codex')
const valid = /^[0-9a-f]{32}$/,
  uuid = /^[0-9a-f-]{36}$/
function external(t) {
  if (t.engine === 'Claude Code' && t.model === '默认配置') return true
  if (!t.model || t.model === '默认配置' || /gpt|openai|codex|(?:^|[\/:])o[1-9](?:$|[-.:])/i.test(t.model))
    return false
  return (
    t.engine === 'Pi' ||
    /deepseek|minimax|claude|anthropic|gemini|qwen|kimi|glm-|mistral|llama|grok|doubao|moonshot/i.test(
      t.model,
    )
  )
}
function record(dir, t) {
  if (!external(t) || !uuid.test(t.id) || !valid.test(t.scope) || t.scope !== path.basename(dir)) return
  const dest = path.join(dir, t.id + '.meta')
  const m = {
    scope: t.scope,
    id: t.id,
    model: cut(t.model, 96),
    engine: cut(t.engine, 60),
    start: t.start,
    end: t.end || 0,
    status: t.status,
    calls: t.calls || 0,
    title: t.title,
    project: t.project,
    reply: t.reply,
    usage: t.usage,
  }
  vault.write(dest, m)
}
const hash = (id) =>
  crypto
    .createHash('sha256')
    .update('cc-worker-thread-v3:' + id.toLowerCase())
    .digest('hex')
    .slice(0, 32)
let cached,
  expires = 0
function threads(scopes) {
  const key = scopes.slice().sort().join(',')
  if (cached?.key === key && Date.now() < expires) return cached.rows
  let db,
    rows = new Map()
  const ids = new Set(scopes)
  try {
    db = new (require('node:sqlite').DatabaseSync)(path.join(base, 'state_5.sqlite'), { readOnly: true })
    const stmt = db.prepare(
      'select name,title,archived,agent_path,thread_source,attached_thread_parent_id from threads where id=?',
    )
    for (let { id } of db.prepare('select id from threads').iterate()) {
      const scope = hash(id)
      if (!ids.has(scope)) continue
      const x = stmt.get(id)
      if (x.agent_path || x.attached_thread_parent_id || /^subagent/i.test(x.thread_source || '')) {
        rows.set(scope, { child: true, name: cut(x.name || x.title || '', 200), archived: !!x.archived })
        continue
      }
      rows.set(scope, { name: cut(x.name || x.title || '', 200), archived: !!x.archived })
    }
  } catch {
  } finally {
    db?.close()
  }
  try {
    if (rows.size < ids.size)
      for (let l of fs.readFileSync(path.join(base, 'session_index.jsonl'), 'utf8').split('\n')) {
        if (!l) continue
        const { id, thread_name } = JSON.parse(l)
        if (!id) continue
        const k = hash(id)
        if (ids.has(k) && !rows.has(k)) rows.set(k, { name: cut(thread_name, 200) })
      }
  } catch {}
  cached = { key, rows }
  expires = Date.now() + 8000
  return rows
}
function metadata(dir, scope) {
  const out = []
  for (const f of fs.readdirSync(dir)) {
    if (!/^[a-f0-9-]{36}\.meta$/.test(f)) continue
    try {
      const file = path.join(dir, f)
      if (!fs.lstatSync(file).isFile()) continue
      const st = fs.statSync(file),
        m = vault.read(file, st.mtimeMs + '-' + st.size)
      if (m.scope === scope && m.id + '.meta' === f && external(m)) out.push(m)
    } catch {}
  }
  return out
}
function archivedRow(m) {
  const status = m.end ? m.status : 'lost'
  return {
    ...m,
    project: m.project || '历史记录',
    mode: 'history',
    title: m.title || '历史任务 · ' + m.model,
    compact: true,
    status,
    end: m.end || m.start,
    events: [],
    files: [],
    reply: m.reply || '',
    action: '执行步骤已过期，以下为保留的历史摘要。',
  }
}
function history(root, scope, live) {
  const dir = path.join(root, scope),
    ids = new Set(live.map((t) => t.id))
  const older = metadata(dir, scope)
    .filter((m) => !ids.has(m.id))
    .map(archivedRow)
  return [...live, ...older].sort((a, b) => Number(!!a.end) - Number(!!b.end) || b.start - a.start)
}
const searchCache = new WeakMap()
const norm = (v) =>
  String(v || '')
    .toLowerCase()
    .replace(/[\s._-]/g, '')
function matches(t, q) {
  if (!q) return false
  const key = t.events || t
  if (!searchCache.has(key))
    searchCache.set(
      key,
      norm(
        [
          t.title,
          t.prompt,
          t.reply,
          ...(t.events || []).flatMap((e) => [e.label, e.detail, e.output, e.args, e.patch]),
        ].join('|'),
      ),
    )
  return searchCache.get(key).includes(q)
}
function catalog(root, tasks, query = '') {
  const q = norm(query)
  const scopes = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && valid.test(e.name))
    .map((e) => e.name)
  const names = threads(scopes),
    out = []
  for (const scope of scopes) {
    const info = names.get(scope)

    const live = tasks(scope).filter(external)
    const group = history(root, scope, live)
    if (!group.length) continue
    const projects = [...new Set(group.map((t) => t.project).filter(Boolean))]
    const latest = Math.max(...group.map((m) => m.end || m.start))
    const hit = q && group.find((t) => matches(t, q))
    out.push({
      scope,
      child: !!info?.child,
      hitId: hit?.id,
      hit: hit ? cut(hit.title, 54) : '',
      name: info?.name || projects[0] || '本地对话 ' + scope.slice(0, 6).toUpperCase(),
      archived: !!info?.archived,
      projects,
      latest,
      total: group.length,
      models: [...new Set(group.map((m) => m.model))],
      active: group.filter((m) => !m.end).length,
      alert: group.filter((m) => ['error', 'lost', 'stop'].includes(m.status)).length,
      available: live.length,
    })
  }
  return out.sort((a, b) => b.latest - a.latest)
}
module.exports = { catalog, record, history, threads, external }
