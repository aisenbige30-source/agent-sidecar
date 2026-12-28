// Optional maintainer check. Requires Playwright and a Chromium installation.
const { createDemo } = require('./server.cjs')
const { chromium } = require(process.env.CC_TEST_PLAYWRIGHT || 'playwright')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

async function checkKeyboardSearch(p, site) {
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto(site + '/conversations/')
  await p.waitForSelector('.entry a')
  await p.keyboard.press('/')
  await p.keyboard.type('checkout')
  const hit = p.locator('.entry a[href*="#task="]')
  await hit.waitFor()
  assert.equal(await p.locator('.entry').count(), 1)
  const target = await hit.getAttribute('href')
  const name = await hit.locator('.name').innerText()

  // Enter opens the first hit directly. Also exercise the link in the natural Tab order.
  for (const from of ['search', 'result']) {
    if (from === 'result') {
      const link = p.locator('.entry a:focus')
      const limit = await p.locator('a, button, input, select').count()
      for (let i = 0; i < limit && !(await link.count()); i++) await p.keyboard.press('Tab')
      assert.ok(await link.count(), 'the matching conversation is reachable by Tab')
    }
    await p.keyboard.press('Enter')
    await p.waitForSelector('#instruction')
    assert.equal(await p.evaluate(() => history.state.id), target.split('#task=')[1])
    await p.keyboard.press('Tab')
    assert.ok(await p.locator('.hub:focus').count())
    await p.keyboard.press('Enter')

    await hit.waitFor()
    assert.equal(await p.locator('#q').inputValue(), 'checkout')
    assert.equal(await hit.getAttribute('href'), target)
    assert.equal(await hit.locator('.name').innerText(), name)
    assert.ok(await hit.evaluate((a) => a.getBoundingClientRect().top < innerHeight))
    assert.ok(await p.locator('#q:focus').count(), 'return focus to the search field')
  }
}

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
    await p.locator('.hub').click()
    await p.waitForSelector('.entry a')
    assert.equal(await p.locator('#q:focus').count(), 0, 'a mouse click should not focus the search field')
    await checkKeyboardSearch(p, site)
    assert.deepEqual(errors, [])
    console.log('PASS demo, task detail, steer, resume, deep link and keyboard search return')
  } finally {
    await browser?.close()
    server.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
