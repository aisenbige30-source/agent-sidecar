const $ = (s) => document.querySelector(s),
  q = $('#q'),
  rows = $('#rows')
const paths = {
  search: 'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 5 5 6',
  all: 'M8 17H6l-3 3V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v4M7 9h7m-7 4h3M16 12a4.5 4.5 0 1 0 0 9h5l-1.1-2A4.5 4.5 0 0 0 16 12Z',
  active: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M7 9l3 3-3 3m6 0h4',
  alert: 'M12 3a9 9 0 1 0 .01 0M12 7v6m0 3h.01',
  fav: 'm12 2 3.1 6.4 7 1-5.1 5 1.2 7L12 18l-6.2 3.4 1.2-7-5.1-5 7-1z',
  chat: 'M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9l-5 3v-4a3 3 0 0 1-1-2V7a3 3 0 0 1 3-3Zm1 5h10M7 13h6',
  reload: 'M20 11a8 8 0 1 0-1 5M20 4v7h-7',
  x: 'M6 6l12 12M6 18 18 6',
  help: 'M12 3a9 9 0 1 0 .01 0M12 11v5m0-9h.01',
}
const icon = (n) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" stroke="currentColor" fill="none"><path d="${paths[n]}"/></svg>`
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
for (const [id, n] of Object.entries({ refresh: 'reload', glass: 'search', erase: 'x', help: 'help' }))
  $('#' + id).innerHTML = icon(n)
const labels = { all: '全部对话', active: '运行中', alert: '需关注', fav: '已收藏' }
const stored = history.state?.hub ? history.state : {}
let group = labels[stored.group] ? stored.group : 'all',
  items = [],
  fav = new Set(),
  restore = true,
  restoreSearchFocus = false,
  sort = stored.sort || 'recent',
  online = false
