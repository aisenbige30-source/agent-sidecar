const path = require('node:path'),
  os = require('node:os')
const rules = {
  pro: ['deepseek-v4-pro', /^deepseek-(?:v\d+(?:\.\d+)?-)?pro(?:-\d+)?$/i],
  flash: ['deepseek-flash', /^deepseek-(?:v\d+(?:\.\d+)?-)?flash(?:-\d+)?$/i],
  m4: ['MiniMax-M4', /^MiniMax-M4$/i],
}
function choose(alias, rows, env = process.env) {
  const [preferred, allowed] = rules[alias],
    matches = []
  const provider = env['CC_' + alias.toUpperCase() + '_PROVIDER']
  const model = env['CC_' + alias.toUpperCase() + '_MODEL']
  const official =
    alias === 'm4'
      ? /^https:\/\/api\.minimax\.(?:cn|io)(?:\/v1)?\/?$/i
      : /^https:\/\/api\.deepseek\.com(?:\/v1)?\/?$/i
  for (const r of rows) {
    if (provider && provider !== r.name && provider !== r.id) continue
    let d
    try {
      d = JSON.parse(r.settings_config)
    } catch {
      continue
    }
    if (
      !d ||
      !official.test(d.baseUrl) ||
      d.api !== 'openai-completions' ||
      typeof d.apiKey !== 'string' ||
      !d.apiKey.trim() ||
      !Array.isArray(d.models)
    )
      continue
    for (const m of d.models) {
      if (!allowed.test(m?.id) || (model && m.id !== model)) continue
      const url = new URL(d.baseUrl).origin + '/v1'
      if (!matches.some((x) => x.id === m.id && x.url === url && x.d.apiKey === d.apiKey))
        matches.push({ d, m, id: m.id, url })
    }
  }
  const best = matches.filter((x) => x.id === preferred)
  const list = best.length ? best : matches
  if (list.length !== 1)
    throw Error(
      (list.length ? '匹配到多个候选' : '没有匹配项，请确认官方地址、API Key 和 openai-completions') +
        '。可设置 CC_' +
        alias.toUpperCase() +
        '_PROVIDER 为 CC Switch 供应商 ID，CC_' +
        alias.toUpperCase() +
        '_MODEL 为指定型号。不会切换到其他系列。',
    )
  return list[0]
}
function resolve(alias) {
  const db = new (require('node:sqlite').DatabaseSync)(path.join(os.homedir(), '.cc-switch/cc-switch.db'), {
    readOnly: true,
  })
  try {
    const item = choose(
      alias,
      db.prepare("select id,name,settings_config from providers where app_type='pi'").all(),
    )
    const { m, id } = item
    let cost = m.cost
    try {
      const r = db.prepare('select * from model_pricing where lower(model_id)=lower(?)').get(id)
      if (r)
        cost = {
          input: +r.input_cost_per_million,
          output: +r.output_cost_per_million,
          cacheRead: +r.cache_read_cost_per_million,
          cacheWrite: +r.cache_creation_cost_per_million,
        }
    } catch {}
    if (
      !cost ||
      !['input', 'output', 'cacheRead', 'cacheWrite'].every(
        (k) => Number.isFinite(cost[k]) && cost[k] >= 0,
      ) ||
      !cost.output
    )
      cost = undefined
    const contextWindow = Math.min(300000, Number(m.contextWindow ?? 300000))
    if (!Number.isInteger(contextWindow) || contextWindow < 32768)
      throw Error('请检查 CC Switch 的上下文窗口大小')
    return { ...item, contextWindow, cost }
  } finally {
    db.close()
  }
}
module.exports = { rules, resolve, choose }
