import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
const url = process.env.URL || 'http://localhost:4297/'
await mkdir('test-results', { recursive: true })
const page = await browser.newPage({
  viewport: { width: 844, height: 390 },
  hasTouch: true,
  isMobile: true,
  serviceWorkers: 'block',
})
const errors = []
page.setDefaultTimeout(10000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
await page.addInitScript(() => {
  Object.defineProperty(window, 'localStorage', {
    get() {
      throw new DOMException('Storage denied', 'SecurityError')
    },
  })
})
const press = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).tap()
const see = (text) => page.getByText(text, { exact: true }).waitFor()
async function check(label) {
  const visible = await page.locator('a.mark').evaluate((a) => {
    const r = a.getBoundingClientRect()
    return (
      document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === a &&
      r.bottom <= innerHeight &&
      r.right <= innerWidth
    )
  })
  assert.ok(visible, label + ' watermark')
  await page.screenshot({ path: 'test-results/flow-' + label + '.png' })
}
try {
  await page.goto(url)
  await see('Storage blocked. Progress cannot be saved.')
  await check('blocked')
  for (const tab of ['About', 'How to fly', 'Credits']) {
    await press(tab)
    await check(tab.split(' ')[0])
    await press('Back')
  }
  await press('Settings')
  await press('Smoke only · Off')
  await press('Colour-safe calls · Off')
  await press('Remap controls')
  await press('Up · W')
  await page.keyboard.press('KeyI')
  await see('Up · I')
  await press('Done')
  await check('settings')
  await press('Done')
  await press('Past tours')
  await press('Export')
  const code = await page.locator('textarea').inputValue()
  assert.ok(code.startsWith('PK1.'))
  await press('Back')
  await press('Import history')
  await page.locator('textarea').fill(code)
  await press('Add tours')
  await page.getByText(/0 tours added/).waitFor()
  await press('Back')
  await press('Back')
  await press('New tour')
  await page.locator('#season').selectOption('monsoon')
  await page.locator('#seed').fill('storm-2')
  await press('Morning board')
  await press(/2 Dighinala/)
  await see('Landed')
  await press('Flight map')
  await check('map')
  await press('Close')
  await page.keyboard.down('KeyI')
  await page.waitForTimeout(2200)
  await page.keyboard.up('KeyI')
  await press('Pause')
  await see('Smoke only · On')
  await check('pause')
  const [png] = await Promise.all([page.waitForEvent('download'), press('Save flight PNG')])
  assert.equal(png.suggestedFilename(), 'pokkhiraj.png')
  await png.saveAs('test-results/flight.png')
  const data = await readFile('test-results/flight.png')
  assert.equal(data.readUInt32BE(16), 960)
  assert.equal(data.readUInt32BE(20), 640)
  await press('Resume')
  await page.setViewportSize({ width: 390, height: 844 })
  await see('Turn your phone sideways to fly')
  await check('rotate')
  await page.setViewportSize({ width: 844, height: 390 })
  await press('Pause')
  await press('Save and quit')
  await see('Storage blocked. Progress cannot be saved.')
  await press(/Resume · Day 1/)
  await page.locator('#helm').waitFor()
  assert.deepEqual(errors, [])
  console.log('Passed blocked storage, menus, key binding, monsoon, pause, PNG, rotate and resume')
} catch (e) {
  console.log(await page.locator('#screen').innerText(), errors)
  throw e
} finally {
  await browser.close()
}
