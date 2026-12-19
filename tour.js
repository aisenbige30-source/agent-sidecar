// The public tour uses only the sample data emitted by build.cjs.
const copy = {
  en: {
    kicker: 'Interactive tour  /  Windows',
    title: 'Which agent changed checkout?',
    intro:
      'Follow a duplicate order through the coding agents working alongside Codex. Try the real panel with sample tasks. No install or API key needed.',
    steps: ['Find the chat', 'Inspect the edit', 'Add a test'],
    tips: [
      'Search for checkout in the Chinese panel. Open the match to go straight to the task, or pick the next step here.',
      'Step 3 moves the order key outside the retry loop. Every retry now uses the same key. What happens if the customer clicks twice?',
      'Press 追加指令 to send the sample request. Once the simulated task finishes, use 继续任务 to try another follow-up.',
    ],
    example: 'Please also test two rapid clicks on the Pay button.',
    get: 'Get Agent Sidecar',
    docs: 'Setup guide ↗',
    label: 'Sample data · No model calls',
    reset: '↻ Reset',
    note: 'Pi · DeepSeek / MiniMax · Windows · MIT. The panel uses Simplified Chinese. Refresh to discard your inputs.',
    contribute: 'Contribute ↗',
    screen: 'Interactive dashboard with fictional tasks',
    guide: 'Guided steps',
  },
  zh: {
    kicker: '互动演示  /  Windows',
    title: '哪个 Agent 改了下单逻辑？',
    intro:
      '打开过好几个 Codex 对话，只记得文件名？在真实面板里试着找到重复下单的修复记录，再给 Pi 补一句测试要求。无需安装或密钥。',
    steps: ['找对话', '看改动', '补测试'],
    tips: [
      '搜索 checkout，点命中的对话就能直达任务。也可以直接选「看改动」跳到对应的代码。',
      '展开第 3 步，能看到订单键移到了重试循环外，每次重试都复用同一个键。那连续点两次付款呢？',
      '点「追加指令」发送示例要求。模拟任务结束后，还可以再输入一句话，点「继续任务」试试。',
    ],
    example: '请再补一个连续点击两次付款的回归测试。',
    get: '下载 Agent Sidecar',
    docs: '中文指南 ↗',
    label: '虚构任务 · 不调用模型',
    reset: '↻ 重置',
    note: 'Pi · DeepSeek / MiniMax · Windows · MIT。演示内容只保留在当前页面，刷新即可清除。',
    contribute: '参与贡献 ↗',
    screen: '虚构任务互动看板',
    guide: '分步体验',
  },
  ja: {
    kicker: '操作デモ  /  Windows',
    title: '注文処理を直したのはどのエージェント？',
    intro:
      '複数の Codex の会話からファイル名で作業を探し、修正を確認して Pi にテストを依頼します。インストールも API キーも不要です。',
    steps: ['会話を探す', '差分を見る', 'テストを追加'],
    tips: [
      '中国語の画面で checkout を検索し、該当する会話を開きます。「差分を見る」から直接編集箇所に移動することもできます。',
      '手順 3 で注文キーの生成を再試行ループの外に移しました。支払いボタンを連打したときの動作も確かめてみましょう。',
      '「追加指令」を押すとサンプルの指示を送れます。デモが終わったら「继续任务」で追加の指示も試せます。',
    ],
    example: '支払いボタンを連続で2回押すテストも追加してください。',
    get: 'ダウンロード',
    docs: '日本語ガイド ↗',
    label: '架空のデータ · モデル呼び出しなし',
    reset: '↻ リセット',
    note: 'Pi · DeepSeek / MiniMax · Windows · MIT。画面は簡体字中国語です。再読み込みで入力内容が消えます。',
    contribute: '開発に参加 ↗',
    screen: '架空のタスクを使った操作デモ',
    guide: '操作手順',
  },
}
const el = (id) => document.getElementById(id)
const screenFrame = el('screen')
const url = new URL(location.href)
const preferred = (url.searchParams.get('lang') || navigator.language).split('-')[0]
let lang = ['en', 'zh', 'ja'].includes(preferred) ? preferred : 'en'
let step = 0
let groups
const store = new Map()
const memory = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, val) => store.set(key, String(val)),
}
function resetData() {
  store.clear()
  const shift = Date.now() - snapshot.captured
  groups = structuredClone(snapshot.groups)
  for (const g of groups)
    for (const t of g.tasks) {
      for (const e of [t, ...t.events])
        for (const k of ['time', 'beat', 'start', 'end']) if (e[k]) e[k] += shift
    }
}
function select(i) {
  step = i
  el('tip').textContent = copy[lang].tips[i]
  Array.from(el('steps').children).forEach((b, j) => b.setAttribute('aria-pressed', j === i))
}
function show(i) {
  const t = groups[0].tasks[0]
  if (i && t?.id !== snapshot.groups[0].tasks[0].id) resetData()
  const focus = groups[0].tasks[0]
  screenFrame.src = i
    ? './panel.html?chat=' + focus.scope + '&mode=' + (i === 1 ? 'edit' : 'test') + '#task=' + focus.id
    : './home.html?start'
  select(i)
}
function translate(next) {
  lang = next
  const c = copy[lang]
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang
  document.title = 'Agent Sidecar · ' + c.title
  for (const id of ['kicker', 'title', 'intro', 'get', 'docs', 'label', 'reset', 'note', 'contribute'])
    el(id).textContent = c[id]
  el('docs').href =
    'https://github.com/aisenbige30-source/agent-sidecar/blob/main/' +
    { zh: 'README.zh-CN.md', en: 'README.md', ja: 'README.ja.md' }[lang]
  screenFrame.title = c.screen
  el('steps').setAttribute('aria-label', c.guide)
  el('steps').replaceChildren(
    ...c.steps.map((label, i) => {
      const b = document.createElement('button')
      const num = document.createElement('span')
      num.textContent = '0' + (i + 1)
      b.append(num, label)
      b.onclick = () => show(i)
      return b
    }),
  )
  for (const b of el('languages').children) {
    b.setAttribute('aria-pressed', b.dataset.lang === lang)
    b.onclick = () => {
      url.searchParams.set('lang', b.dataset.lang)
      history.replaceState(null, '', url)
      translate(b.dataset.lang)
    }
  }
  const draft = screenFrame.contentDocument?.getElementById('instruction')
  if (draft && Object.values(copy).some((v) => v.example === draft.value)) {
    draft.value = c.example
    draft.dispatchEvent(new Event('input'))
  }
  select(step)
}

