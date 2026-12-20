// Pretend pilots. They fly straight lines at real speeds and burn real fuel, so a thousand tours show whether choosing well matters.
import {
  act,
  calls,
  leg,
  liftNow,
  kgAboard,
  lowFuel,
  siteOf,
  spec,
  startDay,
  teamsNeeded,
  teamsThatFit,
  tick,
  timeLeft,
  postOf,
} from '../src/dispatch/front.ts'
import { cards, endDay, newTour, nextDay, summary, takeCard } from '../src/dispatch/tour.ts'
import { BURN, FLY, FUEL, LOAD } from '../src/tuning.ts'

const DT = 0.5
/** Runs the clock for s seconds. watch(events) sees what the radio would say. */
export function wait(F, T, D, s, watch) {
  for (let k = 0; k < s - 1e-6 && !D.over; k += DT) {
    const e = tick(F, T, D, Math.min(DT, s - k))
    watch?.(e, D)
  }
}
export function fly(F, T, D, to, o = {}) {
  const site = siteOf(F, D, to)
  if (!site || D.over) return false
  const h = D.heli,
    l = leg(F, T, D, h, site)
  if (h.at === to) return true
  const s = l.s * (o.human || 1)
  let burnt = 0
  const per = l.litres / s
  for (let k = 0; k < s && !D.over; k += DT) {
    const e = tick(F, T, D, DT)
    o.watch?.(e, D)
    if (!act.burn(D, per * DT)) {
      D.stats.field = (D.stats.field || 0) + 1
      wait(F, T, D, FUEL.fieldS, o.watch)
      h.fuelL += FUEL.fieldL
    }
    burnt += per * DT
  }
  if (!D.over) act.landed(F, T, D, to, l.m)
  return !D.over
}
const hover = (T, D, s) => act.burn(D, spec(T).burnLps * BURN.hover * s)
const supply = (D) => Object.keys(D.camps).filter((c) => D.camps[c].ready > 0)
const pumps = (D, n = 60) => Object.keys(D.fuel).filter((f) => D.fuel[f] >= n)
const nearestPump = (F, T, D, from, n) =>
  pumps(D, n)
    .map((f) => [f, leg(F, T, D, from, siteOf(F, D, f))])
    .sort((a, b) => a[1].s - b[1].s)[0]

