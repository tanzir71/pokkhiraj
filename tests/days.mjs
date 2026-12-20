import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { makeSaves } from '../src/dispatch/save.ts'
import { newTour } from '../src/dispatch/tour.ts'
import { begin } from '../src/sim/run.ts'
import { fronts } from '../src/world/world.ts'
import { DAY } from '../src/tuning.ts'

const url = process.env.URL || 'http://localhost:4297/'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({
  viewport: { width: 844, height: 390 },
  isMobile: true,
  hasTouch: true,
  serviceWorkers: 'block',
})
page.setDefaultTimeout(15000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url())
})
mkdirSync('test-results', { recursive: true })
const press = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).tap()
async function check(name) {
  await page.screenshot({ path: 'test-results/day-' + name + '.png' })
  assert.ok(
    await page.locator('a.mark').evaluate((a) => {
      const r = a.getBoundingClientRect()
      return document.elementFromPoint(r.x + 3, r.y + 4) === a
    }),
  )
}
const front = fronts.find((f) => f.key === 'chengi')
async function nearDusk(heli, last = false) {
  const T = newTour({ seed: 'night-hop', front: front.key, season: 'autumn' })
  Object.assign(T, { day: 9, daysHere: 3, heli })
  const r = begin(front, T),
    d = r.D
  r.phase = 'play'
  d.t = DAY.lengthS - 1.8
  d.queue = { contacts: [], tasks: [], trucks: [] }
  if (last) {
    T.marks = 1
    const p = d.posts[0]
    p.hold = 0.5
    p.contact = { strength: 3, fallS: 200, pushS: 0, forS: 0 }
  }
  const data = {}
  makeSaves({
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => (data[k] = v),
    removeItem: (k) => delete data[k],
  }).saveRun(r)
  await page.evaluate((data) => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('pokkhiraj.')) localStorage.removeItem(k)
    Object.assign(localStorage, data)
  }, data)
  await page.reload()
  await press(/Resume · Day 9/)
  await page.locator('#helm').waitFor()
  await check(heli)
}
try {
  await page.goto(url)
  for (const heli of ['doel', 'dhonesh', 'machhranga', 'modontak']) {
    await nearDusk(heli)
    await page.getByText(/Flight report/).waitFor()
    await check('report')
    await press('Choose a card')
    await check('cards')
    await page.locator('[data-do="card2"]').tap()
    await page.getByText('The front moves').waitFor()
    await check('transfer')
    if (heli === 'doel') {
      await press('Fly there')
      await page.waitForTimeout(1200)
      await check('ferry')
    }
    await press('Skip flight')
    await page.getByText('Day 10 · Morning board').waitFor()
    await page.locator('.box [data-do^="park:"]').first().tap()
    await page.getByText('Landed', { exact: true }).waitFor()
    await press('Pause')
    await press('Save and quit')
  }
  await nearDusk('chil', true)
  await page.getByText(/Tour over/).waitFor()
  await check('over')
  await press('Past tours')
  await press(/Fly again/)
  await page.getByText('Day 1 · Morning board').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Passed five aircraft, night, report, cards, front change, ferry and skip, tour over and replay',
  )
} catch (e) {
  console.log(errors, await page.locator('#screen').innerText())
  throw e
} finally {
  await browser.close()
}
