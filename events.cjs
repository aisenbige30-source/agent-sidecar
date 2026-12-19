const scrub = (value) =>
  String(value ?? '')
    .replace(/((?<![a-z])[a-z]+:\/\/[^/\s:@]+:)[^@\s/]+@/gi, '$1***@')
    .replace(/(?:AKIA|ASIA)[A-Z0-9]{16}|\beyJ[\w-]+\.[\w-]+\.[\w-]+|xox[baprs]-[\w-]+/g, '***')
    .replace(/((?:--(?:password|token|api-key|secret)|Authorization:\s*(?:Basic|Bearer))\s+)\S+/gi, '$1***')
    .replace(
      /((?:password|api[_-]?key|token|secret|cookie|authorization)["']?\s*[:=]\s*)(["'])[^\r\n]*?\2/gi,
      '$1"***"',
    )
const cut = (value, n = 180) =>
  scrub(value)
    .replace(/-----BEGIN [^\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\n]*PRIVATE KEY-----|$)/g, '[已隐藏]')
    .replace(
      /(bearer\s+|(?:(?<![\w-])[\w-]*(?:api[_-]?key|password|secret|token|cookie|authorization))["']?\s*[:=]\s*["']?)[^\s,"']+/gi,
      '$1***',
    )
    .replace(/\b(?:sk-|ghp_|github_pat_)[A-Za-z0-9_-]{8,}/g, '***')
    .slice(0, n)
const labels = {
  read: '读取',
  write: '写入',
  edit: '编辑',
  multiedit: '编辑',
  ls: '列出目录',
  find: '查找文件',
  glob: '查找文件',
  grep: '搜索',
  bash: '执行命令',
  powershell: '执行命令',
  websearch: '搜索网页',
  webfetch: '获取网页',
  agent: '分派任务',
  todowrite: '更新计划',
  file_change: '修改文件',
}
function tracker(t, secret) {
  const safe = (s, n) => cut(secret ? String(s ?? '').replaceAll(secret, '***') : s, n)
  const full = (s) => safe(s, Infinity)
  const preview = (v) => {
    const a = full(v)
    return a.length > 12000
      ? a.slice(0, 8800) + '\n… 中间省略 ' + (a.length - 11900) + ' 个字符 …\n' + a.slice(-3100)
      : a
  }
  const text = (v) =>
    Array.isArray(v)
      ? v
          .filter((i) => i?.type === 'text')
          .map((i) => i.text)
          .join('\n')
      : typeof v === 'string'
        ? v
        : ''
  let answer = '',
    bad = '',
    pending = new Map(),
    live = '',
    lastAssistant = null
  t.version = 3
  function usage(u, replace = false, cost) {
    if (!u) return
    const n = (v) => (Number.isFinite(v) && v >= 0 ? v : 0)
    const total =
      n(u.totalTokens) ||
      n(u.input_tokens) + n(u.output_tokens) + n(u.cache_creation_input_tokens) + n(u.cache_read_input_tokens)
    if (!total) return
    const previous = replace ? null : t.usage
    t.tokens = total
    const amount = cost ?? u.cost?.total
    t.usage = {
      tokens: (previous?.tokens || 0) + total,
      usd: amount > 0 && (!previous || previous.usd != null) ? (previous?.usd || 0) + amount : null,
    }
  }
  function log(label, detail = '', kind = 'info') {
    const e = { time: Date.now(), label: safe(label, 160), detail: full(detail), kind }
    t.events.push(e)
    t.action = safe(label + ' ' + detail, 400)
    t.last = e.time
    return e
  }
  function tool(id, key, args) {
    const a = args || {},
      keyname = String(key || 'tool').toLowerCase(),
      label = labels[keyname] || key || '使用工具'
    const file = a.path || a.file_path || a.filePath || '',
      target = a.command || a.pattern || a.query || a.url || a.description || file || a.prompt || ''
    const e = log(label, target, 'tool')
    e.name = keyname
    e.file = safe(file, 1200)
    e.state = 'run'
    e.number = ++t.calls
    e.hidden =
      /(^|[\\/])(?:\.env(?:\..*)?|credentials(?:\.json)?|auth\.json|id_rsa|.*\.(?:key|pem|pfx|p12|kdbx))$/i.test(
        file,
      )
    if (['bash', 'powershell'].includes(keyname)) {
      e.hidden = true
      e.detail = '命令内容已隐藏'
      t.action = label
    }
    e.changes = (a.changes || []).map((x) => safe(x.path, 1200))
    if (!e.hidden) {
      const allowed = [
        'path',
        'file_path',
        'pattern',
        'query',
        'glob',
        'offset',
        'limit',
        'command',
        'url',
        'description',
        'prompt',
        'todos',
        'changes',
      ]
      e.args = preview(
        Object.entries(a)
          .filter(([k]) => allowed.includes(k))
          .map(([k, v]) => k + '  ' + (typeof v === 'string' ? v : JSON.stringify(v)))
          .join('\n'),
      )
      if (keyname === 'write') e.patch = preview(a.content || '')
      if (['edit', 'multiedit'].includes(keyname))
        e.patch = preview(
          (a.edits || [a])
            .map(
              (v) =>
                '- ' +
                (v.oldText ?? v.old_string ?? '').split('\n').join('\n- ') +
                '\n+ ' +
                (v.newText ?? v.new_string ?? '').split('\n').join('\n+ '),
            )
            .join('\n'),
        )
    }
    pending.set(id, e)
  }
  function finish(id, err, out, duration, exit) {
    const e = pending.get(id)
    if (!e) return
    pending.delete(id)
    e.end = Date.now()
    e.state = err ? 'error' : 'done'
    e.ms = duration ?? e.end - e.time
    e.exit = exit
    e.output = e.hidden
      ? ['bash', 'powershell'].includes(e.name)
        ? '已隐藏命令及输出，仅记录执行状态。'
        : '敏感文件的内容已隐藏'
      : preview(text(out?.content ?? out) || out?.details?.diff || '')
    if (!err) {
      let changed = e.changes.slice()
      if (['edit', 'write', 'multiedit'].includes(e.name) && e.file) changed.push(e.file)
      for (let f of changed) if (f && !t.files.includes(f)) t.files.push(f)
    }
    t.action = pending.size
      ? '正在' + [...pending.values()].map((p) => p.label + ' ' + p.detail).join('、')
      : '等待模型响应'
    t.last = e.end
  }
  function result(s, final = false) {
    if (!s) return
    answer = s
    t.reply = full(s)
    t.preview = ''
    live = ''
    if (!lastAssistant || lastAssistant.detail !== t.reply) lastAssistant = log('进度说明', s, 'message')
    if (final) lastAssistant.final = true
  }
  function fail(s) {
    bad = preview(s || '运行失败')
    log('发生错误', bad, 'error')
  }
  function event(e) {
    const m = e.message,
      a = e.item,
      u = e.usage
    switch (e.type) {
      case 'agent_start':
      case 'turn.started':
        log('开始处理')
        break
      case 'turn_start':
        t.turns++
        t.action = '等待模型响应'
        break
      case 'message_start':
        if (m?.role === 'assistant') {
          t.action = '等待模型响应'
          t.preview = ''
          live = ''
        }
        break
      case 'message_update': {
        t.last = Date.now()
        const update = e.assistantMessageEvent
        if (update?.type === 'text_delta') {
          live += update.delta
          t.preview = full(live)
          t.action = '正在回复'
        }
        if (update?.type === 'toolcall_start') t.action = '准备' + (labels[update.toolName] || '使用工具')
        break
      }
      case 'tool_execution_start':
        tool(e.toolCallId, e.toolName, e.args)
        break
      case 'tool_execution_update': {
        const step = pending.get(e.toolCallId)
        if (step && !step.hidden) step.output = preview(text(e.partialResult?.content))
        t.last = Date.now()
        break
      }
      case 'tool_execution_end':
        finish(e.toolCallId, e.isError, e.result, e.durationMs)
        break
      case 'message_end':
        if (m?.role !== 'assistant') break
        if (m.model) t.model = safe(m.model)
        usage(m.usage)
        if (m.stopReason === 'stop') bad = ''
        if (['error', 'aborted'].includes(m.stopReason)) fail(m.errorMessage || m.stopReason)
        result(text(m.content), m.stopReason === 'stop')
        t.preview = ''
        live = ''
        break
      case 'compaction_start':
        log('正在压缩上下文')
        break
      case 'compaction_end':
        log(e.errorMessage ? '压缩失败' : '压缩完成', e.errorMessage || '')
        break
      case 'auto_retry_end':
        if (e.success) bad = ''
        else fail(e.finalError)
        break
      case 'auto_retry_start':
        log('重试请求', e.errorMessage || '')
        break
      case 'system':
        if (e.subtype === 'init') {
          t.model = safe(e.model)
          log('开始处理')
        }
        break
      case 'stream_event': {
        const v = e.event
        if (v?.type === 'message_start') live = ''
        if (v?.delta?.type === 'text_delta') {
          live += v.delta.text
          t.preview = full(live)
          t.action = '正在回复'
          t.last = Date.now()
        }
        break
      }
      case 'assistant':
        t.turns++
        if (m?.model) t.model = safe(m.model)
        for (const c of m?.content || []) {
          if (c.type === 'tool_use') tool(c.id, c.name, c.input)
          if (c.type === 'text') result(c.text)
        }
        break
      case 'user':
        if (Array.isArray(m?.content))
          for (let c of m.content) if (c.type === 'tool_result') finish(c.tool_use_id, c.is_error, c.content)
        break
      case 'result':
        usage(e.usage, true, e.total_cost_usd)
        if (e.is_error) fail(e.result || e.subtype)
        else result(e.result, true)
        break
      case 'item.started':
      case 'item.completed':
      case 'item.updated':
        if (!a) break
        if (a.type === 'agent_message' && e.type === 'item.completed') result(a.text)
        if (a.type === 'error') log('错误', a.message, 'error')
        if (a.type === 'todo_list') {
          const s = a.items?.map((i) => (i.completed ? '✓ ' : '○ ') + i.text).join('\n')
          if (s && t.events.at(-1)?.detail !== s) log('更新计划', s, 'plan')
        }
        if (
          [
            'command_execution',
            'mcp_tool_call',
            'file_change',
            'web_search',
            'collab_tool_call',
            'dynamic_tool_call',
          ].includes(a.type)
        ) {
          if (!pending.has(a.id))
            tool(
              a.id,
              { command_execution: 'bash', file_change: 'file_change', web_search: 'websearch' }[a.type] ||
                a.tool ||
                a.type,
              {
                command: a.command,
                query: a.query,
                description: a.changes?.map((x) => x.path).join('、'),
                changes: a.changes,
              },
            )
          const p = pending.get(a.id)
          if (!p.hidden && a.aggregated_output) p.output = preview(a.aggregated_output)
          if (a.changes?.length) p.changes = a.changes.map((c) => safe(c.path, 1200))
          if (e.type === 'item.completed')
            finish(
              a.id,
              a.status === 'failed' || !!a.exit_code,
              a.aggregated_output || a.result || a.error?.message || p.output,
              a.duration_ms,
              a.exit_code,
            )
        }
        break
      case 'turn.completed':
        usage(u)
        break
      case 'turn.failed':
        fail(e.error?.message)
        break
      case 'error':
        log('接口提示', e.message || e.error?.message, 'error')
        break
    }
  }
  function settle() {
    if (lastAssistant && t.status === 'done') lastAssistant.final = true
    for (const e of pending.values()) e.state = 'unknown'
    if (t.status !== 'done' && lastAssistant && !lastAssistant.final) t.reply = ''
  }
  return {
    event,
    log,
    fail,
    safe,
    settle,
    get answer() {
      return answer
    },
    get bad() {
      return bad
    },
  }
}
module.exports = { tracker, cut }