/** Enough to get there and on to the next drums? If not, fill up first. Being stuck in a field costs far more than a detour. */
function reach(F, T, D, id, o) {
  const s = siteOf(F, D, id),
    h = D.heli
  if (!s || o.greedyFuel) return true
  const on = nearestPump(F, T, D, s, 80) || [0, { litres: 150 }]
  const need = (leg(F, T, D, h, s).litres + on[1].litres) * 1.2 + 20
  if (h.fuelL >= need) return true
  const q = pumps(D, 100)
    .map((f) => [f, leg(F, T, D, h, siteOf(F, D, f)).s + leg(F, T, D, siteOf(F, D, f), s).s])
    .sort((a, b) => a[1] - b[1])[0]
  if (!q) return true
  if (q[0] !== h.at && !fly(F, T, D, q[0], o)) return false
  const n = act.refuel(F, T, D, need * 1.5 + spec(T).tankL * 0.12 - h.fuelL)
  wait(F, T, D, n / FLY.refuelLps, o.watch)
  return !D.over
}
/** Goes for men if needed, then to the post. */
function reinforce(F, T, D, id, o) {
  const p = postOf(D, id),
    post = siteOf(F, D, id),
    h = D.heli,
    H = spec(T)
  let need = Math.max(1, teamsNeeded(p))
  if (h.teams < need) {
    const c = supply(D)
      .map((k) => {
        const s = siteOf(F, D, k)
        return [k, leg(F, T, D, h, s).s + leg(F, T, D, s, post).s - Math.min(need, D.camps[k].ready) * 12]
      })
      .sort((a, b) => a[1] - b[1])[0]
    if (!c) {
      wait(F, T, D, 4, o.watch)
      return
    }
    if (!fly(F, T, D, c[0], o)) return
    if (h.tired || h.wounded || h.people) {
      act.unload(F, T, D)
      wait(F, T, D, 3, o.watch)
    }
    // fuel for this trip and to the next pump, no more: the rest is lift
    const back = nearestPump(F, T, D, post, 120) || [0, { litres: 120 }]
    const trip = (leg(F, T, D, h, post).litres + back[1].litres) * 1.25 + H.tankL * 0.08
    if (h.fuelL < trip) {
      const n = act.refuel(F, T, D, trip * (o.greedyFuel ? 9 : 1.1) - h.fuelL)
      wait(F, T, D, n / FLY.refuelLps, o.watch)
    }
    need = Math.max(1, teamsNeeded(p))
    const want = Math.min(need + (o.spare || 0), Math.floor(H.seats / LOAD.teamSize), D.camps[c[0]].ready)
    const over =
      h.fuelL -
      Math.max(
        trip,
        (liftNow(F, T, D) - kgAboard(h) - want * LOAD.teamSize * LOAD.personKg) / LOAD.fuelKgPerL,
      )
    if (want > teamsThatFit(F, T, D) && over > 0) act.dump(D, over)
    const n = act.board(F, T, D, want)
    wait(F, T, D, n * FLY.boardS + 1, o.watch)
    if (!n || h.fuelL < trip * 0.6) {
      const q = nearestPump(F, T, D, h, 150)
      if (q && q[0] !== h.at) {
        fly(F, T, D, q[0], o)
        const m = act.refuel(F, T, D, trip)
        wait(F, T, D, m / FLY.refuelLps, o.watch)
      } else wait(F, T, D, 3, o.watch)
      if (!h.teams) return
    }
  }
  if (o.promise) act.promise(F, T, D, id)
  if (!reach(F, T, D, id, o) || !fly(F, T, D, id, o)) return
  const k = h.teams
  act.unload(F, T, D)
  hover(T, D, k * FLY.unboardS)
  wait(F, T, D, k * FLY.unboardS, o.watch)
  if (o.backhaul) {
    const w = act.pickup(F, T, D, 'wounded'),
      t = act.pickup(F, T, D, 'tired')
    if (w || t) wait(F, T, D, w ? FLY.woundedS : 3, o.watch)
  }
}
function bring(F, T, D, what, id, o) {
  if (!reach(F, T, D, id, o) || !fly(F, T, D, id, o)) return
  act.unload(F, T, D)
  act.pickup(F, T, D, what)
  wait(F, T, D, 5, o.watch)
  home(F, T, D, o)
}
function home(F, T, D, o) {
  const c = Object.keys(D.camps)
    .map((k) => [k, leg(F, T, D, D.heli, siteOf(F, D, k)).s])
    .sort((a, b) => a[1] - b[1])[0]
  if (fly(F, T, D, c[0], o)) {
    act.unload(F, T, D)
    wait(F, T, D, 3, o.watch)
  }
}
function taskTrip(F, T, D, t, o) {
  const st = t.stages[t.stage]
  if (!st) return
  if (st.verb === 'drop') {
    const c = Object.keys(D.camps)
      .map((k) => [
        k,
        leg(F, T, D, D.heli, siteOf(F, D, k)).s + leg(F, T, D, siteOf(F, D, k), siteOf(F, D, t.post)).s,
      ])
      .sort((a, b) => a[1] - b[1])[0]
    if (!fly(F, T, D, c[0], o)) return
    if (D.heli.teams) act.unload(F, T, D)
    act.crate(D)
    wait(F, T, D, 3, o.watch)
    if (fly(F, T, D, t.post, o)) act.dropCrate(F, T, D, t.post)
    return
  }
  if (st.verb === 'land' && !t.at) return reinforce(F, T, D, t.post, o)
  if (st.verb === 'land') {
    if (D.heli.teams < 1) {
      const c = supply(D)[0]
      if (!c) return wait(F, T, D, 4, o.watch)
      if (!fly(F, T, D, c, o)) return
      if (!act.board(F, T, D, 1)) {
        act.dump(D, 250)
        act.board(F, T, D, 1)
      }
      wait(F, T, D, 3, o.watch)
    }
    if (!fly(F, T, D, t.id, o)) return
    act.unload(F, T, D)
    wait(F, T, D, 34, o.watch)
  }
  if (D.heli.teams && st.verb !== 'land') home(F, T, D, o)
  let guard = 0
  while (D.tasks.includes(t) && t.stages[t.stage]?.verb !== 'deliver' && guard++ < 3) {
    if (D.heli.at !== t.id && (!reach(F, T, D, t.id, o) || !fly(F, T, D, t.id, o))) return
    const n = act.collect(F, T, D)
    hover(T, D, n * 1.5)
    wait(F, T, D, Math.max(3, n * 1.5), o.watch)
    if (!n) break
  }
  if (t.aboard) {
    if (t.stages[t.stage].to === 'base') {
      if (fly(F, T, D, 'base', o)) act.unload(F, T, D)
    } else home(F, T, D, o)
    wait(F, T, D, 3, o.watch)
  }
}
function topUp(F, T, D, o, share = 0.8) {
  const h = D.heli,
    q = nearestPump(F, T, D, h, 100)
  if (!q) return wait(F, T, D, 5, o.watch)
  if (!fly(F, T, D, q[0], o)) return
  if (D.camps[h.at] && (h.tired || h.wounded || h.people)) act.unload(F, T, D)
  const n = act.refuel(F, T, D, spec(T).tankL * share - h.fuelL)
  wait(F, T, D, n / FLY.refuelLps + 1, o.watch)
}

