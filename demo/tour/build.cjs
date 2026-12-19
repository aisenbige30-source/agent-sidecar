// Run from the checkout with Node 24+. Only sample assets go into dist/.
const { createDemo } = require('../server.cjs')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../..')
const dir = path.join(root, 'dist')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')
const write = (name, body) => fs.writeFileSync(path.join(dir, name), body)
function change(src, from, to) {
  const result = src.replaceAll(from, to)
  if (result === src) throw Error('Panel source changed. Check the tour mapping for ' + from)
  return result
}
async function sample() {
  const server = createDemo()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const get = async (suffix) => {
      const r = await fetch('http://127.0.0.1:' + server.address().port + suffix, { redirect: 'error' })
      if (!r.ok) throw Error('Sample data unavailable')
      return r.json()
    }
    const groups = []
    for (const g of await get('/conversations/index')) {
      const item = await get('/c/' + g.scope + '/tasks')
      groups.push({ ...item, project: g.projects[0] })
    }
    return { captured: Date.now(), groups }
  } finally {
    server.close()
  }
}
async function build() {
  fs.mkdirSync(dir, { recursive: true })
  write('cover.png', fs.readFileSync(path.join(__dirname, 'cover.png')))
  for (const name of ['index.html', 'tour.css', 'tour.js', 'mark.svg']) write(name, read('demo/tour/' + name))
  write('sample.js', 'const snapshot = ' + JSON.stringify(await sample(), null, 2) + '\n')
  write('.nojekyll', '')
  const csp =
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; img-src data:; form-action 'none'; base-uri 'none'\">"
  for (const name of ['home', 'panel']) {
    let html = change(read(name + '.html'), '<head>', '<head>\n    ' + csp)
    if (name === 'home')
      html = change(
        html,
        '</style>',
        `
      header { height: 42px }
      #hero { padding: 4px 1px 10px }
      #hero h1 { font-size: 24px }
      #hero p { margin-top: 2px }
      #field { height: 46px }
      section, #convos { margin-top: 10px }
      .top { margin-bottom: 6px }
      .tile { min-height: 62px; padding: 8px 12px; gap: 3px; border-radius: 13px }
      @media(min-width:440px){ #tiles { grid-template-columns: repeat(4, minmax(0, 1fr)) } }
    </style>`,
      )
    html = html
      .replace('仅显示有外部智能体记录的主对话 · 本机数据', '演示数据 · 仅在本页有效')
      .replace(/仅收录经本机跟踪入口[^<]+/, '这里是虚构的演示对话。点击「重置」或刷新整页可以恢复。')
      .replace(
        '<textarea id="instruction"',
        '<textarea autocomplete="off" spellcheck="false" id="instruction"',
      )
    write(name + '.html', html)
  }
  let home = read('home.js'),
    panel = read('panel.js')
  const prefix =
    "if (window === parent || !parent.tour) { location.replace('./'); throw Error('Open the tour first') }\nconst demo = parent.tour\n"
  home = change(home, 'fetch(', 'demo.request(')
  home = change(home, '/c/${t.scope}/', './panel.html?chat=${t.scope}')
  home = change(home, '/conversations/', './home.html')
  home = change(
    home,
    "q.value = stored.query || ''",
    "q.value = stored.query ?? (location.search === '?start' ? 'checkout' : '')",
  )
  home = change(home, 'localStorage.', 'demo.memory.')
  home = change(home, 'sessionStorage.', 'demo.memory.')
  home = change(home, '本机已连接', '演示中')
  panel = change(panel, 'fetch(', 'demo.request(')
  panel = change(
    panel,
    panel.split('\n')[0],
    "const params = new URLSearchParams(location.search)\nconst scope = params.get('chat')?.match(/^[a-f0-9]{32}$/)?.[0]",
  )
  panel = change(panel, "location.origin + '/c/' + scope", 'scope')
  panel = change(panel, '/conversations/?return', './home.html?return')
  panel = change(
    panel,
    "history.replaceState(state, '', location.pathname)",
    [
      "if (params.get('mode') === 'edit') { state.open = [2]; state.anchor = 'step-2' }",
      "  if (params.get('mode') === 'test') state.follow = true",
      "  history.replaceState(state, '', location.pathname+location.search)",
    ].join('\n'),
  )
  panel = change(
    panel,
    '      activate()\n    } else render()',
    [
      '      activate()',
      "      if (params.get('mode') === 'test' && !compose.hidden && !draft.value) {",
      '        draft.value = demo.example()',
      "        draft.dispatchEvent(new Event('input'))",
      '      }',
      '    } else render()',
    ].join('\n'),
  )
  write('home.js', prefix + home)
  write('panel.js', prefix + panel)
  console.log('Tour built with fictional tasks in dist/')
}
build().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
