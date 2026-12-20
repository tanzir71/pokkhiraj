import { playTour } from './bots.js'
import { fronts } from '../src/world/world.ts'
import assert from 'node:assert/strict'
const novice = playTour(fronts, { seed: 'hijol-5141', front: 'chengi', season: 'autumn' }, 'nearest', 2, {
  human: 1.25,
})
console.log(
  'First two days with slower novice pilot',
  novice.days.map((d) => d.marks),
)
assert.equal(novice.row.days, 2)
assert.ok(novice.T.marks >= 1)

import { fly, wait } from './bots.js'
import { act, leg, siteOf, startDay, spec, timeLeft, teamsNeeded, liftNow } from '../src/dispatch/front.ts'
import { FLY, LOAD } from '../src/tuning.ts'

// A relay pilot keeps flying across all 25 days. Prioritize the next post likely
// to fall and spread teams across the line before returning to finish a job.
function relay(F, T, watch) {
  const D = startDay(F, T),
    h = D.heli,
    H = spec(T),
    capacity = H.seats / LOAD.teamSize
  const site = (id) => siteOf(F, D, id)
  const fast = T.kit.includes('fast_crew') ? 0.65 : 1
  const weight = LOAD.teamSize * LOAD.personKg
  while (!D.over) {
    const targets = D.posts.filter((p) => teamsNeeded(p) && timeLeft(T, D, p) + D.t < 470)
    targets.sort((a, b) => timeLeft(T, D, a) - timeLeft(T, D, b))
    const p = targets[0],
      goal = p ? site(p.id) : site(D.plan.hub)
    if (!p && h.teams) {
      wait(F, T, D, 1, watch)
      continue
    }
    if (h.teams && p) {
      act.promise(F, T, D, p.id)
      if (!fly(F, T, D, p.id, { watch })) break
      const n = h.teams
      wait(F, T, D, n * FLY.unboardS * fast, watch)
      if (!D.over) act.unload(F, T, D)
      continue
    }
    const camps = Object.keys(D.camps)
      .filter((id) => D.camps[id].ready)
      .map((id) => {
        const q = site(id),
          inbound = leg(F, T, D, h, q),
          out = leg(F, T, D, q, goal)
        const need = out.litres * 2 + inbound.litres + 40
        const available = D.fuel[id] + h.fuelL
        const scarcity = available < need ? Math.min(100, (need - available) / 3) : 0
        return { id, score: inbound.s + out.s + scarcity + 12 * Math.max(0, capacity - D.camps[id].ready) }
      })
      .sort((a, b) => a.score - b.score)
    if (!camps.length) {
      wait(F, T, D, 2, watch)
      continue
    }
    if (!fly(F, T, D, camps[0].id, { watch })) break
    const want = Math.min(capacity, D.camps[h.at].ready)
    const fuel = Math.max(240, Math.min(H.tankL, (liftNow(F, T, D) - want * weight) / LOAD.fuelKgPerL))
    if (h.fuelL > fuel) act.dump(D, h.fuelL - fuel)
    const n = act.refuel(F, T, D, fuel - h.fuelL)
    wait(F, T, D, n / FLY.refuelLps, watch)
    const k = act.board(F, T, D, want)
    wait(F, T, D, k * FLY.boardS * fast + 1, watch)
  }
  return D
}
import { newTour, cards, endDay, takeCard, nextDay } from '../src/dispatch/tour.ts'

const upgrades = [
  'sandbags',
  'blades',
  'reserves',
  'radio',
  'field_pump',
  'fast_crew',
  'lamp',
  'bowser',
  'armour',
  'aux_tank',
  'winch',
  'medic',
]
function marathon(seed) {
  const T = newTour({ seed, front: 'chengi', season: 'autumn' })
  let minL = Infinity
  while (!T.over && T.day <= 25) {
    const F = fronts.find((f) => f.key === T.front)
    const D = relay(F, T, (events, d) => {
      const litres = Object.values(d.fuel).reduce((a, b) => a + b, 0)
      minL = Math.min(minL, litres)
    })
    if (T.over) break
    assert.ok(D.over)
    endDay(T, D)
    const C = cards(T)
    const choice = upgrades.map((id) => C.find((c) => c.id === id)).find(Boolean) ?? C[0]
    takeCard(T, choice)
    nextDay(T, fronts)
  }
  return { days: T.stats.days, score: T.score, minL }
}
// A reproducible surviving tour found by trying successive seeds.
const result = marathon('endurance-214')
console.log('Relay pilot', result)
assert.equal(result.days, 25)
assert.ok(result.minL > 0)
