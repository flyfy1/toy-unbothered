// Unbothered / 情绪稳定: a capybara in an outdoor hot bath at dusk. Hold to carry a mandarin over its flat head,
// let go to drop it. The stack sways; lean it one way and the top slides into the bath, where it floats. The
// capybara does not react to any of it. At twelve it yawns and they all fall.
import { Stack, CAP, LEVEL, STEP, type Slide } from './model'
import { BATH, DESIGN_H, DESIGN_W, FACE, LEVEL1_Y, PEEL, SHELF, type View, WATER_Y, clamp, makeCanvas, rng } from './geom'
import { type CapyPose, type CapySprites, HEAD_PIVOT, bakeCapy, drawCapy, drawCapyAbove, headTilt } from './capy'
import { type FruitSprite, clearFruitCache, drawContact, drawFloating, drawFruit, fitLabel, fruitSprite, paintMandarin } from './fruit'
import { sound } from './sound'
import { act, track } from './analytics'
import { offer, peakEvery, sharePeak } from './share'
import { type Flake, type Puff, type Ring, type Scene, bakePuff, bakeScene, drawRings, drawSnow, drawSteam, makeSnow, makeSteam, spanX, stepSnow, stepSteam } from './scene'
import { haptic, setupCanvas } from './engine/juice'
import { live } from './share'

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
const DEV = import.meta.env.DEV

