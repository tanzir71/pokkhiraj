// Pretend pilots fly thousands of days. node test.mjs [fronts.json]   Codex runs this in the last milestone only.
import fs from 'fs'
import { playDay, playTour, PILOTS, STYLE } from './bots.js'
import {
  act,
  calls,
  canFire,
  kgAboard,
  liftNow,
  seatsUsed,
  spec,
  startDay,
  teamsNeeded,
  tick,
  timeLeft,
  postOf,
  siteOf,
} from '../src/dispatch/front.ts'
import { planDay, heatOf, dist } from '../src/dispatch/plan.ts'
import { cards, endDay, newTour, nextDay, takeCard } from '../src/dispatch/tour.ts'
import { makeRng } from '../src/dispatch/rng.ts'
import { makeSaves } from '../src/dispatch/save.ts'
import { T as TXT } from '../src/ui/text.en.ts'
import { FLY, HELIS, KIT, LIMITS, MARKS, SEASONS } from '../src/tuning.ts'
const file = process.argv[2] || new URL('../public/world/fronts.json', import.meta.url)
const W = JSON.parse(fs.readFileSync(file)).fronts
const bad = new Map(),
  no = (m) => bad.set(m, (bad.get(m) || 0) + 1),
  S = Object.keys(SEASONS),
  N = +process.env.N || 120
let checked = 0
const teamsIn = (D) =>
  Object.values(D.camps).reduce((a, c) => a + c.ready + c.resting.length, 0) +
  D.posts.reduce((a, p) => a + p.teams.length, 0) +
  D.heli.teams +
  D.heli.tired +
  D.tasks.reduce((a, t) => a + (t.teams || 0), 0)
function watcher(F, T) {
  let gone = 0,
    start = null
  return (ev, D) => {
    checked++
    start ??= teamsIn(D)
    for (const e of ev) {
      if (e.kind === 'wounded_by_road') gone = null
      const f = TXT.radio[e.kind]
      if (!f) no('no radio line for ' + e.kind)
      else if (/undefined|NaN/.test(f(e, 'Name'))) no('broken radio line ' + e.kind)
    }
    const h = D.heli,
      H = spec(T)
    if (h.fuelL < -1e-6 || h.fuelL > H.tankL + 160) no('fuel out of range')
    if (!Object.values(D.fuel).some((v) => v >= 1) && !D.queue.trucks.length) no('no fuel or truck')
    if (Object.values(D.fuel).some((v) => v < -1e-6)) no('a pump went below zero')
    if (seatsUsed(h) > H.seats) no('more people than seats')
    if (canFire(D) !== h.teams + h.tired > 0) no('door gun without soldiers')
    if (D.posts.filter((p) => p.contact).length > LIMITS.openContacts) no('too many posts calling at once')
    if (T.marks > MARKS) no('too many marks')
    for (const p of D.posts) if (p.hold < 0 || p.hold > 100) no('hold out of range')
    if (gone !== null && !D.posts.some((p) => p.walked) && teamsIn(D) !== start)
      no('teams appeared or vanished')
  }
}
// 1. every front, season and day: the plan is fair
let plans = 0
for (const F of W) {
  const P = F.sites.filter((s) => s.kind === 'post'),
    C = F.sites.filter((s) => s.kind === 'camp' || s.kind === 'base')
  if (F.sites[0].id !== 'base' || C.length !== 4 || P.length < 5) no('front is missing sites')
  for (const p of P) {
    if (Math.min(...C.map((c) => dist(c, p))) / HELIS.chil.highMps > LIMITS.reachS)
      no('post too far from any camp')
    if (p.border < 120) no('post too close to the border')
    if (!p.side || p.side.length < 4) no('post without side spots')
  }
  if (new Set(P.map((p) => p.en)).size !== P.length) no('two posts with one name')
  for (const season of S)
    for (let day = 1; day <= 30; day++) {
      const a = planDay(F, { seed: 'x', day, season }),
        b = planDay(F, { seed: 'x', day, season })
      plans++
      if (JSON.stringify(a) !== JSON.stringify(b)) no('same seed, different day')
      for (const c of a.contacts) {
        if (c.fallS < LIMITS.fallS) no('post falls too fast')
        if (c.strength > LIMITS.strength || c.strength < 2) no('strength out of range')
        if (!a.posts.includes(c.post)) no('contact at a post not in play')
      }
      if (a.posts.length < 4) no('fewer than four posts')
      for (const t of a.tasks) if (!TXT.call[t.kind]) no('no text for ' + t.kind)
      if (day % 3 === 0 && !a.tasks.some((t) => t.big)) no('no big job on a third day')
    }
}
// 2. tours with every pilot
const out = {}
const same = STYLE.weighs_both
let used = new Set(),
  days = 0
for (const p of ['stays_home', 'random', 'nearest', 'most_urgent', 'weighs_both']) {
  const rows = []
  for (let i = 0; i < N; i++) {
    const r = makeRng('r' + i),
      o = { seed: 't-' + i, front: W[i % W.length].key, season: S[i % 4] }
    const q = playTour(W, o, p, 60, {
      random: r.next,
      human: 1.12,
      ...(p === 'stays_home' ? {} : same),
      greedyFuel: false,
      check: 1,
    })
    rows.push(q)
    q.days.forEach((d) => used.add(d.front))
    days += q.days.length
  }
  const m = (f) => rows.map(f).reduce((a, b) => a + b, 0) / N,
    med = (f) => rows.map(f).sort((a, b) => a - b)[N >> 1]
  out[p] = {
    days: +m((q) => q.row.days).toFixed(2),
    score: med((q) => q.row.score),
    perDay: rows.flatMap((q) => q.days),
  }
}
if (!(out.weighs_both.days > out.nearest.days * 1.2 && out.weighs_both.days > out.most_urgent.days * 1.2))
  no('weighing distance and urgency does not pay')