/** How each pilot decides where to go next. */
export const PILOTS = {
  stays_home: () => null,
  random: (F, T, D, L, r) => L[Math.floor(r() * L.length)],
  nearest: (F, T, D, L) => [...L].sort((a, b) => a.flyS - b.flyS)[0],
  most_urgent: (F, T, D, L) => [...L].sort((a, b) => a.leftS - b.leftS)[0],
  weighs_both: (F, T, D, L) => {
    const s = (c) => {
      let eta = c.flyS + 8
      if (c.kind === 'reinforce' && D.heli.teams < c.teams) {
        const p = siteOf(F, D, c.site)
        eta = Math.min(
          999,
          ...supply(D).map((k) => {
            const q = siteOf(F, D, k)
            return leg(F, T, D, D.heli, q).s + leg(F, T, D, q, p).s + 6
          }),
        )
      }
      const slack = c.leftS - eta
      if (slack < -4) return -1e6 + slack
      const cost =
        c.kind === 'reinforce' ? 2600 : c.kind === 'pull_out' ? 600 : c.kind === 'cut_off' ? 3000 : c.worth
      return (cost / (eta + 10)) * (1 + 1.6 * Math.exp(-slack / 35))
    }
    return [...L].sort((a, b) => s(b) - s(a))[0]
  },
}
export const STYLE = {
  stays_home: {},
  random: { greedyFuel: true },
  nearest: { greedyFuel: true },
  most_urgent: { greedyFuel: true },
  weighs_both: { backhaul: true, promise: true, spare: 1 },
}

export function playDay(F, T, pilot, o = {}) {
  const D = startDay(F, T)
  o = { ...STYLE[pilot], ...o }
  const r = o.random || (() => 0.5)
  let guard = 0
  while (!D.over && guard++ < 900) {
    if (pilot === 'stays_home') {
      wait(F, T, D, 5, o.watch)
      continue
    }
    if (lowFuel(T, D)) {
      topUp(F, T, D, o, o.greedyFuel ? 1 : 0.6)
      if (D.over) break
    }
    const L = calls(F, T, D).filter((c) => (o.only ? o.only.includes(c.kind) : true))
    const c = L.length ? PILOTS[pilot](F, T, D, L, r) : null
    if (!c) {
      const h = D.heli
      if (h.wounded || h.people || h.tired) home(F, T, D, o)
      else if (h.fuelL < spec(T).tankL * 0.5) topUp(F, T, D, o, o.greedyFuel ? 1 : 0.6)
      else if (o.backhaul) {
        const tired = D.posts.find(
          (p) => !p.contact && !p.lost && p.teams.length > 1 && p.teams.some((t) => t.onS > 90),
        )
        if (tired) bring(F, T, D, 'tired', tired.id, o)
        else wait(F, T, D, 2, o.watch)
      } else wait(F, T, D, 2, o.watch)
      continue
    }
    if (c.kind === 'reinforce') reinforce(F, T, D, c.site, o)
    else if (c.kind === 'wounded') bring(F, T, D, 'wounded', c.site, o)
    else if (c.kind === 'pull_out') bring(F, T, D, 'tired', c.site, o)
    else
      taskTrip(
        F,
        T,
        D,
        D.tasks.find((t) => t.id === c.site),
        o,
      )
    wait(F, T, D, 0.5, o.watch)
  }
  return D
}
export function playTour(fronts, o, pilot, maxDays = 60, style = {}) {
  const T = newTour(o)
  const days = []
  while (!T.over && T.day <= maxDays) {
    const F = fronts.find((f) => f.key === T.front)
    const D = playDay(F, T, pilot, style)
    days.push({
      day: T.day,
      front: F.key,
      heat: +D.plan.heat.toFixed(2),
      n: D.plan.contacts.length,
      ...D.stats,
      fuelLeft: Math.round(Object.values(D.fuel).reduce((a, b) => a + b, 0)),
      marks: T.marks,
      heli: T.heli,
      t: D.t,
    })
    if (T.over) break
    endDay(T, D)
    const C = cards(T)
    takeCard(T, pilot === 'weighs_both' ? C.find((c) => c.type === 'heli' && c.id !== 'doel') || C[0] : C[0])
    nextDay(T, fronts)
  }
  return { T, days, row: summary(T) }
}
