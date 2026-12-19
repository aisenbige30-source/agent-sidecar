// Optional maintainer check. Requires Playwright and a Chromium installation.
const { createDemo } = require('./server.cjs')
const { chromium } = require(process.env.CC_TEST_PLAYWRIGHT || 'playwright')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

async function main() {
  const server = createDemo()
  let browser
  const dir = path.join(__dirname, '..', 'docs', 'images')
  fs.mkdirSync(dir, { recursive: true })
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const site = 'http://127.0.0.1:' + server.address().port
    browser = await chromium.launch({ executablePath: process.env.CC_TEST_CHROME || undefined })
    const p = await browser.newPage({
      viewport: { width: 540, height: 979 },
      colorScheme: 'dark',
      deviceScaleFactor: 1.5,
    })
    p.setDefaultTimeout(8000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.route('**/*', (route) =>
      route
        .request()
        .url()
        .startsWith(site + '/')
        ? route.continue()
        : route.abort(),
    )
    const shot = async (name) => {
      await p.mouse.move(0, 0)
      await p.screenshot({ path: path.join(dir, name + '.png'), animations: 'disabled' })
    }
    await p.goto(site)
    await p.waitForSelector('.entry a')
    await shot('conversations')
    await p.locator('.entry a').first().click()
    await p.waitForSelector('button.item')
    await p.setViewportSize({ width: 540, height: 700 })
    await shot('tasks')
    await p.locator('button.item').first().click()
    await p.waitForSelector('#instruction')
    await p.locator('[data-index="2"] summary').click()
    await p.evaluate(() => (document.querySelector('#view').scrollTop = 0))
    await p.setViewportSize({
      width: 540,
      height: Math.ceil(
        await p.evaluate(
          () =>
            innerHeight +
            document.querySelector('#view').scrollHeight -
            document.querySelector('#view').clientHeight,
        ),
      ),
    })
    await shot('timeline')
    await p.fill('#instruction', 'Add a regression test')
    await p.click('#sendInstruction')
    await p.waitForSelector('.summary')
    await p.waitForSelector('#sendInstruction:text-is("继续任务")')
    await p.fill('#instruction', 'Include the timeout case')
    await p.click('#sendInstruction')
    await p.waitForSelector('.task:text-is("Include the timeout case")')
    await p.goto(site + '/conversations/')
    await p.fill('#q', '回归测试')
    await p.waitForSelector('.meta:text("命中任务")')
    assert.equal(await p.locator('.entry').count(), 1)
    await p.locator('.entry a').click()
    await p.waitForSelector('.summary')
    assert.deepEqual(errors, [])
    console.log('PASS demo, task detail, steer, resume, search and deep link')
  } finally {
    await browser?.close()
    server.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
