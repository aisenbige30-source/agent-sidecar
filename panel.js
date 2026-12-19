if (window === parent || !parent.tour) { location.replace('./'); throw Error('Open the tour first') }
const demo = parent.tour
const params = new URLSearchParams(location.search)
const scope = params.get('chat')?.match(/^[a-f0-9]{32}$/)?.[0]
if (!scope) throw Error('未绑定对话')
let chatName = ''
const short = scope.slice(0, 6).toUpperCase(),
  base = scope
document.title = '子智能体 · ' + short
const $ = (s) => document.querySelector(s),
  feed = $('#feed'),
  view = $('#view'),
  bar = $('#bar')
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const paths = {
  back: 'M19 12H5m6-6-6 6 6 6',
  arrow: 'm9 6 6 6-6 6',
  file: 'M5 3h9l5 5v13H5z M14 3v5h5 M8 12h8m-8 4h6',
  edit: 'm4 16 12-12 4 4-12 12-5 1z m10-10 4 4',
  folder: 'M3 5h7l2 3h9v12H3z',
  search: 'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5 6',
  shell: 'M3 5h18v14H3z m4 4 3 3-3 3m6 0h4',
  ok: 'm5 12 4 4L19 6',
  fail: 'M12 4a8 8 0 1 0 .1 0M12 8v5m0 3h.01',
  menu: 'M5 12h.01M12 12h.01M19 12h.01',
  copy: 'M9 9h11v12H9zM5 16H3V3h11v2',
  summary: 'M4 5h16M4 10h16M4 15h10M4 20h7',
  stop: 'M6 6h12v12H6z',
  clock: 'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
  tool: 'M7 3h10v5h4v10h-5v3H8v-3H3V8h4zM9 12v2m6-2v2',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2',
}
function icon(n, cls = '') {
  return `<svg aria-hidden="true" class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${n === 'menu' ? 3.6 : 1.65}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n] || paths.tool}"/></svg>`
}
const avatars = [
  'M3 4h10L8 12z M6.5 4 8 1.8 9.5 4',
  'M2 11V5l3 3 3-4 3 4 3-3v6',
  'M3 8h10 M8 3v10 M4.5 4.5 11.5 11.5 M4.5 11.5l7-7',
  'M8 2l5.5 6L8 14 2.5 8z M8 5v6 M5 8h6',
].map(
  (d, i) =>
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect width="16" height="16" rx="5" fill="' +
    ['#226cc2', '#b44869', '#657688', '#6e54bd'][i] +
    '"/><path d="' +
    d +
    '" stroke="white" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>',
)
function avatar(t) {
  const n =
    { 'MiniMax-M4': 1, 'deepseek-flash': 0, 'deepseek-v4-pro': 3 }[t.model] ??
    parseInt(t.id.slice(0, 6), 16) % avatars.length
  return avatars[n].replace('<svg ', '<svg aria-hidden="true" class="avatar" ')
}
const time = (ms) => new Date(ms).toLocaleTimeString('zh-CN', { hour12: false })
function duration(ms) {
  let s = Math.floor(ms / 1000)
  return s >= 3600
    ? Math.floor(s / 3600) + ' 小时 ' + Math.floor((s % 3600) / 60) + ' 分'
    : s >= 60
      ? Math.floor(s / 60) + ' 分 ' + (s % 60) + ' 秒'
      : Math.max(s, 0) + ' 秒'
}
function inline(s) {
  return esc(s)
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
}
function rich(text) {
  const lines = String(text || '').split(/\r?\n/)
  let out = '',
    i = 0
  const cells = (s) =>
    s
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((x) => x.trim())
  while (i < lines.length) {
    let l = lines[i++]
    if (!l.trim()) continue
    if (/^```/.test(l)) {
      let code = []
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++])
      i++
      out += '<pre>' + esc(code.join('\n')) + '</pre>'
      continue
    }
    if (/^#{1,6} /.test(l)) {
      out += '<h3>' + inline(l.replace(/^#+ /, '')) + '</h3>'
      continue
    }
    if (l.includes('|') && /^[\s|:-]*---[\s|:-]*$/.test(lines[i] || '')) {
      i++
      out +=
        '<div class="table"><table><tr>' +
        cells(l)
          .map((x) => '<th>' + inline(x) + '</th>')
          .join('') +
        '</tr>'
      while (i < lines.length && lines[i].includes('|'))
        out +=
          '<tr>' +
          cells(lines[i++])
            .map((x) => '<td>' + inline(x) + '</td>')
            .join('') +
          '</tr>'
      out += '</table></div>'
      continue
    }
    if (/^\s*([-*]|\d+\.) /.test(l)) {
      const tag = /^\s*\d/.test(l) ? 'ol' : 'ul'
      out += '<' + tag + '>'
      i--
      while (i < lines.length && /^\s*([-*]|\d+\.) /.test(lines[i]))
        out += '<li>' + inline(lines[i++].replace(/^\s*([-*]|\d+\.) /, '')) + '</li>'
      out += '</' + tag + '>'
      continue
    }
    out += '<p>' + inline(l) + '</p>'
  }
  return '<div class="rich">' + out + '</div>'
}
const states = { done: '已完成', run: '处理中', error: '失败', lost: '失去连接', stop: '已停止' }
const wait = '<span class="wait"></span>'
const elapsed = (t) => duration((t.end || Date.now()) - t.start)
function model(t) {
  return { 'deepseek-flash': 'DeepSeek Flash', 'deepseek-v4-pro': 'DeepSeek Pro' }[t.model] || t.model
}
function icButton(n, id, label) {
  return `<button class="ic" data-act="${id}" aria-label="${label}" title="${label}">${icon(n)}</button>`
}
function tools(t) {
  let r = []
  for (const e of t.events) {
    if (e.kind === 'tool') r.push({ ...e, state: e.state || 'run', number: e.number || r.length + 1 })
    else if (!t.version && ['ok', 'error'].includes(e.kind)) {
      const x = r.find((x) => x.state === 'run' && x.detail === e.detail)
      if (x) Object.assign(x, { state: e.kind === 'ok' ? 'done' : 'error', end: e.time, ms: e.time - x.time })
    }
  }
  return r
}
function symbol(e) {
  return (
    {
      读取: 'file',
      写入: 'edit',
      修改文件: 'edit',
      编辑: 'edit',
      执行命令: 'shell',
      列出目录: 'folder',
      搜索: 'search',
      搜索网页: 'search',
      查找文件: 'search',
      更新计划: 'list',
    }[e.label] || 'tool'
  )
}
function step(e, i, t) {
  const running = e.state === 'run' && !t.end,
    failed = e.state === 'error',
    ms = e.ms ?? (e.end ? e.end - e.time : null)
  const verb = failed
    ? e.label + '失败'
    : running
      ? '正在' + e.label
      : e.state === 'done'
        ? {
            读取: '已读取',
            写入: '已写入',
            编辑: '已编辑',
            搜索: '已搜索',
            执行命令: '已运行',
            列出目录: '已列出目录',
            修改文件: '已修改文件',
          }[e.label] || '已' + e.label
        : e.label + ' · 未确认'
  const name = e.detail || e.file || ''
  const badge = ms == null ? '' : ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(1) + ' s'
  const heading = e.name === 'bash' && name.length > 95 ? name.slice(0, 94) + '…' : name
  const sections = (label, val) =>
    val ? '<div class="meta">' + label + '</div><pre>' + esc(val) + '</pre>' : ''
  let patch = e.patch
    ? '<div class="meta">' +
      (e.name === 'write' ? '写入内容' : '变更内容') +
      '</div><pre>' +
      e.patch
        .split('\n')
        .map(
          (l) =>
            '<span class="' +
            (l.startsWith('+ ') ? 'plus' : l.startsWith('- ') ? 'minus' : '') +
            '">' +
            esc(l) +
            '</span>',
        )
        .join('\n') +
      '</pre>'
    : ''
  return `<details class="step" data-index="${i}" ${expanded.has(i) || (failed && !closed.has(i)) ? 'open' : ''}><summary>${running ? wait : icon(failed ? 'fail' : symbol(e), failed ? 'bad' : '')}<span class="desc ${failed ? 'bad' : ''}">${esc(verb)} <code>${esc(heading)}</code></span><span class="time">${badge}</span>${icon('arrow', 'arrow')}</summary>
 <div class="inside"><div class="meta">第 ${e.number} 步 · ${time(e.time)}${e.end ? ' – ' + time(e.end) : ''}${e.exit != null ? ' · 退出码 ' + e.exit : ''}</div>
 ${sections(e.name === 'bash' ? '执行命令' : '调用参数', e.args || name)}${patch}${sections(failed ? '错误信息' : '工具结果', e.output)}
 ${!e.output && !e.patch ? '<div class="meta">' + (running ? '正在执行…' : t.version ? '工具没有返回文本。' : '旧记录仅保存了动作和时间。') + '</div>' : ''}</div></details>`
}
let tasks = [],
  selected = '',
  expanded = new Set(),
  closed = new Set(),
  following = false,
  online = true,
  signature = '',
  prior = ''
const activeTask = () => tasks.find((t) => t.id === selected)
const counts = (t, all) =>
  [
    all.filter((e) => e.state === 'done').length + ' 步成功',
    all.some((e) => e.state === 'error') ? all.filter((e) => e.state === 'error').length + ' 步失败' : '',
    t.files.length ? t.files.length + ' 个文件改动' : '',
    elapsed(t),
  ]
    .filter(Boolean)
    .join(' · ')
function files(t) {
  return t.files
    .map((f) => '<div class="file muted">' + icon('edit') + '<code>' + esc(f) + '</code></div>')
    .join('')
}
function usageText(t) {
  const u = t.usage
  return u
    ? ' · 累计 ' +
        Number(u.tokens).toLocaleString() +
        ' tokens · ' +
        (u.usd == null ? '费用未知' : '约 $' + Number(u.usd).toFixed(5))
    : t.tokens
      ? ' · 最近一轮 ' + Number(t.tokens).toLocaleString() + ' tokens'
      : ''
}
function detail(t) {
  if (t.compact)
    return (
      '<div class="section">历史任务</div><div class="reason">' +
      esc(t.action) +
      '</div><div class="sub">' +
      new Date(t.start).toLocaleString('zh-CN') +
      ' · ' +
      esc(states[t.status]) +
      ' · ' +
      t.calls +
      ' 步' +
      usageText(t) +
      '</div>' +
      (t.reply
        ? '<div class="answer">' + rich(t.reply) + '</div>' + icButton('copy', 'copy', '复制最终答复')
        : '')
    )
  let n = 0,
    all = tools(t),
    steps = ''
  for (const e of t.events) {
    if (e.kind === 'instruction') {
      steps += '<div class="section">' + esc(e.label) + '</div><div class="task">' + esc(e.detail) + '</div>'
      continue
    }
    if (e.kind === 'tool') {
      steps += step(all[n], n, t)
      n++
      continue
    }
    if (e.kind === 'message') {
      if (!e.final) steps += '<div class="reason">' + rich(e.detail) + '</div>'
      continue
    }
    if (e.kind === 'ok' || ['开始处理', '任务完成', '启动任务'].includes(e.label)) continue
    if (!t.version && e.kind === 'error' && all.some((x) => x.detail === e.detail)) continue
    steps +=
      '<div class="reason ' +
      (e.kind === 'error' ? 'bad' : 'muted') +
      '">' +
      esc(e.label) +
      (e.detail ? '<pre>' + esc(e.detail) + '</pre>' : '') +
      '</div>'
  }
  if (t.engine === 'Pi' && t.end && !t.resumable)
    steps += '<div class="meta">此任务没有保存可恢复的会话。</div>'
  const summary = t.end
    ? `<div class="summary"><div class="section">${t.status === 'done' ? '最终答复' : states[t.status]} · ${elapsed(t)}</div>
 ${t.reply ? '<div class="answer">' + rich(t.reply) + '</div>' : ''}
 ${files(t)}
 <div class="row footer">${t.reply ? icButton('copy', 'copy', '复制最终答复') : ''}<span>${esc(t.engine)} · ${time(t.end)}${usageText(t)}</span></div></div>`
    : `<div class="answer">${rich(t.preview)}</div>${t.question ? '<pre class="task">' + esc(t.question) + '</pre>' : ''}<div class="status">${wait}<span class="fill">${esc(t.action)}</span><button class="pill bad" data-act="stop">停止任务</button></div><div class="bad tiny" id="quiet"></div>`
  return `<div class="task">${esc(t.prompt || t.title)}</div><div class="stats">${esc(t.project)} · ${time(t.start)} · ${t.nativePi ? 'Pi · 原生工具' : t.mode === 'edit' ? (t.commands ? '可编辑及执行命令' : '可编辑') : t.commands ? '只读沙箱 · 可执行命令' : '只读'}${!t.end ? usageText(t) : ''}</div>
 <div class="section">${t.end ? '执行过程' : '正在处理'}${n ? ' · ' + n + ' 步' : ''}${n ? '<button class="tiny muted" data-act="expand">' + (all.every((e, i) => expanded.has(i) || (e.state === 'error' && !closed.has(i))) ? '全部收起' : '全部展开') + '</button>' : ''}</div>
 ${steps}${summary}`
}
paths.home = 'M3 10 12 3l9 7v11h-6v-7H9v7H3z'
paths.x = 'M6 6l12 12M6 18 18 6'
paths.forward = 'M5 12h14m-6-6 6 6-6 6'
const tabs = $('#tabs'),
  input = $('#query'),
  filters = $('#filters')
const blank = () => ({
  scope,
  id: '',
  from: '',
  q: '',
  status: '',
  project: '',
  agent: '',
  group: '',
  scroll: 0,
  open: [],
  shut: [],
  follow: false,
  depth: 0,
  anchor: '',
  focus: '',
})
let state = history.state?.scope === scope ? { ...blank(), ...history.state } : blank(),
  loaded = false,
  restore = true,
  first = true
if (/^#task=[a-f0-9-]{36}$/.test(location.hash)) {
  state.id = location.hash.slice(6)
  if (params.get('mode') === 'edit') { state.open = [2]; state.anchor = 'step-2' }
  if (params.get('mode') === 'test') state.follow = true
  history.replaceState(state, '', location.pathname+location.search)
}
history.scrollRestoration = 'manual'
function save() {
  if (!restore) {
    state.scroll = view.scrollTop
    state.open = [...expanded]
    state.shut = [...closed]
    state.follow = following
  }
  history.replaceState({ ...state }, '')
}
function activate() {
  restore = true
  selected = state.id
  expanded = new Set(state.open)
  closed = new Set(state.shut)
  following = state.follow
  input.value = state.q
  $('#options').hidden = true
  render(true)
}
function go(id, anchor = '', reset = false) {
  if (id === selected && id === 'search') {
    input.focus()
    input.select()
    return
  }
  if (id === selected && !id) {
    state.group = ''
    view.scrollTop = 0
    render(true)
    save()
    return
  }
  save()
  let next = {
    ...blank(),
    id,
    anchor,
    from: selected,
    depth: state.depth + 1,
    q: state.q,
    agent: state.agent,
    status: state.status,
    project: state.project,
    group: state.group,
  }
  if (!id) next.group = ''
  if (reset) Object.assign(next, { agent: '', q: '', status: '', project: '' })
  if (anchor.startsWith('step-')) next.open = [Number(anchor.slice(5))]
  const target = tasks.find((x) => x.id === id)
  next.follow = !!target && !target.end && !anchor
  history.pushState(next, '')
  state = next
  activate()
  if (id === 'search') input.focus()
}
function back() {
  if (state.depth) history.back()
  else if (selected) go('')
}
addEventListener('popstate', (e) => {
  state = e.state?.scope === scope ? { ...blank(), ...e.state } : blank()
  activate()
})
addEventListener('pagehide', save)
function pageName(id) {
  return id === 'changes'
    ? '文件改动'
    : id === 'search'
      ? '搜索'
      : id === 'summary'
        ? '汇总'
        : id
          ? '任务详情'
          : '首页'
}
const compose = $('#compose'),
  draft = $('#instruction'),
  submit = $('#sendInstruction'),
  hint = $('#composeHint')
const drafts = new Map()
let sending = false
function composer(t) {
  const available = t?.interactive && (!t.end || t.resumable) && !t.compact
  compose.hidden = !available
  if (!available) return
  if (compose.dataset.id !== t.id) {
    compose.dataset.id = t.id
    draft.value = drafts.get(t.id) || ''
    hint.dataset.error = ''
  }
  draft.placeholder = t.question
    ? '回复上方问题，或输入 /cancel 取消'
    : t.end
      ? '继续这个任务，保留之前的上下文…'
      : '追加指令，调整接下来的工作…'
  submit.textContent = sending ? '发送中…' : t.question ? '回复' : t.end ? '继续任务' : '追加指令'
  submit.disabled = sending || !online || !draft.value.trim()
  draft.disabled = sending
  hint.textContent =
    hint.dataset.error ||
    (t.question
      ? '等待回复 · 选项可输入序号'
      : t.waiting
        ? '正在排队 · 可补充要求'
        : t.end
          ? '沿用原模型和' + (t.mode === 'edit' ? '编辑及命令权限' : '只读权限')
          : '在下一次模型处理时生效')
}
draft.oninput = () => {
  drafts.set(compose.dataset.id, draft.value)
  hint.dataset.error = ''
  composer(activeTask())
}
draft.onkeydown = (e) => {
  if (!e.isComposing && e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    compose.requestSubmit()
  }
  e.stopPropagation()
}
compose.onsubmit = async (e) => {
  e.preventDefault()
  const t = activeTask(),
    body = draft.value.trim()
  if (!t || t.id !== compose.dataset.id || !body || sending || !online) return
  sending = true
  composer(t)
  try {
    const r = await demo.request(base + (t.end ? '/resume/' : '/steer/') + t.id, {
      method: 'POST',
      headers: { 'X-Agent-View': scope, 'Content-Type': 'text/plain' },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(35000),
    })
    if (!r.ok) throw Error((await r.text()) || '发送失败，请刷新')
    drafts.delete(t.id)
    if (compose.dataset.id === t.id) {
      draft.value = ''
      hint.dataset.error = ''
      following = true
    }
    notice(t.question ? '已回复' : t.end ? '已继续原会话' : '已接收追加指令')
  } catch (err) {
    if (compose.dataset.id === t.id) hint.dataset.error = err.message || '请检查任务记录后再试'
  } finally {
    sending = false
    composer(activeTask())
    await update()
  }
}
function chromeUI(t) {
  composer(t)
  const showSearch = selected === 'search'
  $('#controls').hidden = !showSearch
  $('#network').hidden = online
  const title = t ? esc(t.title) : '子智能体'
  const hub =
    '<a href="./home.html?return" class="hub" title="所有外部智能体主对话" aria-label="全部主对话">' +
    icon('list') +
    '主对话</a>'
  const html =
    hub +
    (selected || (state.group && state.from === 'summary')
      ? icButton('back', 'back', '返回' + pageName(state.from))
      : '') +
    (t ? avatar(t) : '') +
    (t
      ? '<span class="brand cut">' + title + '</span>'
      : '<button class="brand cut" data-act="home" title="本对话首页">' + title + '</button>') +
    '<span class="fill"></span><span class="meta scope-label" title="' +
    esc(chatName) +
    '">' +
    short +
    '</span>' +
    (selected === 'summary' ? icButton('copy', 'copy', '复制任务汇总') : '') +
    icButton('menu', 'menu', '更多选项')
  if (bar.innerHTML !== html && prior !== html) {
    bar.innerHTML = html
    prior = html
  }
  if (!tabs.children.length)
    tabs.innerHTML = [
      ['home', '本对话'],
      ['search', '搜索'],
      ['summary', '汇总'],
    ]
      .map(
        ([a, n]) =>
          `<button data-act="${a}" title="${n}${a === 'search' ? ' (Ctrl+K)' : ''}">${icon(a)}${n}</button>`,
      )
      .join('')
  for (let el of tabs.children) {
    if (el.dataset.act === (t ? '' : selected || 'home')) el.setAttribute('aria-current', 'page')
    else el.removeAttribute('aria-current')
  }
  document.title = (t ? t.title : pageName(selected)) + ' · 子智能体 ' + short
  if (showSearch) {
    $('#erase').hidden = !input.value
    const select = (key, title, options) =>
      `<select aria-label="${title}" class="${state[key] ? 'used' : ''}" data-field="${key}"><option value="">全部${title}</option>${options.map(([k, v]) => `<option value="${esc(k)}" ${k === state[key] ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`
    const unique = (k, arr) => [...new Set([...arr, state[k]].filter(Boolean))].map((v) => [v, v])
    const html =
      select('status', '状态', Object.entries(states)) +
      select('agent', '模型', unique('agent', tasks.map(model))) +
      select(
        'project',
        '项目',
        unique(
          'project',
          tasks.map((t) => t.project),
        ),
      ) +
      (state.q || state.agent || state.status || state.project
        ? '<button data-act="reset">重置</button>'
        : '')
    if (filters._sig !== html) {
      filters.innerHTML = html
      filters._sig = html
    }
  }
}
function empty(title, description, action = 'home', label = '回到首页') {
  return `<div class="center">${icon(selected === 'search' ? 'search' : 'list')}<strong>${esc(title)}</strong>${esc(description)}<br>${label ? `<button class="pill" data-act="${action}">${label}</button>` : ''}</div>`
}
function taskRow(t, mini = false) {
  const pending = tools(t).filter((x) => x.state === 'run')
  const action = t.end
    ? t.reply || t.events.at(-1)?.detail || t.action
    : pending.length
      ? pending.map((e) => e.label + ' ' + e.detail).join(' · ')
      : t.preview || t.action
  const flag = ['error', 'lost'].includes(t.status),
    tag = t.status === 'done' ? elapsed(t) : states[t.status]
  return `<button class="item" data-task="${t.id}">${avatar(t)}<span class="fill">
 <span class="row"><span class="fill label">${esc(t.title)}</span><span class="row time ${flag ? 'bad' : ''}">${!t.end ? wait : ''}${tag}</span></span>
 ${mini ? '' : `<span class="desc">${esc(action)}</span>`}
 <span class="sub">${esc(model(t))} · ${esc(t.engine)} · ${t.calls} 步${t.files.length ? ' · ' + t.files.length + ' 个文件改动' : ''}${icon('arrow', 'jump')}</span></span></button>`
}
function home() {
  if (!tasks.length)
    return empty('本对话还没有任务', '在当前对话派发外部 Agent 后，进度会显示在这里。', '', '')
  const groups = {
    '': tasks,
    run: tasks.filter((t) => !t.end),
    done: tasks.filter((t) => t.status === 'done'),
    alert: tasks.filter((t) => t.end && t.status !== 'done'),
  }
  const nav =
    '<div class="homebar">' +
    Object.entries({ '': '全部', run: '活跃', done: '已完成', alert: '需关注' })
      .map(
        ([k, v]) =>
          `<button data-group="${k}" aria-pressed="${state.group === k}" class="${state.group === k ? 'active' : ''}">${v}<b>${groups[k].length}</b></button>`,
      )
      .join('') +
    '</div>'
  const list = groups[state.group] || tasks
  const part = (name, arr) =>
    arr.length
      ? `<section class="group"><h2 class="caption">${name} · ${arr.length}</h2>${arr.map((t) => taskRow(t)).join('')}</section>`
      : ''
  return (
    (chatName ? '<div class="chatname" title="' + esc(chatName) + '">' + esc(chatName) + '</div>' : '') +
    nav +
    (list.length
      ? part(
          '活跃',
          list.filter((t) => !t.end),
        ) +
        part(
          '已结束',
          list.filter((t) => t.end),
        )
      : empty('此状态下没有任务', '查看其他状态，或返回完整列表。', 'home', '查看全部任务'))
  )
}
function entries(t) {
  const out = [
    ['任务名称', t.title, 'top'],
    ['模型与项目', [model(t), t.model, t.engine, t.project].join(' · '), 'top'],
  ]
  for (const [i, e] of tools(t).entries())
    out.push([
      '第 ' + (i + 1) + ' 步 · ' + e.label,
      [e.label, e.detail, e.file, e.args, e.output, e.patch].filter(Boolean).join(' '),
      'step-' + i,
    ])
  out.push(
    ['最终答复', t.reply, 'result'],
    ['任务说明', t.prompt, 'top'],
    ['文件改动', t.files.join(' '), 'result'],
  )
  let count = 0
  for (const e of t.events)
    if (
      (e.kind === 'message' && !e.final) ||
      e.kind === 'error' ||
      e.kind === 'plan' ||
      e.kind === 'instruction'
    )
      out.push([e.label, e.detail, 'note-' + count++])
  if (!t.end) out.push(['当前进度', t.preview || t.action, 'result'])
  return out
}
function highlight(s, q) {
  const idx = s.toLowerCase().indexOf(q.toLowerCase())
  if (idx < 0) return esc(s.slice(0, 100))
  const p = Math.max(0, idx - 27),
    end = idx + q.length + 47
  return (
    (p ? '…' : '') +
    esc(s.slice(p, idx)) +
    '<mark>' +
    esc(s.slice(idx, idx + q.length)) +
    '</mark>' +
    esc(s.slice(idx + q.length, end)) +
    (end < s.length ? '…' : '')
  )
}
function search() {
  const q = state.q.trim(),
    hits = []
  for (const t of tasks) {
    if (
      (state.project && state.project !== t.project) ||
      (state.agent && state.agent !== model(t)) ||
      (state.status && state.status !== t.status)
    )
      continue
    if (!q) {
      hits.push(taskRow(t))
      continue
    }
    const matches = entries(t).filter(([name, s]) => s && s.toLowerCase().includes(q.toLowerCase()))
    if (!matches.length) continue
    hits.push(
      `<div class="hit">${taskRow(t, true)}${matches.map(([k, s, d]) => `<button class="match" data-task="${t.id}" data-anchor="${d}"><small>${esc(k)}</small>${highlight(s, q)}</button>`).join('')}</div>`,
    )
  }
  if (!tasks.length) return empty('本对话还没有可搜索的任务', '搜索范围仅限本对话。')
  if (!hits.length) return empty('没有匹配的记录', '尝试其他关键词，或取消筛选。', 'reset', '清空搜索和筛选')
  return (
    '<div class="caption">' + (q ? '匹配任务' : '本对话任务') + ' · ' + hits.length + '</div>' + hits.join('')
  )
}
function report() {
  if (!tasks.length) return empty('还没有可汇总的任务', '任务启动后，结果和文件改动会显示在这里。')
  const n = tasks.filter((t) => t.status === 'done').length,
    a = tasks.filter((t) => !t.end).length,
    f = new Set(tasks.flatMap((t) => t.files.map((x) => t.project + '/' + x)))
  const measured = tasks.filter((t) => t.usage),
    priced = measured.filter((t) => t.usage.usd != null)
  const totals =
    '<div class="caption">累计 ' +
    measured.reduce((sum, t) => sum + t.usage.tokens, 0).toLocaleString() +
    ' tokens（' +
    measured.length +
    '/' +
    tasks.length +
    ' 项有数据） · ' +
    (priced.length
      ? '约 $' + priced.reduce((sum, t) => sum + t.usage.usd, 0).toFixed(5) + '（' + priced.length + ' 项）'
      : '费用未知') +
    '</div>'
  return (
    totals +
    '<div class="hero">' +
    [
      [n, '已完成', 'done'],
      [a, '活跃', 'run'],
      [tasks.length - n - a, '需关注', 'alert'],
      [f.size, '文件改动', 'files'],
    ]
      .map(
        ([i, s, key]) =>
          '<button data-summary-filter="' + key + '"><b>' + i + '</b><small>' + s + '</small></button>',
      )
      .join('') +
    '</div>' +
    tasks
      .map(
        (t) =>
          `<section class="overview">${taskRow(t, true)}<div class="stats">${esc(t.project)} · ${counts(t, tools(t))}${usageText(t)}</div><div class="answer">${rich((t.end ? t.reply : t.preview) || t.events.at(-1)?.detail || t.action)}</div>${t.files
            .map((f) => {
              const i = tools(t).findLastIndex(
                (e) => e.file === f || e.changes?.includes(f) || e.detail === f,
              )
              return `<button class="file" data-task="${t.id}" data-anchor="${i >= 0 ? 'step-' + i : 'result'}">${icon('edit')}<code>${esc(f)}</code>${icon('arrow')}</button>`
            })
            .join('')}</section>`,
      )
      .join('')
  )
}

function changes() {
  const a = tasks.filter((t) => t.files.length)
  if (!a.length) return empty('暂无文件改动', '这里显示工具报告的文件修改。', 'summary', '查看汇总')
  return (
    '<div class="caption">文件改动 · ' +
    a.length +
    ' 个任务</div>' +
    a
      .map(
        (t) =>
          '<section class="overview">' +
          taskRow(t, true) +
          t.files
            .map((f) => {
              const i = tools(t).findLastIndex(
                (e) => e.file === f || e.changes?.includes(f) || e.detail === f,
              )
              return (
                '<button class="file" data-task="' +
                t.id +
                '" data-anchor="' +
                (i >= 0 ? 'step-' + i : 'result') +
                '">' +
                icon('edit') +
                '<code>' +
                esc(f) +
                '</code>' +
                icon('arrow') +
                '</button>'
              )
            })
            .join('') +
          '</section>',
      )
      .join('')
  )
}
function jump(anchor) {
  const el = anchor.startsWith('step-')
    ? feed.querySelector('[data-index="' + Number(anchor.slice(5)) + '"]')
    : anchor.startsWith('note-')
      ? feed.querySelectorAll('.reason')[Number(anchor.slice(5))]
      : anchor === 'result'
        ? feed.querySelector('.summary,.status')
        : null
  if (el) {
    el.classList.add('spot')
    el.scrollIntoView({ block: 'center' })
    following = false
  } else view.scrollTop = 0
}
function render(force = false) {
  if (!loaded && online) return
  const t = activeTask()
  chromeUI(t)
  if (!loaded) {
    signature = ''
    feed.innerHTML = empty('看板连接已断开', '任务可能仍在运行。连接恢复后会自动更新。', 'retry', '重新连接')
    return
  }
  const sig = JSON.stringify([
    chatName,
    selected,
    state.q,
    state.status,
    state.agent,
    state.project,
    state.group,
    ...(t ? [t] : tasks).map((x) => [x.id, x.rev, x.last, x.end, x.status, x.compact]),
  ])
  if (!force && sig === signature) return
  signature = sig
  const y = view.scrollTop
  feed.className = 'body' + (t || selected === 'summary' ? ' thread' : '')
  if (t) {
    const idx = tasks.indexOf(t)
    feed.innerHTML =
      `<div class="crumb"><span class="meta">${esc(model(t))} · ${states[t.status]}</span><span class="right"></span>${idx > 0 ? '<button data-task="' + tasks[idx - 1].id + '">上一项</button>' : ''}${idx < tasks.length - 1 ? '<button data-task="' + tasks[idx + 1].id + '">下一项</button>' : ''}</div>` +
      detail(t)
  } else
    feed.innerHTML =
      selected === 'summary'
        ? report()
        : selected === 'changes'
          ? changes()
          : selected === 'search'
            ? search()
            : !selected
              ? home()
              : empty('这条任务记录已经不可用', '记录可能已被清除或超过保留时间。')
  if (restore) {
    if (state.anchor) {
      jump(state.anchor)
      state.anchor = ''
    } else view.scrollTop = following && t && !t.end ? view.scrollHeight : state.scroll
    restore = false
    if (state.focus)
      Array.from(feed.querySelectorAll('button[data-task]'))
        .find((b) => b.dataset.task + '|' + (b.dataset.anchor || '') === state.focus)
        ?.focus({ preventScroll: true })
  } else view.scrollTop = t && following && !force ? view.scrollHeight : y
  updateDown()
}
function updateDown() {
  const t = activeTask(),
    far = view.scrollHeight - view.clientHeight - view.scrollTop > 70
  $('#down').hidden = !far || (!t && view.scrollTop < 500)
  if (!t) $('#down').hidden = view.scrollTop < 500
  $('#down').textContent = t ? (t.end ? '↓ 最终答复' : '↓ 回到最新') : '↑ 回到顶部'
}
let saveTimer
function later() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 180)
}
view.onscroll = () => {
  if (!restore) {
    following = !!activeTask() && view.scrollHeight - view.scrollTop - view.clientHeight < 40
    updateDown()
    later()
  }
}
function notice(s) {
  $('#notice').textContent = s
  $('#notice').hidden = false
  setTimeout(() => ($('#notice').hidden = true), 1700)
}
function ask(q, p, endpoint) {
  $('#question').textContent = q
  $('dialog p').textContent = p
  $('#confirm').dataset.endpoint = endpoint
  $('dialog').showModal()
}
function menu() {
  const t = activeTask()
  $('#options').innerHTML =
    (t ? '<div class="meta">' + esc(t.engine + ' · ' + model(t) + ' · ' + states[t.status]) + '</div>' : '') +
    (t && !t.end ? '<button class="bad" data-act="stop">停止任务</button>' : '') +
    '<button data-act="retry">刷新任务</button><button data-act="clear" ' +
    (!online || !tasks.some((t) => t.end) ? 'disabled' : '') +
    '>清除本对话已结束记录</button><div class="meta">对话 ' +
    short +
    ' · ' +
    (online ? '本机已连接' : '连接已断开') +
    '<br>步骤保留 30 天，外部任务摘要与答复保留至手动清除</div>'
  $('#options').hidden = !$('#options').hidden
}
function searchChanged() {
  state.scroll = 0
  state.focus = ''
  render(true)
  view.scrollTop = 0
  later()
}
input.oninput = () => {
  state.q = input.value
  searchChanged()
}
filters.onchange = (e) => {
  if (e.target.dataset.field) {
    state[e.target.dataset.field] = e.target.value
    searchChanged()
  }
}
function find() {
  if (selected !== 'search') go('search')
  input.focus()
  input.select()
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'),
    a = b?.dataset.act,
    t = activeTask()
  if (a !== 'menu') $('#options').hidden = true
  if (e.target.closest('summary')) {
    const el = e.target.closest('details'),
      i = +el.dataset.index
    if (el.open) {
      closed.add(i)
      expanded.delete(i)
    } else {
      expanded.add(i)
      closed.delete(i)
    }
    following = false
    later()
    return
  }
  if (!b) return
  if (b.dataset.task) {
    state.focus = b.dataset.task + '|' + (b.dataset.anchor || '')
    go(b.dataset.task, b.dataset.anchor || '')
    return
  }
  if (b.dataset.summaryFilter) {
    const group = b.dataset.summaryFilter
    if (group === 'files') {
      go('changes')
      return
    }
    go('')
    state.group = group
    render(true)
    save()
    return
  }
  if (b.hasAttribute('data-group')) {
    state.group = b.dataset.group
    view.scrollTop = 0
    render(true)
    save()
    return
  }
  switch (a) {
    case 'home':
      go('')
      break
    case 'back':
      back()
      break
    case 'search':
      find()
      break
    case 'summary':
      if (selected === 'summary') view.scrollTop = 0
      else if (selected === 'changes' && state.from === 'summary') back()
      else go('summary')
      break
    case 'menu':
      menu()
      break
    case 'reset':
      state.status = state.agent = state.project = ''
    case 'erase':
      state.q = input.value = ''
      searchChanged()
      input.focus()
      break
    case 'retry':
      await update()
      notice(online ? '已刷新' : '仍未连接')
      break
    case 'expand':
      if (t) {
        const n = tools(t).length,
          close = feed.querySelectorAll('details[open]').length === n
        for (let i = 0; i < n; i++) {
          ;(close ? closed : expanded).add(i)
          ;(close ? expanded : closed).delete(i)
        }
        following = false
        render(true)
        later()
      }
      break
    case 'stop':
      if (t && !t.end) ask('停止当前任务？', '已写入的文件改动会保留。', '/stop/' + t.id)
      break
    case 'clear':
      ask(
        '清除本对话已结束记录？',
        '仅清除本对话各项目已结束的任务。还在运行的任务会保留，失联且进程已退出的记录将清除。已过期的简要记录也会清除。',
        '/clear',
      )
      break
    case 'copy':
      try {
        await navigator.clipboard.writeText(
          t
            ? t.reply
            : tasks
                .map(
                  (x) =>
                    x.title +
                    ' · ' +
                    states[x.status] +
                    '\n' +
                    (x.reply || x.action) +
                    '\n' +
                    x.files.join('\n'),
                )
                .join('\n\n'),
        )
        notice('已复制')
      } catch {
        notice('请手动选择文字复制')
      }
  }
})
$('#down').onclick = () => {
  following = !!activeTask()
  view.scrollTop = following ? view.scrollHeight : 0
  updateDown()
}
document.onkeydown = (e) => {
  if ($('dialog').open || e.isComposing) return
  if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && e.target !== input)) {
    e.preventDefault()
    find()
  } else if (e.key === 'Escape') {
    e.preventDefault()
    if (!$('#options').hidden) $('#options').hidden = true
    else if (e.target === input && input.value) {
      input.value = state.q = ''
      searchChanged()
    } else if (selected) back()
  } else if (e.target === input && e.key === 'Enter') {
    const match = feed.querySelector('.match') || feed.querySelector('[data-task]')
    match?.click()
  }
}
$('#cancel').onclick = () => $('dialog').close()
async function api(url, method = 'GET', headers = {}) {
  const r = await demo.request(base + url, {
    method,
    redirect: 'error',
    cache: 'no-store',
    headers: { 'X-Agent-View': scope, ...headers },
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok && r.status !== 304) throw Error()
  return r
}
$('#confirm').onclick = async () => {
  try {
    await api($('#confirm').dataset.endpoint, 'POST')
    $('dialog').close()
    await update()
  } catch {
    $('dialog p').textContent = '操作未完成，请检查任务状态。'
  }
}
let timer,
  req = 0,
  etag = ''
async function update() {
  clearTimeout(timer)
  const id = ++req
  try {
    const response = await api('/tasks', 'GET', etag ? { 'If-None-Match': etag, 'X-Agent-Delta': '1' } : {})
    if (id !== req) return
    if (response.status === 304) online = true
    else {
      const data = await response.json()
      if (id !== req) return
      const old = new Map(tasks.map((t) => [t.id, t]))
      if (
        data.tasks.some((t) => t.ref && (old.get(t.id)?.rev !== t.rev || old.get(t.id)?.status !== t.status))
      ) {
        etag = ''
        return update()
      }
      data.tasks = data.tasks.map((t) => (t.ref ? old.get(t.id) : t))
      etag = response.headers.get('ETag') || ''
      if (data.scope !== scope || !data.tasks.every((t) => t.scope === scope)) {
        tasks = []
        loaded = false
        throw Error('不匹配的对话')
      }
      chatName = data.name || ''
      tasks = data.tasks
      online = true
      loaded = true
    }
  } catch {
    if (id !== req) return
    online = false
  }
  try {
    if (first) {
      first = false
      activate()
      if (params.get('mode') === 'test' && !compose.hidden && !draft.value) {
        draft.value = demo.example()
        draft.dispatchEvent(new Event('input'))
      }
    } else render()
    const t = activeTask()
    if (t && !t.end && $('#quiet'))
      $('#quiet').textContent =
        Date.now() - t.last > 60000 ? duration(Date.now() - t.last) + ' 没有新事件' : ''
  } finally {
    if (id === req)
      timer = setTimeout(update, document.hidden ? 10000 : tasks.some((t) => !t.end) ? 800 : 3000)
  }
}
update()