try {
  fav = new Set(JSON.parse(localStorage.getItem('cc-favorites-v1') || '[]'))
} catch {}
$('#children').checked = !!stored.children
q.value = stored.query || ''
$('#sort').value = sort
function save() {
  history.replaceState(
    { hub: true, children: $('#children').checked, query: q.value, group, sort, y: window.scrollY },
    '',
  )
}
function saveBeforeLink(keyboard) {
  save()
  try {
    const view = { ...history.state, focusSearch: keyboard && !!q.value }
    sessionStorage.setItem('cc-home-view', JSON.stringify(view))
  } catch {}
}
if (!stored.hub && new URLSearchParams(location.search).has('return')) {
  try {
    const s = JSON.parse(sessionStorage.getItem('cc-home-view'))
    if (s?.hub) {
      restoreSearchFocus = s.focusSearch
      Object.assign(stored, s)
      $('#children').checked = !!s.children
      q.value = s.query
      group = s.group
      sort = s.sort
      $('#sort').value = sort
    }
  } catch {}
  history.replaceState(stored, '', '/conversations/')
}
const friendly = (m) => ({ 'deepseek-v4-pro': 'DeepSeek Pro', 'deepseek-flash': 'DeepSeek Flash' })[m] || m
const clean = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[\s._-]/g, '')
function mark(s) {
  const word = q.value.trim(),
    i = s.toLowerCase().indexOf(word.toLowerCase())
  if (!word || i < 0) return esc(s)
  return (
    esc(s.slice(0, i)) +
    '<mark>' +
    esc(s.slice(i, i + word.length)) +
    '</mark>' +
    esc(s.slice(i + word.length))
  )
}
function when(ts) {
  const date = new Date(ts),
    now = new Date(),
    clock = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  if (date.toDateString() === now.toDateString()) return '今天 ' + clock
  now.setDate(now.getDate() - 1)
  if (date.toDateString() === now.toDateString()) return '昨天 ' + clock
  return date.toLocaleDateString('zh-CN') + ' ' + clock
}
function card(t) {
  const on = fav.has(t.scope),
    sub = t.models.map(friendly).join(' · '),
    status = t.active ? `<span class="active">${t.active} 运行中</span>` : ''
  const project = t.projects.find((x) => clean(x).includes(clean(q.value))) || t.projects[0] || ''
  return `<div class="entry"><a href="/c/${t.scope}/${t.hitId && clean(q.value) === hitQuery ? '#task=' + t.hitId : ''}" title="${esc(t.name)}"><span class="badge">${icon('chat')}</span>
 <div class="flex"><div class="name">${t.child ? '子线程 · ' : ''}${mark(t.name.length > 48 ? t.name.slice(0, 48) + '…' : t.name)}</div>${t.hit && clean(q.value) === hitQuery ? '<div class="meta">命中任务 · ' + mark(t.hit) + '</div>' : ''}<div class="models">${mark(sub)}</div>
 <div class="meta"><span>${when(t.latest)}</span>· <span>${t.total} 个任务</span>${status}${t.alert ? '<span class="warn">' + t.alert + ' 需关注</span>' : ''}${!t.available ? '<span>仅简要记录</span>' : ''}${t.archived ? '<span>已归档</span>' : ''}</div>
 <div class="meta">${project ? mark(project) + ' · ' : ''}${t.scope.slice(0, 6).toUpperCase()}</div></div></a>
 <button class="fav ic ${on ? 'chosen' : ''}" data-fav="${t.scope}" aria-pressed="${on}" aria-label="${on ? '取消收藏' : '收藏'}此对话" title="${on ? '取消收藏' : '收藏'}">${icon('fav')}</button></div>`
}
function set(el, html) {
  if (el._html !== html) {
    el.innerHTML = html
    el._html = html
  }
}
function draw() {
  const word = clean(q.value),
    found = items.filter(
      (t) =>
        (!t.child || $('#children').checked) &&
        (!word ||
          (t.hit && hitQuery === word) ||
          [t.name, t.scope.slice(0, 6), ...t.projects, ...t.models, ...t.models.map(friendly)].some((v) =>
            clean(v).includes(word),
          )),
    )
  const groups = {
    all: found,
    active: found.filter((t) => t.active),
    alert: found.filter((t) => t.alert),
    fav: found.filter((t) => fav.has(t.scope)),
  }
  let show = groups[group] || found
  show.sort((a, b) =>
    sort === 'name'
      ? a.name.localeCompare(b.name, 'zh-CN')
      : sort === 'busiest'
        ? b.total - a.total || b.latest - a.latest
        : b.latest - a.latest,
  )
  $('#erase').hidden = !q.value
  const visible = items.filter((t) => !t.child || $('#children').checked)
  $('#stats').textContent = visible.length
    ? visible.length +
      ' 个对话 · ' +
      visible.reduce((s, x) => s + x.total, 0) +
      ' 个外部任务 · ' +
      visible.reduce((s, x) => s + x.active, 0) +
      ' 个运行中'
    : '查找使用过外部智能体的 Codex 对话'
  set(
    $('#tiles'),
    Object.entries(labels)
      .map(
        ([k, n]) =>
          `<button class="tile" data-group="${k}" aria-pressed="${group === k}"><span class="row">${icon(k)}<span class="num">${groups[k].length}</span></span><strong>${n}</strong></button>`,
      )
      .join(''),
  )
  $('#headline').innerHTML =
    (word ? '搜索结果' : group === 'all' ? (sort === 'recent' ? '最近对话' : '对话列表') : labels[group]) +
    '<span>' +
    show.length +
    '</span>'
  $('#controls').hidden = group === 'all' && !word
  $('#scope').textContent = labels[group] + (word ? ' · ' + show.length + ' 条匹配' : '')
  set(rows, show.map(card).join(''))
  $('#empty').hidden = !!show.length
  if (!show.length) {
    let [heading, explain] = !online
      ? ['暂时无法连接', '点击右上角刷新重试。']
      : !items.length
        ? ['暂无外部任务记录', '在 Codex 对话中使用跟踪入口派发外部智能体后，对话会出现在这里。']
        : word
          ? ['没找到匹配的对话', '试试其他关键词，或清除筛选。']
          : group === 'fav'
            ? ['还没有收藏', '点击对话右侧的星标，即可在这里快速找到它。']
            : group === 'active'
              ? ['当前没有运行中的任务', '有新进展时这里会自动更新。']
              : ['暂无需关注的任务', '失败、停止或失去连接的任务会出现在这里。']
    set(
      $('#empty'),
      `<strong>${heading}</strong>${explain}<br>${items.length ? '<button class="pill" id="showAll">查看全部对话</button>' : ''}`,
    )
  }
  if (restore && online) {
    restore = false
    window.scrollTo(0, stored.y || 0)
    if (restoreSearchFocus && document.activeElement === document.body) q.focus()
  }
}
function reset() {
  clearTimeout(timer)
  timer = setTimeout(refresh, 0)
  group = 'all'
  q.value = ''
  draw()
  save()
  q.focus()
}
document.onclick = (e) => {
  const link = e.target.closest('a')
  if (link) saveBeforeLink(e.detail === 0 || link.matches(':focus-visible'))
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.group) {
    group = b.dataset.group
    draw()
    save()
  }
  if (b.dataset.fav) {
    let key = b.dataset.fav
    if (fav.has(key)) fav.delete(key)
    else fav.add(key)
    try {
      localStorage.setItem('cc-favorites-v1', JSON.stringify([...fav]))
    } catch {}
    draw()
  }
  if (['reset', 'showAll'].includes(b.id)) reset()
  if (b.id === 'erase') {
    q.value = ''
    draw()
    save()
    q.focus()
  }
  if (b.id === 'help') {
    $('#info').hidden = !$('#info').hidden
    b.setAttribute('aria-expanded', !$('#info').hidden)
  }
  if (b.id === 'refresh') refresh()
}
q.oninput = () => {
  draw()
  save()
  clearTimeout(timer)
  timer = setTimeout(refresh, 220)
}
$('#children').onchange = () => {
  draw()
  save()
}
$('#sort').onchange = (e) => {
  sort = e.target.value
  draw()
  save()
}
document.onkeydown = (e) => {
  if (e.isComposing) return
  if (e.key === '/' && e.target !== q) {
    e.preventDefault()
    q.focus()
    q.select()
  } else if (e.key === 'Escape') {
    if (q.value || group !== 'all') reset()
    else q.blur()
  } else if (e.key === 'Enter' && e.target === q) rows.querySelector('a')?.click()
}
window.onpagehide = save
let seq = 0,
  timer,
  hitQuery = ''
async function refresh() {
  clearTimeout(timer)
  let id = ++seq,
    query = q.value.trim().slice(0, 200)
  try {
    const r = await fetch('./index', {
      headers: { 'X-Agent-View': 'directory-v1', 'X-Agent-Search': encodeURIComponent(query) },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    if (!r.ok) throw Error()
    const list = await r.json()
    if (seq !== id) return
    hitQuery = clean(query)
    items = list.filter((t) => /^[0-9a-f]{32}$/.test(t.scope))
    online = true
  } catch {
    if (seq !== id) return
    online = false
  }
  $('#net').textContent = online ? '本机已连接' : '已断开 · 重连中'
  $('#net').className = online ? '' : 'off'
  draw()
  timer = setTimeout(refresh, document.hidden ? 15000 : items.some((t) => t.active) ? 1800 : 4200)
}
window.onpageshow = () => refresh()
document.onvisibilitychange = () => {
  if (!document.hidden) refresh()
}
refresh()