// ?seed=<n> makes every random choice repeatable (dev, and the gate stills)
if (Q.has('seed') && (DEV || SHOT)) {
  let a = Number(Q.get('seed')) >>> 0 || 1
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const GRAV = 1400
/** the carried mandarin hangs this far above the top of the stack, within this much of the head's centre */
const CARRY_UP = 70
const CARRY_X = 60
const DROP_T = 0.19
const SQUASH_T = 0.08
const MAX_FLOAT = 18
const TAP_MS = 250
const TAP_PX = 8
/** the reflection: drawn at this scale (the blur is the upscale), this many design px of water tall, in strips */
const RK = 0.2
const RH = 120
const STRIPS = 24
/** desktop: the most the camera pans down for a tall pile (design px; the set is baked this much taller) */
const PAN_DESK = 150
/** the bottom of the top pills (count, input), CSS px: a tall pile on desktop stays under it */
const PILLS_CSS = 96

export interface GameHooks {
  onCount(n: number, best: number): void
  onReady(): void
  onFirst?(): void
  onLine?(key: string, vars: Record<string, string | number>, ms: number): void
}

export interface GameApi {
  /** the labels, the player's own first (`own` of them) */
  setLabels(l: string[], own: number): void
  dispose(): void
}

interface Level {
  idx: number
  label: string
  /** when it landed (s), for the squash */
  at: number
}
interface Faller {
  spr: FruitSprite
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  /** the water surface it will hit */
  wy: number
  /** waits this long before it leaves (s) */
  wait: number
  /** a yawn's fruit: it slides along the top of the head until it is past the back of it */
  back?: boolean
  /** a miss: one plop at half gain */
  half?: boolean
  /** where it is expected to land (x), so the next ones land elsewhere */
  lx: number
}
interface Floater {
  spr: FruitSprite
  x: number
  y: number
  t: number
  vx: number
  rot: number
  /** the angle it came in at, relative to rot: it settles from there */
  rot0: number
  /** how far under its rest line it went in (px) */
  dunk: number
}
/** a drop of the crown thrown up where a fruit goes in */
interface Drop {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  wy: number
}
/** the lip of water that rises round a fruit as it goes in */
interface Lip {
  x: number
  y: number
  t: number
}
/** a breath out, seen in the cold */
interface Wisp {
  t: number
  big: boolean
}

const store = {
  get(k: string) {
    try {
      return Number(localStorage.getItem(k)) || 0
    } catch {
      return 0
    }
  },
  set(k: string, v: number) {
    try {
      localStorage.setItem(k, String(v))
    } catch {
      /* private mode */
    }
  },
}

const paintBucketFruit = (g: CanvasRenderingContext2D, x: number, y: number, sc: number, idx: number, rot: number) => {
  g.save()
  g.translate(x, y)
  g.rotate(rot)
  g.scale(sc, sc)
  paintMandarin(g, idx, null)
  g.restore()
}

/** where level k's centre sits (design px), before the breath */
const levelY = (k: number) => LEVEL1_Y - LEVEL * (k - 1)

export function startGame(canvas: HTMLCanvasElement, hooks: GameHooks, labels0: string[], own0 = 0): GameApi {
  const view: View = { s: 1, ox: 0, oy: 0, w: 0, h: 0, dpr: 1, desktop: false }
  const viewNow = view
  let R = 2
  let scene: Scene | null = null
  let capy: CapySprites | null = null
  let capyR = 0
  const puffImg = bakePuff()
  let ready = false
  const rnd = rng(7)

  // ---------- state ----------
  const model = new Stack()
  const levels: Level[] = []
  let labels = labels0.slice()
  let placed = store.get('stack.placed')
  let fallen = store.get('stack.fallen')
  let best = store.get('stack.best')
  /** how many mandarins have been handed out this visit (the label and layout index) */
  let dealt = 0
  let carried: { x: number; drop: number; idx: number; label: string; spr: FruitSprite | null } | null = null
  const fallers: Faller[] = []
  const floats: Floater[] = []
  const rings: Ring[] = []
  const drops: Drop[] = []
  const lips: Lip[] = []
  const wisps: Wisp[] = []
  /** when something last went into the water (s): the reflection shivers for a while after */
  let splashAt = -99
  const steam: Puff[] = makeSteam(rng(9))
  const snow: Flake[] = makeSnow(rng(3))
  const pose: CapyPose = { rise: 0, lid: 0, ear: 0, yawn: 0 }
  let earT = -1
  let yawnT = -1
  let yawns = 0
  let topple: { fr: Faller[]; hs: number[]; bx: number; by: number; th: number; w: number; v: number } | null = null
  let peelSpin = 0
  let touched = false
  let visitPlaced = 0
  let visitFallen = 0
  let lastTouch = 0
  let plopAt = -1
  let plopRun = 0
  /** how many of the labels (from the front) are the player's own */
  let own = own0
  let ease = 0
  let t = 0
  let acc = 0
  let lastDraw = 0
  let frozen = !!SHOT
  /** the time the model is frozen at for a still, so the shiver warning can be drawn */
  let neckRingAt = 0

  const { stage, dispose: disposeCanvas } = setupCanvas(canvas, (s) => {
    view.w = s.w
    view.h = s.h
    view.dpr = s.dpr
    view.desktop = s.w > s.h * 1.1
    if (view.desktop) {
      // the capybara at 1.4x (at 900 px tall), centred; the scene fills the width
      view.s = Math.min(1.4, s.h / 640)
      view.ox = s.w / 2 - 240 * view.s
      view.oy = s.h - DESIGN_H * view.s
    } else {
      view.s = Math.min(s.w / DESIGN_W, s.h / DESIGN_H)
      view.ox = (s.w - DESIGN_W * view.s) / 2
      view.oy = s.h - DESIGN_H * view.s
    }
    R = Math.min(3, view.s * view.dpr)
    clearFruitCache()
    scene = bakeScene(view, paintBucketFruit, view.desktop ? PAN_DESK : 0)
    if (capyR !== R) {
      capy = bakeCapy(R)
      capyR = R
    }
    if (carried) carried.spr = null
    if (ready) draw()
  })
  const ctx = stage.ctx
  ready = true

  const labelFor = (i: number) => labels[i % labels.length] ?? ''
  const spr = (idx: number, label: string) => fruitSprite(idx, label, R)

  // ---------- lines (spec section 5): each once per visit unless noted ----------
  const said = new Set<string>()
  function say(key: string, vars: Record<string, string | number> = {}, once = true, ms = 2800) {
    if (SHOT) return
    if (once && said.has(key)) return
    said.add(key)
    hooks.onLine?.(key, vars, ms)
  }
  let falls = 0
  let faceTaps = 0
  let blinkT = -1
  /** the share card's picture: a new one only at the peaks that draw a card; in between the last one stands */
  let lastSnap: HTMLCanvasElement | null = null
  const peak = (fresh: boolean) => {
    if (fresh || !lastSnap) lastSnap = snapshot()
    return { snap: lastSnap, data: { n: Math.max(best, model.n), f: fallen, y: yawns } }
  }
  let first8 = false
  let firstFall = false

  // ---------- the model in time ----------
  function land(x: number) {
    if (!carried) return
    const n = model.n
    const below = SHELF.x + (n ? (REDUCED ? model.x[n] : model.drawnX(n)) : 0)
    const o = x - below
    const d = model.drop(o)
    if (d.kind === 'miss') {
      // glances off and falls in the water
      fallers.push({ spr: spr(carried.idx, carried.label), x, y: levelY(n + 1), vx: Math.sign(o) * 90, vy: -60, rot: 0, vr: Math.sign(o) * 4, wy: landY(x + Math.sign(o) * 60), lx: x + Math.sign(o) * 60, wait: 0, half: true })
      say('stack_miss')
      track('miss', { n })
    } else {
      levels.push({ idx: carried.idx, label: carried.label, at: t })
      placed++
      visitPlaced++
      store.set('stack.placed', placed)
      earT = t
      sound.land()
      haptic(8)
      rings.push({ x: 262, y: WATER_Y + 2, t: 0, big: 1 })
      if (model.n > best) {
        best = model.n
        store.set('stack.best', best)
      }
      hooks.onCount(model.n, best)
      act('place')
      track('place', { n: model.n, off: Math.abs(o) <= 4 ? 0 : Math.abs(o) <= 10 ? 1 : 2 })
      // the player's own label wins the toast; "it knows" waits for the next landing
      if (carried.idx < own && !said.has('stack_own')) say('stack_own', { w: fitLabel(carried.label).text })
      else if (!said.has('stack_first')) say('stack_first')
      if (model.n === 3 && !said.has('stack_blink')) {
        blinkT = t
        say('stack_blink')
      }
      if (model.n === 8) {
        say('stack_eight')
        if (!first8) {
          first8 = true
          sharePeak('stack', peak(true))
        }
      } else if (model.n < CAP) {
        const fresh = [1, 5, 20, 50].includes(placed)
        peakEvery('stack', placed, peak(fresh))
      }
      if (model.n >= CAP) yawn()
    }
    carried = null
  }

  function waterY(x: number) {
    // the bath's surface seen from a little above: further out is lower on screen
    // (not behind the bucket's heap at the right of the near rim)
    return clamp(632 + Math.abs(x - 250) * 0.12 + rnd() * 50, 628, x > 300 ? 694 : 742)
  }
  /** where on the surface a fruit expected at x lands: up to six tries for a spot clear of the floaters and of the
   *  other fallers' landing spots, else the one farthest from its nearest neighbour */
  function landY(x: number) {
    return landAt(() => x)[1]
  }
  /** the same, choosing among throws as well: `gen` gives a landing x for a fresh try */
  function landAt(gen: () => number): [number, number] {
    const near = (x: number, y: number) => {
      let d = Infinity
      for (const q of floats) d = Math.min(d, Math.max(Math.abs(q.x - x) / 46, Math.abs(q.y - y) / 16))
      for (const q of fallers) d = Math.min(d, Math.max(Math.abs(q.lx - x) / 46, Math.abs(q.wy - y) / 16))
      return d
    }
    let best: [number, number] = [0, 0]
    let bestD = -1
    for (let i = 0; i < 6; i++) {
      const x = gen()
      const y = waterY(x)
      const d = near(x, y)
      if (d >= 1) return [x, y]
      if (d > bestD) {
        bestD = d
        best = [x, y]
      }
    }
    return best
  }

  /** levels j..n slid off toward `side` (the model has already removed them) */
  function spill(sl: Slide) {
    const gone = levels.splice(sl.from - 1)
    gone.forEach((lv, i) => {
      const k = sl.from + i
      const x = SHELF.x + sl.lost[i]
      // each one is thrown a little differently, so they do not all come down in one heap (none past x 296, where
      // the bucket's heap would hide it)
      const [lx, wy] = landAt(() => Math.min(296, x + sl.side * (30 + rnd() * 160) * 0.6))
      const vx = (lx - x) / 0.6
      fallers.push({ spr: spr(lv.idx, lv.label), x, y: levelY(k) - pose.rise, vx, vy: -20 - rnd() * 30, rot: 0, vr: sl.side * (1.5 + rnd() * 2), wy, lx, wait: i * 0.03 })
    })
    fallen += gone.length
    visitFallen += gone.length
    store.set('stack.fallen', fallen)
    hooks.onCount(model.n, best)
    falls++
    if (falls <= 3 || falls % 3 === 0) say('stack_fall', { k: gone.length }, false)
    act('topple')
    track('topple', { lost: gone.length, kept: model.n })
    // the card's picture: the fruit is still where the pile was (the fallers have not moved yet)
    if (!firstFall) {
      firstFall = true
      sharePeak('stack', peak(true))
    }
  }

  function yawn() {
    yawnT = t
    yawns++
    act('yawn')
    track('yawn', { n: yawns })
    say('stack_yawn', {}, false, 3200)
    sharePeak('stack', peak(true))
    // the event link: beside the head, 2.6 s after the line
    offer('stack', 'calm', () => screenOf(SHELF.x - 40, SHELF.y - 30), 2600)
  }

  const screenOf = (x: number, y: number) => [view.ox + x * view.s, view.oy + (y + ease) * view.s] as const

  /** the picture for the share card: the head and the stack, drawn again into a wide frame (the card's window
   *  is about 1.9 : 1, so the scene is re-baked wider than the phone's) */
  function snapshot(): HTMLCanvasElement {
    const n = model.n
    const y0 = Math.min(levelY(Math.max(1, n)) - 40, 430)
    const y1 = 690
    const H = y1 - y0
    const W = H * 1.9
    const s = Math.min(2, 1200 / W)
    const v: View = { s, ox: -(232 - W / 2) * s, oy: -y0 * s, w: Math.round(W * s), h: Math.round(H * s), dpr: 1, desktop: true }
    const c = makeCanvas(v.w, v.h)
    const sc = bakeScene(v, paintBucketFruit)
    draw(c.getContext('2d', { alpha: false })!, v, sc, 0)
    return c
  }
  live.snap = snapshot
  live.data = () => ({ n: Math.max(best, model.n), f: fallen, y: yawns })

  function stepModel(dt: number) {
    acc += dt
    while (acc >= STEP) {
      acc -= STEP
      const sl = model.step()
      if (sl) spill(sl)
    }
  }

  function update(dt: number) {
    t += dt
    pose.rise = 0.75 * (1 - Math.cos((t * Math.PI * 2) / 4))
    // the breath out shows in the cold: a wisp each time the rise passes its top (every 4 s, whatever is going on)
    if (!SHOT && !REDUCED) {
      if (Math.floor((t - 2) / 4) !== Math.floor((t - dt - 2) / 4)) wisps.push({ t: 0, big: false })
      for (let i = wisps.length - 1; i >= 0; i--) if ((wisps[i].t += dt) > 1.6) wisps.splice(i, 1)
    }
    // the blink at three high: shut and back to half in 0.3 s (the eye never opens wider than half)
    if (blinkT >= 0) {
      const u = (t - blinkT) / 0.3
      pose.lid = u >= 1 ? 0 : 2 * Math.sin(u * Math.PI)
      if (u >= 1) blinkT = -1
    }
    if (touched) {
      if (!SHOT) sound.water(t)
      if (model.n > 0 && t - lastTouch > 20) say('stack_wait')
    }
    if (yawnT < 0) stepModel(dt)
    // the ear flick: 20 degrees and back in 0.3 s
    if (earT >= 0) {
      const u = (t - earT) / 0.3
      pose.ear = u >= 1 ? 0 : Math.sin(u * Math.PI)
      if (u >= 1) earT = -1
    }
    // the yawn: 1.2 s; the twelve slide off the back
    if (yawnT >= 0) {
      const u = (t - yawnT) / 1.2
      pose.yawn = u >= 1 ? 0 : Math.sin(Math.min(1, u) * Math.PI)
      // the yawn itself breathes out one big one
      if (!SHOT && !REDUCED && u > 0.25 && (t - dt - yawnT) / 1.2 <= 0.25) wisps.push({ t: 0, big: true })
      if (u > 0.25 && levels.length) {
        // the column, tipped back with the head, goes over backwards as one piece: the higher, the faster
        const a = headTilt(pose.yawn)
        const ca = Math.cos(a)
        const sa = Math.sin(a)
        const gone = levels.splice(0)
        const xs = gone.map((_, i) => SHELF.x + model.drawnX(i + 1))
        model.reset()
        // the base: where the bottom one sits on the tipped head
        const bdx = xs[0] - HEAD_PIVOT.x
        const bdy = levelY(1) - pose.rise - HEAD_PIVOT.y
        const fr: Faller[] = []
        const hs: number[] = []
        gone.forEach((lv, i) => {
          const k = i + 1
          const f: Faller = { spr: spr(lv.idx, lv.label), x: 0, y: 0, vx: 0, vy: 0, rot: a, vr: 1.2 + k * 0.1, wy: landY(330 + k * 5), lx: 330 + k * 5, wait: Infinity, back: true }
          fallers.push(f)
          fr.push(f)
          hs.push(LEVEL * i + (xs[i] - xs[0]) * 0)
        })
        topple = { fr, hs, bx: HEAD_PIVOT.x + bdx * ca - bdy * sa, by: HEAD_PIVOT.y + bdx * sa + bdy * ca, th: a, w: 0.4, v: 20 }
        void ca
        fallen += gone.length
        store.set('stack.fallen', fallen)
        hooks.onCount(0, best)
      }
      if (u >= 1) yawnT = -1
    }
    // the column goes over backwards as one piece, its foot sliding back along the head, then it comes apart
    if (topple) {
      const T = topple
      T.v += 160 * dt
      T.bx += T.v * dt
      T.by -= T.v * dt * Math.tan(headTilt(pose.yawn))
      T.w += 5.5 * dt
      T.th += T.w * dt
      const s = Math.sin(T.th)
      const c = Math.cos(T.th)
      T.fr.forEach((f, i) => {
        const h = T.hs[i]
        f.x = T.bx + h * s
        f.y = T.by - h * c
        f.rot = T.th
        f.vx = T.v + h * T.w * c
        f.vy = h * T.w * s
      })
      if (T.th > 0.95 || T.bx > HEAD_PIVOT.x + 6) {
        for (const f of T.fr) f.wait = 0
        topple = null
      }
    }
    // fallers
    for (let i = fallers.length - 1; i >= 0; i--) {
      const f = fallers[i]
      if (f.wait > 0) {
        f.wait -= dt
        continue
      }
      f.vy += GRAV * dt
      f.x += f.vx * dt
      f.y += f.vy * dt
      f.rot += f.vr * dt
      if (f.back && f.x < HEAD_PIVOT.x + 14) {
        // the top of the (tipped) head: it rides on it, and off the back
        const a = headTilt(pose.yawn)
        const top = HEAD_PIVOT.y + (SHELF.y - 4 - HEAD_PIVOT.y) - (f.x - HEAD_PIVOT.x) * Math.tan(a) - f.spr.b - pose.rise
        if (f.y > top) {
          f.y = top
          f.vy = Math.min(f.vy, 0)
          f.vx += 120 * dt
        }
      }
      if (f.y >= f.wy) {
        fallers.splice(i, 1)
        // a run of plops goes a little lower each time
        plopRun = t - plopAt < 0.4 ? plopRun + 1 : 0
        plopAt = t
        if (!SHOT) {
          sound.plop(Math.pow(0.94, Math.min(plopRun, 10)), f.half ? 0.5 : 1)
          haptic(5)
        }
        if (floats.length + 1 === 10) say('stack_yuzu')
        rings.push({ x: f.x, y: f.wy + 4, t: 0, big: 0.7 }, { x: f.x, y: f.wy + 4, t: -0.12, big: 0.9 }, { x: f.x, y: f.wy + 4, t: -0.26, big: 1.1 })
        splashAt = t
        const rest = (rnd() - 0.5) * 0.3
        let rot0 = 0
        if (!REDUCED) {
          // the crown: drops thrown up and out, back down under the same gravity
          for (let k = f.half ? 4 : 7; k > 0; k--) {
            // thrown up from the ring where the fruit cuts the surface, outward
            const side = rnd() < 0.5 ? -1 : 1
            const hw = f.spr.a * 0.95
            drops.push({ x: f.x + side * hw * (0.75 + rnd() * 0.35), y: f.wy + 1, vx: side * (20 + rnd() * 70), vy: -150 - rnd() * 110, r: 1.2 + rnd(), wy: f.wy + 2 })
          }
          lips.push({ x: f.x, y: f.wy + 4, t: 0 })
          // it goes in at the angle it fell at (no more than a third of a turn either way) and rights itself
          const a = f.rot - rest
          rot0 = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.6, 0.6)
        }
        floats.push({ spr: fruitSprite(f.spr.idx, f.spr.label, R, true), x: f.x, y: f.wy, t: 0, vx: Math.sign(f.vx || 1) * (2 + rnd() * 3), rot: rest, rot0, dunk: REDUCED ? 0 : 11 })
        if (floats.length > MAX_FLOAT) {
          // the oldest drifts off: give it a push toward the nearer edge
          const o = floats.find((q) => Math.abs(q.vx) < 30)
          if (o) o.vx = o.x < 240 ? -40 : 40
        }
      }
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]
      f.t += dt
      f.x += f.vx * dt * (f.t > 2 ? 1 : f.t / 2)
      const [x0, x1] = spanX(view)
      if (f.x < x0 - 40 || f.x > x1 + 40) floats.splice(i, 1)
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].t += dt
      if (rings[i].t > 1.6) rings.splice(i, 1)
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const q = drops[i]
      q.vy += GRAV * dt
      q.x += q.vx * dt
      q.y += q.vy * dt
      if (q.vy > 0 && q.y >= q.wy) drops.splice(i, 1)
    }
    for (let i = lips.length - 1; i >= 0; i--) if ((lips[i].t += dt) > 0.25) lips.splice(i, 1)
    if (t - neckRingAt > 4) {
      neckRingAt = t
      rings.push({ x: 262, y: WATER_Y + 2, t: 0, big: 0.8 })
    }
    if (carried && carried.drop >= 0) {
      carried.drop += dt
      if (carried.drop >= DROP_T) land(carried.x)
    }
    peelSpin = Math.max(0, peelSpin - dt)
    const [x0, x1] = spanX(view)
    stepSteam(steam, dt, x0, x1, rnd)
    stepSnow(snow, dt)
    let want = clamp((model.n - 8) * 15, 0, 60)
    // desktop (1.4x): pan far enough that the top of the pile stays under the count and the input
    // (counting the one being carried, so the pan is there before it lands)
    const top = model.n + (carried ? 1 : 0)
    if (view.desktop && top > 8) want = clamp(Math.max(want, (PILLS_CSS - view.oy) / view.s - (levelY(top) - 30)), 0, PAN_DESK)
    ease += (want - ease) * Math.min(1, dt * 3)
  }

  // ---------- drawing ----------
  function draw(g: CanvasRenderingContext2D = ctx, view0: View | null = null, sc: Scene | null = scene, e = ease) {
    if (!sc || !capy) return
    const view = view0 ?? viewNow
    const ease = e
    const scene = sc
    const d = view.dpr
    g.setTransform(1, 0, 0, 1, 0, 0)
    const shift = Math.round(ease * view.s * d)
    // above the baked set, when the camera pans further than it reaches: the colour of its own top row, no seam
    if (shift > scene.head) {
      g.fillStyle = scene.top
      g.fillRect(0, 0, g.canvas.width, shift - scene.head)
    }
    g.drawImage(scene.back, 0, shift - scene.head)
    g.setTransform(view.s * d, 0, 0, view.s * d, view.ox * d, (view.oy + ease * view.s) * d)
    const [x0, x1] = spanX(view)
    drawRings(g, rings)
    drawReflection(g, view, ease)
    drawCapy(g, capy, pose)
    drawWisps(g)
    // steam rises off the whole surface: over the capybara's back too, behind the stack
    drawSteam(g, puffImg, steam, x0, x1)
    drawStack(g)
    drawLips(g)
    // far to near: a nearer one is in front
    for (const f of floats.slice().sort((p, q) => p.y - q.y)) {
      const dip = f.dunk * Math.exp(-f.t / 0.55) * Math.cos((f.t * Math.PI * 2) / 0.95)
      drawFloating(g, f.spr, f.x, f.y - f.spr.b * 0.2, f.rot + f.rot0 * Math.exp(-f.t / 0.5), dip)
    }
    drawPeel(g)
    for (const f of fallers) drawFruit(g, f.spr, f.x, f.y, f.rot)
    drawDrops(g)
    g.setTransform(1, 0, 0, 1, 0, shift - scene.head)
    g.drawImage(scene.front, 0, 0)
    g.setTransform(view.s * d, 0, 0, view.s * d, view.ox * d, view.oy * d)
    drawSnow(g, snow, x0, x1)
  }

  function drawStack(g: CanvasRenderingContext2D) {
    drawLevels(g)
    drawCarried(g)
  }

  /** the pile on the head (also what the water mirrors) */
  function drawLevels(g: CanvasRenderingContext2D) {
    const n = model.n
    const lean = REDUCED ? 0 : model.phi
    // during the yawn the stack tips back with the head
    const tilt = yawnT >= 0 ? headTilt(pose.yawn) : 0
    g.save()
    if (tilt) {
      g.translate(HEAD_PIVOT.x, HEAD_PIVOT.y)
      g.rotate(tilt)
      g.translate(-HEAD_PIVOT.x, -HEAD_PIVOT.y)
    }
    let px = SHELF.x
    let py = SHELF.y - pose.rise
    let pa = 34
    for (let k = 1; k <= n; k++) {
      const lv = levels[k - 1]
      const s = spr(lv.idx, lv.label)
      let x = SHELF.x + model.x[k] + lean * LEVEL * k
      // the warning: past 80% of its limit, the level above the joint shivers 0.8 px
      if (!REDUCED && (model.load[k] ?? 0) > 0.8) x += Math.sin(t * 90 + k) * 0.8
      const y = levelY(k) - pose.rise
      const age = t - lv.at
      const sq = !REDUCED && age < SQUASH_T ? 0.08 * Math.sin((age / SQUASH_T) * Math.PI) : 0
      drawContact(g, x + 1, y + s.b - 2, Math.min(pa, s.a))
      drawFruit(g, s, x, y, 0, sq)
      px = x
      py = y
      pa = s.a
    }
    void px
    void py
    g.restore()
  }

  function drawCarried(g: CanvasRenderingContext2D) {
    const n = model.n
    if (carried) {
      if (!carried.spr) carried.spr = spr(carried.idx, carried.label)
      const top = n ? levelY(n) - pose.rise : SHELF.y - pose.rise
      const y0 = top - CARRY_UP - (n ? 0 : 0)
      const u = carried.drop >= 0 ? Math.min(1, carried.drop / DROP_T) : 0
      drawFruit(g, carried.spr, carried.x, y0 + (levelY(n + 1) - pose.rise - y0) * u * u)
    }
  }

  /** the animal and the pile mirrored in the surface: drawn small (the blur is the upscale, as the fence does it, no
   *  ctx.filter), darkened toward the water and faded with distance, then laid on the water in strips that each shift
   *  a little sideways, more after something has gone in. The capybara does not move; its reflection does. */
  let refl: { key: string; small: HTMLCanvasElement; up: HTMLCanvasElement } | null = null
  function drawReflection(g: CanvasRenderingContext2D, v: View, e: number) {
    if (!capy) return
    const [x0, x1] = spanX(v)
    const sw = x1 - x0
    const d = v.dpr
    const RR = Math.min(3, v.s * d)
    const key = `${sw.toFixed(2)}|${RR}`
    if (!refl || refl.key !== key) refl = { key, small: makeCanvas(sw * RK, RH * RK), up: makeCanvas(sw * RR, RH * RR) }
    const { small, up } = refl
    const rg = small.getContext('2d')!
    rg.setTransform(1, 0, 0, 1, 0, 0)
    rg.globalCompositeOperation = 'source-over'
    rg.clearRect(0, 0, small.width, small.height)
    // design (x, y) -> (x - x0, (WATER_Y - y) / 2) at RK: the mirror line is the top of this canvas
    rg.setTransform(RK, 0, 0, -0.5 * RK, -x0 * RK, WATER_Y * 0.5 * RK)
    rg.save()
    rg.beginPath()
    rg.rect(x0, 360, sw, 252.5)
    rg.clip()
    drawCapyAbove(rg, capy, pose)
    drawLevels(rg)
    rg.restore()
    rg.setTransform(1, 0, 0, 1, 0, 0)
    rg.globalCompositeOperation = 'source-atop'
    rg.fillStyle = 'rgba(70,96,92,0.35)'
    rg.fillRect(0, 0, small.width, small.height)
    rg.globalCompositeOperation = 'destination-in'
    const fd = rg.createLinearGradient(0, 0, 0, small.height)
    fd.addColorStop(0, 'rgba(0,0,0,1)')
    fd.addColorStop(0.35, 'rgba(0,0,0,0.55)')
    fd.addColorStop(1, 'rgba(0,0,0,0)')
    rg.fillStyle = fd
    rg.fillRect(0, 0, small.width, small.height)
    rg.globalCompositeOperation = 'source-over'
    // scaled up whole first, so the strips below cut an already smooth picture (no seams)
    const ug = up.getContext('2d')!
    ug.setTransform(1, 0, 0, 1, 0, 0)
    ug.clearRect(0, 0, up.width, up.height)
    ug.imageSmoothingEnabled = true
    ug.imageSmoothingQuality = 'high'
    ug.drawImage(small, 0, 0, up.width, up.height)
    // the strips, on whole device rows so they neither overlap nor leave a gap
    const k = v.s * d
    const bx = (v.ox + x0 * v.s) * d
    const by = (v.oy + (e + WATER_Y + 1) * v.s) * d
    const tt = SHOT ? 0 : t
    const amp = 1 + 2.5 * Math.exp(-(t - splashAt) / 0.5)
    g.save()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 0.36
    g.imageSmoothingEnabled = true
    g.imageSmoothingQuality = 'high'
    let ya = Math.round(by)
    for (let i = 0; i < STRIPS; i++) {
      const yb = Math.round(by + ((i + 1) * RH * k) / STRIPS)
      if (yb <= ya) continue
      const dx = REDUCED ? 0 : Math.round(Math.sin(i * 0.9 + tt * 1.1) * (0.4 + i * 0.1) * amp * k)
      const sy = ((ya - by) / (RH * k)) * up.height
      const sh = ((yb - ya) / (RH * k)) * up.height
      g.drawImage(up, 0, Math.max(0, sy), up.width, sh, Math.round(bx) + dx, ya, Math.round(sw * k), yb - ya)
      ya = yb
    }
    g.restore()
  }

  /** the breath wisps at the nostril; they follow the head as it tips in the yawn */
  function drawWisps(g: CanvasRenderingContext2D) {
    if (!wisps.length) return
    const a = headTilt(pose.yawn)
    const ox = HEAD_PIVOT.x + (106 - HEAD_PIVOT.x) * Math.cos(a) - (516 - HEAD_PIVOT.y) * Math.sin(a)
    const oy = HEAD_PIVOT.y + (106 - HEAD_PIVOT.x) * Math.sin(a) + (516 - HEAD_PIVOT.y) * Math.cos(a) - pose.rise
    for (const w of wisps) {
      const u = w.t / 1.6
      const e = 1 - (1 - u) * (1 - u)
      const r = (w.big ? 10 + 30 * e : 6 + 18 * e) / 2
      g.globalAlpha = (w.big ? 0.28 : 0.2) * Math.sin(Math.PI * u)
      g.drawImage(puffImg, ox - 16 * e - r, oy - 10 * e - r, r * 2, r * 2)
    }
    g.globalAlpha = 1
  }

  /** the lip of water that stands up round a fruit as it goes in, and falls back */
  function drawLips(g: CanvasRenderingContext2D) {
    g.lineWidth = 1.5
    g.lineCap = 'round'
    for (const l of lips) {
      const up = l.t < 0.09 ? 1 - (1 - l.t / 0.09) ** 2 : 1 - ((l.t - 0.09) / 0.16) ** 2
      const h = 9 * clamp(up, 0, 1)
      const w = 30 + 14 * Math.min(1, l.t / 0.25)
      if (h < 0.3) continue
      g.strokeStyle = `rgba(244,252,248,${(0.85 - l.t * 1.6).toFixed(3)})`
      g.beginPath()
      g.ellipse(l.x, l.y, w / 2, h, 0, Math.PI, Math.PI * 2)
      g.stroke()
    }
  }

  /** the crown's drops, each a short streak along its flight */
  function drawDrops(g: CanvasRenderingContext2D) {
    if (!drops.length) return
    g.strokeStyle = 'rgba(234,244,239,0.9)'
    g.lineCap = 'round'
    for (const q of drops) {
      const sp = Math.hypot(q.vx, q.vy) || 1
      const len = clamp(sp * 0.012, 2, 5)
      g.lineWidth = q.r * 1.5
      g.beginPath()
      g.moveTo(q.x - (q.vx / sp) * len, q.y - (q.vy / sp) * len)
      g.lineTo(q.x, q.y)
      g.stroke()
    }
  }

  function drawPeel(g: CanvasRenderingContext2D) {
    const bob = Math.sin(t * 1.3) * 1.5
    g.save()
    g.translate(PEEL.x, PEEL.y + bob)
    g.rotate(peelSpin * 9 - 0.3)
    // a curl of mandarin peel: orange outside, white pith inside, floating
    g.lineCap = 'round'
    const turns = 1.6
    g.beginPath()
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * turns * Math.PI * 2
      const r = 3 + i * 0.28
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r * 0.45
      if (i) g.lineTo(x, y)
      else g.moveTo(x, y)
    }
    g.strokeStyle = '#F2E6CC'
    g.lineWidth = 6
    g.stroke()
    g.strokeStyle = '#E8861C'
    g.lineWidth = 4
    g.stroke()
    g.restore()
    g.strokeStyle = 'rgba(240,250,245,0.6)'
    g.lineWidth = 1
    g.beginPath()
    g.ellipse(PEEL.x, PEEL.y + 6 + bob, 15, 3, 0, 0, Math.PI)
    g.stroke()
  }

  // ---------- input ----------
  const toDesign = (e: PointerEvent) => ({ x: (e.clientX - view.ox) / view.s, y: (e.clientY - view.oy) / view.s - ease })
  let press: { x: number; y: number; at: number; on: 'face' | 'peel' | null } | null = null
  const onTarget = (p: { x: number; y: number }): 'face' | 'peel' | null => {
    if (p.x >= FACE.x0 && p.x <= FACE.x1 && p.y >= FACE.y0 && p.y <= FACE.y1) return 'face'
    if (Math.hypot(p.x - PEEL.x, p.y - PEEL.y) < 22) return 'peel'
    return null
  }
  const carryX = (x: number) => clamp(x, SHELF.x + (model.n ? model.drawnX(model.n) : 0) - CARRY_X, SHELF.x + (model.n ? model.drawnX(model.n) : 0) + CARRY_X)
  function newCarry(x: number) {
    if (yawnT >= 0) return
    const idx = dealt
    carried = { x: carryX(x), drop: -1, idx, label: labelFor(idx), spr: null }
  }
  function down(e: PointerEvent) {
    if (frozen) return
    const p = toDesign(e)
    const on = onTarget(p)
    press = { x: p.x, y: p.y, at: performance.now(), on }
    lastTouch = t
    if (!touched) {
      touched = true
      hooks.onFirst?.()
      track('play_start')
    }
    sound.unlock()
    if (on) return
    if (!carried) newCarry(p.x)
  }
  function move(e: PointerEvent) {
    if (frozen) return
    const p = toDesign(e)
    if (e.pointerType === 'mouse' && !press && !carried) newCarry(p.x)
    if (carried && carried.drop < 0) carried.x = carryX(p.x)
  }
  function up(e: PointerEvent) {
    if (frozen || !press) return
    const p = toDesign(e)
    const pr = press
    press = null
    if (pr.on) {
      if (performance.now() - pr.at < TAP_MS && Math.hypot(p.x - pr.x, p.y - pr.y) < TAP_PX) {
        if (pr.on === 'face') {
          earT = t
          sound.flick()
          if (++faceTaps === 3) say('stack_dnd')
        } else {
          peelSpin = 0.6
          offer('stack', 'peel', () => screenOf(PEEL.x, PEEL.y - 14))
        }
      }
      return
    }
    if (carried && carried.drop < 0) {
      dealt++
      carried.drop = 0
    }
  }
  canvas.addEventListener('pointerdown', down)
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)

  // ---------- loop ----------
  const frameMs: number[] = []
  let raf = 0
  let last = performance.now()
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!frozen) {
      const t0 = performance.now()
      update(dt)
      const busy = carried || fallers.length || drops.length || lips.length || yawnT >= 0 || Math.abs(model.w) > 1e-4 || earT >= 0 || rings.length > 1 || floats.some((f) => f.t < 6) || peelSpin > 0
      if (busy || now - lastDraw > 50) {
        draw()
        lastDraw = now
        if (DEV) frameMs.push(performance.now() - t0)
      }
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)

  // ---------- the scripted stills (?shot=) ----------
  function place(offsets: number[], run = 1.2) {
    for (const o of offsets) {
      const idx = dealt++
      const d = model.drop(o)
      if (d.kind === 'land') levels.push({ idx, label: labelFor(idx), at: -10 })
      for (let i = 0; i < Math.round(run / STEP); i++) {
        const sl = model.step()
        if (sl) spill(sl)
      }
    }
  }
  /** run drops until the one that brings the pile down, and stop one step before it slides */
  function placeUntilFall(o: number): boolean {
    for (let d = 0; d < 20; d++) {
      const idx = dealt++
      model.drop(o)
      levels.push({ idx, label: labelFor(idx), at: -10 })
      for (let i = 0; i < Math.round(1.2 / STEP); i++) {
        const save = { x: model.x.slice(), phi: model.phi, w: model.w, load: model.load.slice() }
        const sl = model.step()
        if (sl) {
          model.x = save.x
          model.phi = save.phi
          model.w = save.w
          model.load = save.load
          // the step before: the load of the failing joint is just under 1
          return true
        }
      }
    }
    return false
  }
  function simulate(sec: number) {
    for (let i = 0; i < Math.round(sec / (1 / 60)); i++) update(1 / 60)
  }

  function setupShot(shot: string) {
    t = 1 // breath near the bottom of its rise
    switch (shot) {
      case 'cap':
        break
      case 'one':
        place([0])
        break
      case 'six':
      case 'card':
        place([6, -6, 6, -6, 6, -6])
        break
      case 'lean':
        placeUntilFall(6)
        break
      case 'fall': {
        placeUntilFall(4)
        // let it go and look 0.25 s in
        frozen = false
        const sl = model.step()
        if (sl) spill(sl)
        // 0.25 s in, nothing has reached the water yet (it falls ~180 px); the first plop comes at about 0.45 s
        simulate(Number(Q.get('ft')) || 0.62)
        rings.splice(0, rings.length, ...rings.filter((r) => r.big < 1 || r.t < 0.6).slice(-1))
        break
      }
      case 'og':
      case 'float': {
        // og (the 1200 x 630 link preview): five on the head and a few in the water
        const og = shot === 'og'
        place(og ? [3, -3, 4, -2, 2] : [2, -3])
        const fr = rng(17)
        // ten spread over the bath, none hidden by the bucket, none on top of another
        for (let tries = 0; floats.length < (og ? 6 : 10) && tries < 4000; tries++) {
          const x = 28 + fr() * 330
          const y = 634 + fr() * 100
          if ((x > 300 && y > 694) || Math.hypot(x - PEEL.x, y - PEEL.y) < 44) continue
          if (floats.some((q) => Math.abs(q.x - x) < 56 && Math.abs(q.y - y) < 26)) continue
          const idx = dealt++
          floats.push({ spr: fruitSprite(idx, labelFor(idx), R, true), x, y, t: 8, vx: 0, rot: (fr() - 0.5) * 0.2, rot0: 0, dunk: 0 })
        }
        floats.sort((p, q) => p.y - q.y)
        break
      }
      case 'yawn': {
        place([1, -1, 1, 0, -1, 1, 0, -1, 1, 0, -1, 0])
        yawnT = t
        frozen = false
        simulate(Number(Q.get('ft')) || 0.62)
        break
      }
    }
    if (shot !== 'fall' && shot !== 'yawn') {
      model.phi = shot === 'lean' ? model.phi : 0
      model.w = 0
    }
    frozen = true
    rings.splice(0, rings.length, ...rings.filter((r) => r.t >= 0 && r.t < 1.6))
    if (shot === 'cap' || shot === 'one' || shot === 'six') rings.push({ x: 262, y: WATER_Y + 2, t: 0.5, big: 0.8 })
    for (const q of steam) q.t = q.life * (0.18 + ((q.x * 7) % 40) / 100)
    hooks.onCount(model.n, best)
    draw()
  }

  if (SHOT) setupShot(SHOT)
  else hooks.onCount(0, best)

  // line 11: the winter solstice (21 to 23 December, device date; ?date=YYYY-MM-DD overrides it)
  const dq = /^\d{4}-(\d{2})-(\d{2})$/.exec(Q.get('date') || '')
  const today = dq ? [Number(dq[1]), Number(dq[2])] : [new Date().getMonth() + 1, new Date().getDate()]
  const solstice = today[0] === 12 && today[1] >= 21 && today[1] <= 23
  if (solstice) {
    if (SHOT) hooks.onLine?.('stack_solstice', {}, 6000)
    else window.setTimeout(() => say('stack_solstice', {}, true, 4200), 900)
  }

  // session_stack: on leaving, once per new count
  let sentSession = ''
  const onVis = () => {
    if (document.visibilityState !== 'hidden' || SHOT) return
    const key = `${placed}:${fallen}`
    if (!visitPlaced || key === sentSession) return
    sentSession = key
    track('session_stack', { placed: visitPlaced, best, fallen: visitFallen })
  }
  document.addEventListener('visibilitychange', onVis)
  requestAnimationFrame(() => requestAnimationFrame(() => hooks.onReady()))

  if (DEV) {
    ;(window as unknown as { __stack: unknown }).__stack = {
      frameMs,
      model,
      drop: (o: number) => {
        newCarry(SHELF.x + (model.n ? model.drawnX(model.n) : 0) + o)
        dealt++
        if (carried) carried.drop = 0
      },
    }
  }
  void BATH

  return {
    setLabels(l: string[], k: number) {
      labels = l.length ? l : labels
      own = k
    },
    dispose() {
      document.removeEventListener('visibilitychange', onVis)
      cancelAnimationFrame(raf)
      disposeCanvas()
      canvas.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    },
  }
}
