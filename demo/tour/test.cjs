// Optional browser integration test. Only the generated site is served.
const { chromium } = require(process.env.CC_TEST_PLAYWRIGHT || 'playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const root = path.resolve(__dirname, '../../dist')
const types = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  svg: 'image/svg+xml',
  png: 'image/png',
}
const server = http.createServer((req, res) => {
  const file = new URL(req.url, 'http://localhost').pathname.split('/').pop() || 'index.html'
  const type = types[file.split('.').pop()]
  if (!/^[a-z]+\.(html|css|js|svg|png)$/.test(file) || !type || !fs.existsSync(path.join(root, file))) {
    res.writeHead(404)
    return res.end()
  }
  res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' })
  res.end(fs.readFileSync(path.join(root, file)))
})
async function main() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const site = 'http://127.0.0.1:' + server.address().port + '/agent-sidecar/'
  let browser
  try {
    browser = await chromium.launch({ executablePath: process.env.CC_TEST_CHROME || undefined })
    for (const [width, height, lang] of [
      [1366, 900, 'en'],
      [390, 844, 'zh'],
      [768, 900, 'ja'],
    ]) {
      const errors = []
      const p = await browser.newPage({ viewport: { width, height }, colorScheme: 'dark' })
      p.setDefaultTimeout(4500)
      p.on('pageerror', (e) => {
        errors.push(e.message)
        console.error(e.message)
      })
      p.on('console', (m) => {
        if (m.type() === 'error') {
          errors.push(m.text())
          console.error(m.text())
        }
      })
      await p.route('**/*', (route) => {
        const r = route.request()
        if (r.url().startsWith(site) && r.method() === 'GET' && !/xhr|fetch/.test(r.resourceType()))
          return route.continue()
        errors.push('Unexpected request ' + r.resourceType())
        return route.abort()
      })
      await p.goto(site + '?lang=' + lang)
      const frame = p.frameLocator('#screen')
      const match = frame.locator('.entry a')
      await match.waitFor()
      assert.equal(await frame.locator('#q').inputValue(), 'checkout')
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
      assert.ok(await match.evaluate((e) => e.getBoundingClientRect().top < window.innerHeight - 30))
      if (process.env.CC_TOUR_SHOTS)
        await p.screenshot({
          path: path.join(process.env.CC_TOUR_SHOTS, 'tour-' + lang + '.png'),
          fullPage: true,
        })
      await match.click()
      await frame.locator('#instruction').waitFor()
      await frame.locator('.hub').click()
      await match.waitFor()
      assert.equal(await frame.locator('#q').inputValue(), 'checkout')
      await p.locator('#steps button').nth(1).click()
      await frame.locator('[data-index="2"][open]').waitFor()
      assert.ok((await frame.locator('[data-index="2"]').innerText()).includes('const key'))
      if (process.env.CC_TOUR_SHOTS && lang === 'zh')
        await p.screenshot({ path: path.join(process.env.CC_TOUR_SHOTS, 'tour-edit.png'), fullPage: true })
      await p.locator('#steps button').nth(2).click()
      await frame.locator('#sendInstruction:enabled').waitFor()
      assert.ok((await frame.locator('#instruction').inputValue()).length > 5)
      await frame.locator('#sendInstruction').click()
      await frame.locator('#sendInstruction:text-is("继续任务")').waitFor()
      await frame.locator('#instruction').fill('Try again with a timer')
      await frame.locator('#sendInstruction').click()
      await frame.locator('.task:text-is("Try again with a timer")').waitFor()
      await p.locator('#reset').click()
      await match.waitFor()
      await frame.locator('#erase').click()
      await frame.locator('.entry').nth(3).waitFor()
      await frame.locator('.entry a').first().click()
      await frame.locator('button.item').first().waitFor()
      await p.locator('[data-lang=ja]').click()
      assert.match(await p.locator('#docs').getAttribute('href'), /README.ja.md$/)
      assert.deepEqual(errors, [])
      console.log(
        'PASS',
        width,
        lang,
        'search, open, back, diff, steer, resume, reset, language and request isolation',
      )
      await p.close()
    }
  } finally {
    await browser?.close()
    server.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
