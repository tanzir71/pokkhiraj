import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { World, fronts, distance } from '../src/world/world'
import { leg } from '../src/dispatch/front'
import { fresh, step } from '../src/sim/run'
import { aircraft, fly, guideVector, landable } from '../src/sim/flight'
import { STEP_S as dt, LIMITS, GUN } from '../src/tuning'
import { clearLine, hazards } from '../src/sim/hazards'
import { makeSaves } from '../src/dispatch/save'

const w = new World()
globalThis.fetch = async (path) => new Response(await fs.readFile('public/' + String(path)))
await w.prepareFront(w.front)
test('altitude, braking and a landing away from a pad', () => {
  const f = aircraft(w.front.sites[0])
  for (let i = 0; i < 150; i++) fly(w, f, dt, 1, 0)
  assert.ok(f.speed >= 149 && f.up > 33)
  for (let i = 0; i < 180; i++) fly(w, f, dt, 0, 0)
  assert.equal(f.speed, 0)
  assert.equal(f.landed, f.safe)
  const flat = new World()
  flat.inside = () => true
  flat.ground = () => 3
  flat.cell = () => 1
  flat.shore = () => -2
  const field = aircraft({ x: 150, z: 150 })
  for (let i = 0; i < 360; i++) fly(flat, field, dt, i < 120 ? 1 : 0, 0)
  assert.ok(field.landed && field.y === 3)
  flat.ground = () => -1
  flat.shore = () => 2
  assert.equal(landable(flat, 150, 150, 'chil'), false)
  assert.equal(landable(flat, 150, 150, 'machhranga'), true)
  flat.shore = () => -1
  flat.ground = (x) => x
  assert.equal(landable(flat, 150, 150, 'chil'), false)
})
test('turn back inside the country', () => {
  const f = aircraft(w.front.sites[6])
  const p = w.front.sites[6],
    a = (p.out! * Math.PI) / 180
  let turned = 0
  for (let i = 0; i < 600; i++) {
    if (fly(w, f, dt, Math.sin(a) - Math.cos(a), Math.sin(a) + Math.cos(a))) turned++
    assert.ok(w.inside(f.x, f.z))
  }
  assert.ok(turned > 0)
})
test('30 timed flights over real terrain, boarding and approach', async () => {
  let n = 0,
    late = 0,
    missed = 0,
    exits = 0
  const errors: string[] = []
  for (const front of fronts.slice(0, 10)) {
    await w.prepareFront(front)
    for (const id of fresh(front, 'kit').D.plan.posts.slice(0, 3)) {
      const site = front.sites.find((s) => s.id === id)!
      const camp = front.sites.slice(0, 4).sort((a, b) => distance(site, a) - distance(site, b))[0]
      const r = fresh(front, 'kit')
      r.phase = 'play'
      r.haz.obstacles = []
      const { T, D } = r
      Object.assign(D.heli, { x: camp.x, z: camp.z, at: camp.id, teams: 1 })
      D.posts.find((p) => p.id === site.id)!.contact = { strength: 2, fallS: 350, pushS: 0, forS: 0 }
      D.queue.contacts = []
      D.queue.tasks = []
      r.f = aircraft(camp)
      r.target = site.id
      r.guide = true
      const estimate = leg(front, T, D, camp, site).s
      let first = -1,
        land = -1
      for (let k = 0; k < 60 / dt; k++) {
        const input = guideVector(r.f, site, w)
        step(w, r, { ...input, manual: false })
        if (distance(r.f, site) < 16 && first < 0) first = D.t
        if (D.heli.at === site.id && land < 0) land = D.t
        if (D.stats.landed) break
      }
      n++
      if (land < 0) {
        missed++
        console.log(front.key, site.id, camp.id, r.log, r.f.x, r.f.z, distance(r.f, site))
      }
      if (Math.abs(land - estimate) > estimate * 0.2) {
        errors.push(front.key + ' ' + site.id + ' ' + estimate.toFixed(1) + ' vs ' + land.toFixed(1))
        late++
      }
      if (first >= 0 && D.t - first < 6 && D.stats.landed) exits++
    }
  }
  console.log({ n, late, missed, exits, errors })
  assert.equal(late, 0)
  assert.equal(missed, 0)
  assert.ok(exits >= 27)
})
test('shot warnings, immunity, door gun and nearby homes', () => {
  const r = fresh(w.front, 'shot'),
    p = r.D.posts[0],
    s = w.front.sites.find((s) => s.id === p.id)!
  p.contact = { strength: 2, fallS: 200, pushS: 0, forS: 0 }
  r.f = aircraft(s)
  r.f.landed = false
  r.f.up = 14
  r.haz.obstacles = []
  for (let i = 0; i < 179; i++) hazards(w, r, true)
  assert.equal(r.haz.aim, 0)
  assert.ok(r.haz.shots.every((s) => !s.active))
  for (let i = 0; i < 42; i++) hazards(w, r, false)
  assert.equal(r.D.heli.hull, 1)
  assert.ok(r.haz.shots.some((s) => s.active))
  for (let i = 0; i < 4; i++) hazards(w, r, false)
  assert.ok(r.D.heli.hull < 1)
  assert.equal(r.haz.shots.length, LIMITS.guns)
  r.D.heli.teams = 1
  w.homes = [{ x: s.x + 1, z: s.z }]
  assert.ok(!clearLine(s, r.haz.nests[0], w.homes))
  for (let i = 0; i < 200; i++) hazards(w, r, true)
  assert.equal(r.haz.aim, 0)
  assert.equal(p.contact.pinnedS, undefined)
  w.homes = []
  for (let i = 0; i <= GUN.aimS / dt; i++) hazards(w, r, true)
  assert.equal(p.contact.pinnedS, GUN.pinnedS)
})
test('dual saves, damaged slot and blocked storage', () => {
  const ram = new Map<string, string>(),
    s = makeSaves({
      getItem: (k) => ram.get(k) ?? null,
      setItem: (k, v) => ram.set(k, v),
      removeItem: (k) => ram.delete(k),
    })
  const r = fresh(w.front, 'save')
  r.f.vx = 110
  s.saveRun(r)
  assert.deepEqual(s.loadRun(), JSON.parse(JSON.stringify(r)))
  r.T.score = 2
  s.saveRun(r)
  ram.set('pokkhiraj.run.b', 'bad')
  assert.equal((s.loadRun() as typeof r).T.score, 0)
  const blocked = makeSaves({
    getItem: () => null,
    setItem() {
      throw Error()
    },
    removeItem() {},
  })
  assert.equal(blocked.persistent, false)
  blocked.saveRun(r)
  assert.equal((blocked.loadRun() as typeof r).T.score, 2)
})
test('wires, masts and kilns warn for three seconds before a collision', () => {
  for (const kind of ['Power line', 'Phone mast', 'Brick kiln']) {
    const r = fresh(w.front, 'wires')
    r.f.landed = false
    r.f.low = true
    r.f.up = 12
    const { x, z } = r.f
    r.haz.obstacles = [{ x, z, b: { x, z }, kind, top: 23, seen: 0, pass: false }]
    for (let i = 1; i < 180; i++) {
      hazards(w, r, false)
      assert.ok(r.haz.warning.includes(kind))
      assert.equal(r.D.heli.hull, 1)
    }
    for (let i = 0; i < 3; i++) hazards(w, r, false)
    assert.ok(r.D.heli.hull < 1)
  }
})
test('a rescue on a roof stays in hover during the lift, then returns to a camp', async () => {
  const world = new World()
  await world.prepareFront(world.front)
  const r = fresh(world.front, 'rescue')
  const { D, T } = r,
    at = world.front.sites[0]
  r.phase = 'play'
  D.queue.contacts = []
  D.queue.tasks = []
  D.tasks.push({
    id: 'roof',
    at,
    kind: 'rooftops',
    stage: 0,
    post: D.posts[0].id,
    stages: [
      { verb: 'lift', people: 5 },
      { verb: 'deliver', to: 'any' },
    ],
    people: 5,
    t: 0,
    deadlineS: 180,
    leftS: 180,
    doneN: 0,
    holdS: 0,
    worth: 350,
  })
  world.clearings = [at]
  r.f = aircraft(at)
  r.f.landed = false
  r.f.settle = 0
  r.f.up = 14
  const { cargo } = await import('../src/sim/rescue')
  cargo(world, r, 'act')
  for (let i = 0; i < 6 / dt; i++) {
    step(world, r, { x: 0, y: 0, manual: false })
    assert.ok(!r.f.landed)
  }
  for (let i = 0; i < 1.5 / dt; i++) step(world, r, { x: 0, y: 0, manual: false })
  assert.equal(D.heli.people, 5)
  assert.equal(r.target, D.plan.hub)
  const { act } = await import('../src/dispatch/front')
  act.landed(world.front, T, D, 'base')
  act.unload(world.front, T, D)
  assert.equal(T.stats.home, 5)
  assert.equal(D.tasks.length, 0)
})
test('the last litre schedules a reserve truck only if needed', async () => {
  const { D, T } = fresh(w.front, 'reserve')
  const { act, tick } = await import('../src/dispatch/front')
  D.queue.trucks = []
  for (const key of Object.keys(D.fuel)) D.fuel[key] = 0
  D.fuel[D.heli.at] = 1
  assert.equal(act.refuel(w.front, T, D, 1), 1)
  assert.equal(D.queue.trucks.length, 1)
  const truck = D.queue.trucks[0]
  while (D.t < truck.t) tick(w.front, T, D, 0.5)
  assert.equal(D.fuel.base, truck.litres)
  assert.equal(D.queue.trucks.length, 0)
})
