import { chromium, firefox, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const base = process.env.URL || 'http://localhost:4297/'
const duration = Number(process.env.SECONDS || 60) * 1000
mkdirSync('test-results', { recursive: true })
const browserType = process.env.BROWSER || 'chrome'
const engine = { firefox, webkit }[browserType] || chromium
const browser = await engine.launch(
  engine === chromium
    ? {
        channel: browserType === 'chromium' ? undefined : browserType,
        args: ['--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
      }
    : {},
)
async function play(phone) {
  const key = browserType + (phone ? '-phone' : '-desktop')
  const context = await browser.newContext({
    viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 810 },
    hasTouch: phone,
    ...(phone && engine !== firefox ? { isMobile: true } : {}),
    serviceWorkers: process.env.OFFLINE ? 'allow' : 'block',
  })
  const page = await context.newPage(),
    errors = []
  page.setDefaultTimeout(15000)
  page.on('requestfailed', (r) => console.log(key, 'request failed', r.url(), r.failure()?.errorText))
  page.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url())
  })
  page.on('pageerror', (e) => {
    console.log(key, e.message.slice(0, 260))
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(key, m.text().slice(0, 200))
    }
  })
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    let calls = 0,
      tris = 0
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const original = gl[name]
      gl[name] = function (...args) {
        calls++
        if (args[0] === 4)
          tris +=
            ((name.includes('Arrays') ? args[2] : args[1]) * (name.endsWith('Instanced') ? args.at(-1) : 1)) /
            3
        return original.apply(this, args)
      }
    }
    const stats = (window.stats = [])
    function record(now) {
      if (calls) stats.push({ time: now, calls, tris })
      calls = tris = 0
      requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  })
  const shot = async (name) =>
    page.screenshot({ path: 'test-results/' + key + '-' + name + '.png', timeout: 15000 })
  const click = async (name) => page.getByRole('button', { name, exact: true }).click()
  const mark = async () =>
    assert.ok(
      await page.locator('#ui>.mark').evaluate((m) => {
        const r = m.getBoundingClientRect()
        return (
          r.right <= innerWidth &&
          r.bottom <= innerHeight &&
          document.elementFromPoint(r.x + 3, r.y + 4) === m
        )
      }),
    )
  await page.goto(base)

  await page.getByText('New tour', { exact: true }).waitFor()
  await mark()
  await shot('title')
  await click('New tour')
  await page.locator('#seed').fill('hijol-5141')
  await shot('setup')
  await click('Morning board')
  await page.getByText('Choose where to start').waitFor()
  await mark()
  await shot('morning')
  await page.getByRole('button', { name: /2 Dighinala/ }).click()
  await page.getByText('Landed', { exact: true }).waitFor()
  await page.waitForTimeout(1200)
  await mark()
  await shot('start')
  const initialBytes = await page.evaluate(() =>
    performance.getEntriesByType('resource').reduce((s, r) => s + r.transferSize, 0),
  )
  console.log(key, 'first bytes', initialBytes)
  assert.ok(initialBytes < 5000000)
  await click('Load up')
  await page.getByText('Ready · Space').waitFor()
  await shot('load')
  await click('Ready · Space')
  await page.getByRole('button', { name: /Board ·/ }).click()
  await page.getByText('5/10').waitFor()
  const start = Date.now()
  const state = () =>
    page.evaluate(
      () =>
        Object.keys(localStorage)
          .filter((k) => k.startsWith('pokkhiraj.run.'))
          .map((k) => JSON.parse(localStorage[k]))
          .sort((a, b) => b.n - a.n)
          .map((o) => JSON.parse(o.body))[0],
    )
  await page.waitForTimeout(3300)
  await page.locator('#nav button').click()
  await page.waitForTimeout(3800)
  await shot('flight')
  let target = 0
  while (Date.now() - start < duration) {
    await page.waitForTimeout(1500)
    const s = await state()
    if (s.D.over) break
    if (!target && (await page.locator('.call').count())) {
      await shot('call')
      await page.locator('.call').first().click()
      target = 1
    }
    if (target === 1 && s.D.heli.at.startsWith('post') && s.f.landed) {
      await shot('post')
      target = 2
      await page.locator('#nav button').click()
    } else if (target === 2 && s.D.heli.at.startsWith('camp') && s.f.landed) {
      target = 3
      await page.getByRole('button', { name: /Board ·/ }).click()
    }
  }
  await mark()
  await shot('end')
  if (!process.env.QUICK) {
    if (await page.getByText('Landed', { exact: true }).isVisible()) await page.locator('#nav button').click()
    await page.waitForTimeout(1800)

    const frames = await page.evaluate(() => window.stats.slice(15))
    if (frames.length)
      console.log(
        key,
        'fps',
        Math.round((frames.length * 1000) / (frames.at(-1).time - frames[0].time)),
        'peak draws',
        Math.max(...frames.map((f) => f.calls)),
        'peak triangles',
        Math.round(Math.max(...frames.map((f) => f.tris))),
      )

    if (process.env.OFFLINE) {
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
      await context.setOffline(true)
    }
    // Use the actual pagehide save, including every frame up to the navigation.
    await page.reload()
    await page.getByRole('button', { name: /Resume/ }).waitFor()
    const before = await state()
    console.log(key, 'last save', before.D.t, before.f.x, before.f.z, before.T.score, before.D.stats.landed)
    assert.ok(Math.hypot(before.f.x - 45707, before.f.z - 37178) > 20)
    assert.ok(before.D.t >= Math.min(9, (duration / 1000) * 0.6))
    await page.getByRole('button', { name: /Resume/ }).click()
    await page.locator('#helm').waitFor()
    const after = await state()
    assert.equal(after.T.day, before.T.day)
    assert.equal(after.T.seed, before.T.seed)
    assert.equal(after.T.score, before.T.score)
    console.log(key, 'resumed', after.D.t, after.f.x, after.f.z)
    assert.ok(Math.abs(after.D.t - before.D.t) < 1)
    assert.ok(Math.hypot(after.f.x - before.f.x, after.f.z - before.f.z) < 80)
    assert.deepEqual(
      after.D.posts.map((p) => p.contact?.strength),
      before.D.posts.map((p) => p.contact?.strength),
    )
    await mark()
    await shot('resume')
  }
  assert.deepEqual(errors, [])
  await context.close()
  console.log(key, 'passed')
}
try {
  if (process.env.ONLY) await play(process.env.ONLY === 'phone')
  else {
    await play(false)
    await play(true)
  }
} finally {
  await browser.close()
}