if (out.stays_home.days > 1) no('doing nothing survives')
if (used.size !== W.length) no('some fronts are never used')
// 3. the same tours with the checker looking at every half second
for (let i = 0; i < 36; i++) {
  const T = newTour({ seed: 'c-' + i, front: W[i % W.length].key, season: S[i % 4] })
  while (!T.over && T.day < 25) {
    const F = W.find((f) => f.key === T.front)
    const D = playDay(F, T, 'weighs_both', { human: 1, watch: watcher(F, T) })
    if (T.over) break
    endDay(T, D)
    const C = cards(T)
    if (new Set(C.map((c) => c.id)).size !== C.length || C.length < 3) no('cards repeat or run out')
    if (JSON.stringify(C) !== JSON.stringify(cards(T))) no('cards change on replay')
    takeCard(T, C[i % 3])
    for (const k in KIT) if (T.kit.filter((x) => x === k).length > KIT[k].n) no('card taken too often')
    const was = T.front,
      r = nextDay(T, W)
    if (r.moved && T.recentFronts.slice(1).includes(T.front)) no('front repeated too soon')
  }
}
// 4. lift, promises, resume, saves
{
  const F = W[0],
    T = newTour({ seed: 'l', front: F.key, season: 'winter' }),
    D = startDay(F, T)
  D.heli.fuelL = spec(T).tankL
  if (act.board(F, T, D, 2) !== 1) no('a full tank should leave room for one team in a Chil')
  act.dump(D, spec(T).tankL * 0.5)
  if (act.board(F, T, D, 1) !== 1) no('half a tank should leave room for two teams in a Chil')
  if (kgAboard(D.heli) + D.heli.fuelL * 0.8 > liftNow(F, T, D)) no('over the lift limit')
  const p = D.posts[0]
  p.contact = { strength: 2, fallS: 200, pushS: 0, forS: 0 }
  const a = timeLeft(T, D, p)
  if (!act.promise(F, T, D, p.id)) no('promise refused')
  if (!(timeLeft(T, D, p) > a * 1.3)) no('a promise should buy time')
  for (let i = 0; i < 1200 && !p.broken; i++) tick(F, T, D, 0.5)
  if (!p.broken) no('a promise never breaks')
  const E = startDay(F, T),
    w = E.posts[1]
  w.contact = { strength: 3, fallS: 200, pushS: 0, forS: 0 }
  if (act.pin(E, w.id)) no('door gun fires without soldiers')
  E.heli.teams = 1
  const b = timeLeft(T, E, w)
  if (!act.pin(E, w.id) || !(timeLeft(T, E, w) > b * 1.2)) no('pinning them should buy time')
}
for (let i = 0; i < 12; i++) {
  const F = W[i],
    mk = () => newTour({ seed: 's' + i, front: F.key, season: S[i % 4] })
  const T1 = mk(),
    D1 = startDay(F, T1)
  for (let k = 0; k < 400; k++) tick(F, T1, D1, 0.5)
  const [T2, D2] = JSON.parse(JSON.stringify([T1, D1]))
  for (let k = 0; k < 400; k++) {
    tick(F, T1, D1, 0.5)
    tick(F, T2, D2, 0.5)
  }
  if (JSON.stringify([T1, D1]) !== JSON.stringify([T2, D2])) no('a resumed day plays differently')
}
{
  const box = new Map(),
    st = {
      getItem: (k) => box.get(k) ?? null,
      setItem: (k, v) => box.set(k, v),
      removeItem: (k) => box.delete(k),
    },
    s = makeSaves(st)
  s.saveRun({ a: 1 })
  s.saveRun({ a: 2 })
  const last = [...box.keys()].filter((k) => k.includes('.run.')).pop()
  if (s.loadRun().a !== 2) no('newest save not loaded')
  box.set([...box.entries()].find(([k, v]) => k.includes('.run.') && v.includes('\\"a\\":2'))[0], '{broken')
  if (s.loadRun()?.a !== 1) no('broken save not skipped')
  for (let i = 0; i < 70; i++) s.addRun({ id: 'r' + i, score: i, when: i })
  if (s.runs().length !== 50 || s.runs()[0].score !== 69) no('past tours wrong')
  const t = makeSaves({
    getItem: () => null,
    setItem: () => {
      throw 1
    },
    removeItem() {},
  })
  if (t.persistent) no('blocked storage not noticed')
  t.saveRun({ a: 3 })
  if (t.loadRun().a !== 3) no('no play without storage')
  const e = s.exportAll(),
    b2 = new Map(),
    s2 = makeSaves({
      getItem: (k) => b2.get(k) ?? null,
      setItem: (k, v) => b2.set(k, v),
      removeItem: (k) => b2.delete(k),
    })
  if (s2.importAll(e).added !== 50) no('export and import lose tours')
}
const q = out.weighs_both.perDay,
  avg = (k) => (q.reduce((a, b) => a + (b[k] || 0), 0) / q.length).toFixed(1)
console.log(
  `${W.length} fronts, ${plans} day plans, ${days} days flown in ${N * 5} tours, ${checked} half seconds checked`,
)
for (const p in out)
  console.log(p.padEnd(12), 'days', String(out[p].days).padStart(5), ' middle score', out[p].score)
console.log(
  `a good day: ${avg('legs')} landings, ${avg('landed')} teams put down, ${avg('held')} attacks held, ${avg('wounded')} wounded home, ${avg('litres')} litres burnt`,
)
console.log(bad.size ? 'PROBLEMS ' + JSON.stringify([...bad], null, 1) : 'all good')
process.exit(bad.size ? 1 : 0)