function result(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
}
function list(query) {
  return groups
    .filter((g) => g.tasks.length)
    .map(({ scope, name, tasks, project }) => {
      const hit =
        query &&
        tasks.find((t) =>
          JSON.stringify([t.title, t.prompt, t.reply, t.events]).toLowerCase().includes(query),
        )
      return {
        scope,
        name,
        projects: [project],
        models: [...new Set(tasks.map((t) => t.model))],
        total: tasks.length,
        available: tasks.length,
        active: tasks.filter((t) => !t.end).length,
        alert: tasks.filter((t) => t.end && t.status !== 'done').length,
        latest: Math.max(...tasks.map((t) => t.end || t.start)),
        hitId: hit?.id,
        hit: hit?.title || '',
      }
    })
}
// A local function replaces the HTTP transport. There is no proxy or fallback.
function request(path, opts = {}) {
  if (path === './index')
    return result(list(decodeURIComponent(opts.headers['X-Agent-Search'] || '').toLowerCase()))
  const [scope, action, id] = path.split('/')
  const g = groups.find((row) => row.scope === scope)
  if (!g) return result(null, 404)
  if (action === 'tasks')
    return result({
      scope,
      name: g.name,
      tasks: g.tasks.map((t) => ({ ...t, beat: Date.now(), rev: t.events.length + '-' + t.status })),
    })
  if (opts.method !== 'POST') return result(null, 405)
  if (action === 'clear') {
    g.tasks = g.tasks.filter((t) => !t.end)
    return result(true)
  }
  const t = g.tasks.find((item) => item.id === id)
  if (!t || !['stop', 'resume', 'steer'].includes(action)) return result(null, 404)
  t.end = Date.now()
  t.status = action === 'stop' ? 'stop' : 'done'
  t.resumable = true
  for (const e of t.events)
    if (e.state === 'run') {
      e.state = action === 'stop' ? 'stop' : 'done'
      e.ms = 2300
    }
  if (action !== 'stop') {
    if (action === 'resume') t.round++
    t.events.push({
      time: t.end,
      kind: 'instruction',
      label: action === 'steer' ? '已追加指令' : '继续任务',
      detail: String(opts.body).slice(0, 16000),
    })
    t.reply = '演示完成。已记录本次模拟指令，未调用模型或执行任何命令。'
    select(2)
  }
  return result(true)
}

window.tour = { request, memory, example: () => copy[lang].example }
el('reset').onclick = () => {
  resetData()
  show(0)
}
screenFrame.addEventListener('load', () => {
  const doc = screenFrame.contentDocument
  if (doc?.getElementById('q')) select(0)
  else if (doc?.getElementById('compose'))
    select(new URL(doc.URL).searchParams.get('mode') === 'test' ? 2 : 1)
})
resetData()
translate(lang)
show(0)
