// The bath at dusk in winter (spec section 4, "The rest"): a blurred bamboo fence with snow on it, a paper lantern
// on a post, the far rim of wet granite with snow caps, opaque milky-green water, the near rim, a wooden bucket of
// mandarins. Everything except the fruit and the lantern is cool and darker. Baked into a back and a front layer
// at device resolution; steam, snow and ripples are drawn live.
import { BATH, BUCKET, DESIGN_H, LANTERN, type View, WATER_Y, makeCanvas, rng } from './geom'

/** the visible design-x range for this view (the scene fills the width on desktop) */
export function spanX(v: View): [number, number] {
  return [-v.ox / v.s - 4, (v.w - v.ox) / v.s + 4]
}

function begin(v: View, alpha: boolean): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = makeCanvas(v.w * v.dpr, v.h * v.dpr)
  const g = c.getContext('2d', { alpha })!
  g.setTransform(v.s * v.dpr, 0, 0, v.s * v.dpr, v.ox * v.dpr, v.oy * v.dpr)
  return [c, g]
}

/** a granite stone: a rounded lump, dark and wet, lit on top, with a cap of snow (blue on its shadow side) */
function stone(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rnd: () => number, snow: number, wet: number) {
  const pts: [number, number][] = []
  const n = 9
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI
    const r = 0.86 + rnd() * 0.2
    pts.push([x + Math.cos(a) * (w / 2) * r, y + Math.sin(a) * h * r])
  }
  const path = new Path2D()
  path.moveTo(x - w / 2 - 2, y + h * 0.5)
  path.lineTo(pts[0][0], pts[0][1])
  for (let i = 1; i < n; i++) {
    const [px, py] = pts[i - 1]
    const [qx, qy] = pts[i]
    path.quadraticCurveTo(px, py, (px + qx) / 2, (py + qy) / 2)
  }
  path.lineTo(pts[n - 1][0], pts[n - 1][1])
  path.lineTo(x + w / 2 + 2, y + h * 0.5)
  path.closePath()
  const top = y - h
  const grd = g.createLinearGradient(x - w * 0.3, top, x + w * 0.3, y + h * 0.4)
  grd.addColorStop(0, '#4E5458')
  grd.addColorStop(0.45, '#3B3F42')
  grd.addColorStop(1, '#25292C')
  g.fillStyle = grd
  g.fill(path)
  // granite grain
  g.save()
  g.clip(path)
  for (let i = 0; i < (w * h) / 14; i++) {
    const px = x - w / 2 + rnd() * w
    const py = top + rnd() * h * 1.5
    g.fillStyle = rnd() < 0.5 ? 'rgba(200,210,220,0.10)' : 'rgba(10,12,14,0.25)'
    g.fillRect(px, py, 0.8 + rnd(), 0.8 + rnd())
  }
  // wet sheen along the lower edge
  if (wet) {
    const wg = g.createLinearGradient(0, y - 4, 0, y + h * 0.5)
    wg.addColorStop(0, 'rgba(150,175,190,0)')
    wg.addColorStop(0.5, `rgba(150,175,190,${0.14 * wet})`)
    wg.addColorStop(1, 'rgba(10,14,18,0.3)')
    g.fillStyle = wg
    g.fillRect(x - w / 2 - 2, y - 4, w + 4, h)
  }
  g.restore()
  if (snow > 0) {
    // a cap of snow on the top, lumpy, with a blue shadow side to the lower right
    const sw = w * (0.55 + rnd() * 0.25) * snow
    const sx = x - w * 0.08 + (rnd() - 0.5) * w * 0.15
    const sy = top + h * 0.12
    const sh = 3 + h * 0.22 * snow
    const cap = new Path2D()
    cap.moveTo(sx - sw / 2, sy + sh * 0.7)
    cap.bezierCurveTo(sx - sw * 0.45, sy - sh * 0.6, sx - sw * 0.1, sy - sh * 1.1, sx + sw * 0.12, sy - sh * 0.9)
    cap.bezierCurveTo(sx + sw * 0.4, sy - sh * 0.8, sx + sw * 0.55, sy, sx + sw / 2, sy + sh * 0.8)
    cap.bezierCurveTo(sx + sw * 0.2, sy + sh * 1.15, sx - sw * 0.25, sy + sh * 1.1, sx - sw / 2, sy + sh * 0.7)
    g.fillStyle = '#C9D6E6'
    g.fill(cap)
    g.save()
    g.clip(cap)
    g.fillStyle = '#F2F5F7'
    g.beginPath()
    g.ellipse(sx - sw * 0.1, sy - sh * 0.35, sw * 0.5, sh * 0.95, -0.1, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }
}

function fence(v: View, x0: number, x1: number): HTMLCanvasElement {
  // drawn small and scaled up: the blur is the upscale, which works the same on every browser
  const k = 0.22
  const w = Math.ceil((x1 - x0) * k) + 2
  const h = Math.ceil(640 * k) + 2
  const c = makeCanvas(w, h)
  const g = c.getContext('2d')!
  g.scale(k, k)
  g.translate(-x0, 0)
  const rnd = rng(11)
  // poles
  let x = x0 - 6
  while (x < x1 + 10) {
    const pw = 15 + rnd() * 6
    const top = 92 + rnd() * 18
    const grd = g.createLinearGradient(x, 0, x + pw, 0)
    const t = rnd()
    const mid = t < 0.5 ? '#46566C' : '#3F4E63'
    grd.addColorStop(0, '#323E53')
    grd.addColorStop(0.35, mid)
    grd.addColorStop(0.7, '#38455A')
    grd.addColorStop(1, '#2B3547')
    g.fillStyle = grd
    g.fillRect(x, top, pw, 640 - top)
    // nodes
    for (let y = top + 30 + rnd() * 40; y < 640; y += 70 + rnd() * 30) {
      g.fillStyle = 'rgba(25,32,44,0.55)'
      g.fillRect(x, y, pw, 3)
      g.fillStyle = 'rgba(120,140,165,0.22)'
      g.fillRect(x, y + 3, pw, 2)
    }
    // snow on the cut top
    g.fillStyle = '#C9D6E6'
    g.beginPath()
    g.ellipse(x + pw / 2, top, pw * 0.62, 7, 0, Math.PI, 0)
    g.fill()
    g.fillStyle = '#E6ECF2'
    g.beginPath()
    g.ellipse(x + pw / 2 - 1.5, top - 1, pw * 0.45, 5, 0, Math.PI, 0)
    g.fill()
    x += pw + 1.5
  }
  // two cross rails of split bamboo, tied, with snow along the upper one
  for (const ry of [236]) {
    const grd = g.createLinearGradient(0, ry - 7, 0, ry + 7)
    grd.addColorStop(0, '#4A5A72')
    grd.addColorStop(1, '#2A3446')
    g.fillStyle = grd
    g.fillRect(x0, ry - 7, x1 - x0, 14)
    // a thin, broken line of snow lying on it
    g.fillStyle = 'rgba(206,218,232,0.55)'
    for (let sx = x0; sx < x1; ) {
      const len = 30 + rnd() * 70
      g.fillRect(sx, ry - 9.5, len, 3)
      sx += len + 6 + rnd() * 26
    }
  }
  void v
  return c
}

export interface Scene {
  back: HTMLCanvasElement
  front: HTMLCanvasElement
  /** the colour of the back layer's top row: the fill above it when the camera pans down */
  top: string
  /** device px of extra set baked above the view (both layers are drawn this much higher) */
  head: number
}

/** draws one mandarin for the bucket (the scene does not depend on the fruit module's label sprites) */
export type FruitPainter = (g: CanvasRenderingContext2D, x: number, y: number, scale: number, idx: number, rot: number) => void

/** `headroom` (design px): the back and front layers are baked this much taller at the top, so a camera pan of up to
 *  that much shows more of the set instead of a fill (desktop, where the view's top is inside the fence) */
export function bakeScene(v0: View, paintFruit: FruitPainter, headroom = 0): Scene {
  const head = Math.round(headroom * v0.s * v0.dpr)
  const v: View = head ? { ...v0, oy: v0.oy + head / v0.dpr, h: v0.h + head / v0.dpr } : v0
  const [x0, x1] = spanX(v)
  const top = -v.oy / v.s - 4
  const bottom = (v.h - v.oy) / v.s + 4
  const rnd = rng(5)

  // ---------- back ----------
  const [back, g] = begin(v, false)
  // the dusk sky over the fence
  let grd = g.createLinearGradient(0, top, 0, 260)
  grd.addColorStop(0, '#1C2433')
  grd.addColorStop(1, '#2F3A4F')
  g.fillStyle = grd
  g.fillRect(x0, top, x1 - x0, 260 - top)
  // behind the fence (it shows through the gaps between the poles)
  g.fillStyle = '#2F3A4F'
  g.fillRect(x0, 259, x1 - x0, 420)
  // the fence, blurred
  const f = fence(v, x0, x1)
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.drawImage(f, x0, 0, f.width / 0.22, f.height / 0.22)
  // dusk: darker at the top of the fence, a cold haze low down
  grd = g.createLinearGradient(0, 60, 0, 640)
  grd.addColorStop(0, 'rgba(20,26,38,0.92)')
  grd.addColorStop(0.16, 'rgba(18,24,36,0.62)')
  grd.addColorStop(0.5, 'rgba(18,24,36,0.26)')
  grd.addColorStop(0.8, 'rgba(18,24,36,0.04)')
  grd.addColorStop(1, 'rgba(150,170,190,0.14)')
  g.fillStyle = grd
  g.fillRect(x0, top, x1 - x0, 640 - top)

  // the lantern's light on the fence and the snow
  const L = LANTERN
  const glow = g.createRadialGradient(L.x, L.y, 4, L.x, L.y, 250)
  glow.addColorStop(0, 'rgba(255,200,130,0.50)')
  glow.addColorStop(0.2, 'rgba(255,186,116,0.24)')
  glow.addColorStop(0.55, 'rgba(255,176,110,0.08)')
  glow.addColorStop(1, 'rgba(255,176,110,0)')
  g.fillStyle = glow
  g.fillRect(L.x - 250, L.y - 250, 500, 500)

  // the lantern on its post
  g.fillStyle = '#2A2622'
  g.fillRect(L.x - 3, L.y + 18, 6, 160)
  g.fillStyle = '#3A332C'
  g.fillRect(L.x - 13, L.y + 18, 26, 5)
  g.fillRect(L.x - 13, L.y - 27, 26, 5)
  g.fillRect(L.x - 1, L.y - 40, 2, 14)
  {
    const lw = 30
    const lh = 42
    const body = new Path2D()
    body.moveTo(L.x - lw / 2 + 3, L.y - lh / 2)
    body.bezierCurveTo(L.x - lw / 2 - 4, L.y - 8, L.x - lw / 2 - 4, L.y + 8, L.x - lw / 2 + 3, L.y + lh / 2)
    body.lineTo(L.x + lw / 2 - 3, L.y + lh / 2)
    body.bezierCurveTo(L.x + lw / 2 + 4, L.y + 8, L.x + lw / 2 + 4, L.y - 8, L.x + lw / 2 - 3, L.y - lh / 2)
    body.closePath()
    const lg = g.createRadialGradient(L.x - 2, L.y, 2, L.x, L.y, 24)
    lg.addColorStop(0, '#FFF1D6')
    lg.addColorStop(0.55, '#FFD9A0')
    lg.addColorStop(1, '#E7A866')
    g.fillStyle = lg
    g.fill(body)
    g.save()
    g.clip(body)
    g.strokeStyle = 'rgba(150,90,40,0.35)'
    g.lineWidth = 0.8
    for (let y = L.y - lh / 2 + 5; y < L.y + lh / 2; y += 5) {
      g.beginPath()
      g.moveTo(L.x - lw, y)
      g.lineTo(L.x + lw, y)
      g.stroke()
    }
    g.restore()
    // a little snow on its roof
    g.fillStyle = '#E8EEF4'
    g.beginPath()
    g.ellipse(L.x, L.y - 28, 15, 3.5, 0, Math.PI, 0)
    g.fill()
  }

  // the far rim, behind the capybara
  for (let x = x0 - 10; x < x1 + 30; ) {
    const w = 46 + rnd() * 40
    stone(g, x + w / 2, 600 + rnd() * 4, w, 24 + rnd() * 12, rnd, 0.9 + rnd() * 0.3, 1)
    x += w * (0.72 + rnd() * 0.15)
  }

  // the water: opaque, milky green, lighter near the capybara
  const wy0 = BATH.y0 + 6
  grd = g.createRadialGradient(240, WATER_Y + 8, 10, 240, WATER_Y + 30, 260)
  grd.addColorStop(0, '#BDD2C7')
  grd.addColorStop(0.45, '#B2C9BE')
  grd.addColorStop(1, '#9DB8AE')
  g.fillStyle = grd
  const water = new Path2D()
  water.moveTo(x0, wy0 + 8)
  for (let x = x0; x <= x1 + 12; x += 12) water.lineTo(x, wy0 + 6 + Math.sin(x * 0.11) * 1.5 + (rnd() - 0.5) * 2)
  water.lineTo(x1 + 12, bottom)
  water.lineTo(x0, bottom)
  water.closePath()
  g.fill(water)
  g.save()
  g.clip(water)
  // the far edge is in the rim's shadow; the near water darker as it comes toward us
  grd = g.createLinearGradient(0, wy0, 0, wy0 + 18)
  grd.addColorStop(0, 'rgba(40,58,60,0.45)')
  grd.addColorStop(1, 'rgba(40,58,60,0)')
  g.fillStyle = grd
  g.fillRect(x0, wy0, x1 - x0, 20)
  grd = g.createLinearGradient(0, 700, 0, 790)
  grd.addColorStop(0, 'rgba(60,84,86,0)')
  grd.addColorStop(1, 'rgba(60,84,86,0.25)')
  g.fillStyle = grd
  g.fillRect(x0, 700, x1 - x0, 100)
  // slow, flat swells: soft lighter and darker bands across the surface
  for (let i = 0; i < 16; i++) {
    const y = wy0 + 14 + i * 8.5 + rnd() * 4
    const cx = x0 + rnd() * (x1 - x0)
    const len = 60 + rnd() * 120
    g.strokeStyle = rnd() < 0.55 ? 'rgba(235,245,240,0.16)' : 'rgba(70,96,98,0.10)'
    g.lineWidth = 1 + rnd() * 1.5
    g.beginPath()
    g.moveTo(cx - len / 2, y)
    g.quadraticCurveTo(cx, y - 1.5, cx + len / 2, y + 0.5)
    g.stroke()
  }
  // the lantern on the water: a column of short warm dashes under it, wider and fainter toward us
  for (let i = 0; i < 13; i++) {
    const u = i / 12
    const y = wy0 + 12 + u * u * 96 + rnd() * 2
    const w = 10 + u * 30 + rnd() * 10
    const cx = L.x + (rnd() - 0.5) * (4 + u * 14)
    g.fillStyle = `rgba(255,214,150,${(0.55 * (1 - u) ** 1.4 + 0.05).toFixed(3)})`
    g.beginPath()
    g.ellipse(cx, y, w / 2, 1.1 + u * 1.3, 0, 0, Math.PI * 2)
    g.fill()
  }
  const lr = g.createRadialGradient(L.x, wy0 + 40, 2, L.x, wy0 + 40, 120)
  lr.addColorStop(0, 'rgba(255,208,146,0.20)')
  lr.addColorStop(1, 'rgba(255,208,146,0)')
  g.fillStyle = lr
  g.fillRect(L.x - 120, wy0, 240, 170)
  // the capybara's shadow on the water, in front of it
  const cs = g.createRadialGradient(270, WATER_Y + 6, 10, 270, WATER_Y + 8, 120)
  cs.addColorStop(0, 'rgba(50,70,66,0.26)')
  cs.addColorStop(1, 'rgba(50,70,66,0)')
  g.fillStyle = cs
  g.save()
  g.translate(270, WATER_Y + 8)
  g.scale(1, 0.22)
  g.translate(-270, -(WATER_Y + 8))
  g.fillRect(140, WATER_Y - 120, 280, 260)
  g.restore()
  g.restore()

  // ---------- front ----------
  const [front, h] = begin(v, true)
  // the near rim
  for (let x = x0 - 20; x < x1 + 40; ) {
    const w = 70 + rnd() * 60
    stone(h, x + w / 2, 812 + rnd() * 8, w, 46 + rnd() * 16, rnd, 1, 0.8)
    x += w * (0.7 + rnd() * 0.12)
  }
  // fill to the bottom of the screen
  h.fillStyle = '#202427'
  h.fillRect(x0, 830, x1 - x0, Math.max(20, bottom - 830))
  for (let x = x0 - 20; x < x1 + 40; ) {
    const w = 80 + rnd() * 60
    stone(h, x + w / 2, Math.max(860, DESIGN_H + 22) + rnd() * 6, w, 40 + rnd() * 10, rnd, 1, 0)
    x += w * 0.75
  }
  bucket(h, paintFruit, rnd)
  const px = back.getContext('2d')!.getImageData(0, 0, 1, 1).data
  return { back, front, top: `rgb(${px[0]},${px[1]},${px[2]})`, head }
}

/** a wooden bucket on the near rim, full of mandarins */
function bucket(g: CanvasRenderingContext2D, paintFruit: FruitPainter, rnd: () => number) {
  const { x, y } = BUCKET
  const wt = 88
  const wb = 76
  const yt = y - 24
  const yb = y + 40
  // shadow on the snow
  g.fillStyle = 'rgba(40,50,64,0.35)'
  g.beginPath()
  g.ellipse(x + 6, yb + 2, wb / 2 + 10, 7, 0, 0, Math.PI * 2)
  g.fill()
  // staves
  const body = new Path2D()
  body.moveTo(x - wt / 2, yt)
  body.lineTo(x - wb / 2, yb)
  body.quadraticCurveTo(x, yb + 9, x + wb / 2, yb)
  body.lineTo(x + wt / 2, yt)
  body.closePath()
  const grd = g.createLinearGradient(x - wt / 2, 0, x + wt / 2, 0)
  grd.addColorStop(0, '#8A6A48')
  grd.addColorStop(0.3, '#7A5C3E')
  grd.addColorStop(1, '#3E2E20')
  g.fillStyle = grd
  g.fill(body)
  g.save()
  g.clip(body)
  for (let i = 0; i < 9; i++) {
    const u = (i + 0.5) / 9
    const sx = x - wt / 2 + u * wt
    g.strokeStyle = 'rgba(30,20,12,0.45)'
    g.lineWidth = 0.9
    g.beginPath()
    g.moveTo(sx, yt)
    g.lineTo(x - wb / 2 + u * wb, yb + 6)
    g.stroke()
    g.strokeStyle = 'rgba(220,190,150,0.10)'
    g.beginPath()
    g.moveTo(sx + 1.4, yt)
    g.lineTo(x - wb / 2 + u * wb + 1.4, yb + 6)
    g.stroke()
  }
  // two dark bands
  for (const by of [yt + 12, yb - 12]) {
    g.fillStyle = '#2A2420'
    g.beginPath()
    g.ellipse(x, by + 2, wt / 2, 5, 0, 0, Math.PI)
    g.lineTo(x - wt / 2, by - 2)
    g.ellipse(x, by - 2, wt / 2, 5, 0, Math.PI, 0, true)
    g.fill()
    g.fillStyle = 'rgba(160,170,180,0.25)'
    g.fillRect(x - wt / 2, by - 3, wt * 0.4, 1)
  }
  g.restore()
  // the rim and the dark inside
  g.fillStyle = '#2C2118'
  g.beginPath()
  g.ellipse(x, yt, wt / 2, 9, 0, 0, Math.PI * 2)
  g.fill()
  // the fruit, heaped above the rim
  const heap: [number, number, number][] = [
    [-26, yt - 2, 0.82],
    [22, yt - 1, 0.8],
    [-2, yt - 4, 0.84],
    [-14, yt - 20, 0.8],
    [13, yt - 19, 0.82],
    [0, yt - 33, 0.78],
  ]
  heap.forEach(([dx, fy, sc], i) => paintFruit(g, x + dx, fy, sc, 20 + i, (rnd() - 0.5) * 0.4))
  // the rim in front of the fruit
  g.strokeStyle = '#8F7050'
  g.lineWidth = 3
  g.beginPath()
  g.ellipse(x, yt, wt / 2 - 1, 8.5, 0, 0.05, Math.PI - 0.05)
  g.stroke()
  g.strokeStyle = 'rgba(240,245,250,0.85)'
  g.lineWidth = 2
  g.beginPath()
  g.ellipse(x - 6, yt - 1, wt / 2 - 6, 8.5, 0, Math.PI * 1.08, Math.PI * 1.45)
  g.stroke()
}

// ---------- live: steam, snow, ripples ----------

export interface Puff {
  x: number
  y: number
  r: number
  a: number
  t: number
  life: number
}

export function bakePuff(): HTMLCanvasElement {
  const c = makeCanvas(128, 128)
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.45, 'rgba(255,255,255,0.55)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  return c
}

/** eight large soft puffs rising off the water and drifting right at 8 px/s */
export function makeSteam(rnd: () => number): Puff[] {
  return Array.from({ length: 8 }, (_, i) => ({
    x: -10 + (i / 8) * 400 + rnd() * 30,
    y: 0,
    r: 70 + rnd() * 50,
    a: 0,
    t: (i / 8) * 9 + rnd() * 1.5,
    life: 9 + rnd() * 3,
  }))
}

export function stepSteam(p: Puff[], dt: number, x0: number, x1: number, rnd: () => number) {
  for (const q of p) {
    q.t += dt
    if (q.t > q.life) {
      q.t = 0
      q.x = x0 + rnd() * (x1 - x0)
      q.r = 70 + rnd() * 50
      q.life = 9 + rnd() * 3
    }
  }
}

export function drawSteam(g: CanvasRenderingContext2D, img: HTMLCanvasElement, p: Puff[], x0: number, x1: number) {
  // flat mist lying on the surface, drifting right, before it lifts
  p.forEach((q, i) => {
    const span = x1 - x0 + 240
    const x = x0 - 120 + ((((q.x - x0) * 1.7 + q.t * 6 + i * 97) % span) + span) % span
    const y = WATER_Y + 4 + (i % 4) * 16
    const r = q.r * 1.3
    g.globalAlpha = 0.11 + (i % 3) * 0.03
    g.drawImage(img, x - r, y - r * 0.16, r * 2, r * 0.32)
  })
  for (const q of p) {
    const u = q.t / q.life
    const x = q.x + q.t * 8
    if (x - q.r > x1 || x + q.r < x0) continue
    const y = WATER_Y - 4 - u * 220
    // fades in as it leaves the water, so no puff sits on the surface as a bright blob
    const a = 0.1 * 1.8 * Math.sin(Math.PI * u) * Math.min(1, u * 3)
    const r = q.r * (0.6 + u * 0.6)
    // tall soft wisps, leaning with the drift
    g.globalAlpha = a
    g.drawImage(img, x - r * 0.55, y - r * 0.9, r * 1.1, r * 1.8)
  }
  g.globalAlpha = 1
}

export interface Flake {
  x: number
  y: number
  r: number
  v: number
  ph: number
}

export function makeSnow(rnd: () => number, n = 40): Flake[] {
  return Array.from({ length: n }, () => ({ x: rnd() * 1, y: rnd() * DESIGN_H, r: 0.8 + rnd() * 1.6, v: 14 + rnd() * 18, ph: rnd() * 6.28 }))
}

export function stepSnow(f: Flake[], dt: number) {
  for (const k of f) {
    k.y += k.v * dt
    k.ph += dt * 0.8
    if (k.y > 820) k.y -= 900
  }
}

export function drawSnow(g: CanvasRenderingContext2D, f: Flake[], x0: number, x1: number) {
  g.fillStyle = 'rgba(240,245,250,0.85)'
  for (const k of f) {
    const x = x0 + k.x * (x1 - x0) + Math.sin(k.ph) * 6
    g.globalAlpha = 0.5 + k.r * 0.25
    g.beginPath()
    g.arc(x, k.y, k.r, 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1
}

export interface Ring {
  x: number
  y: number
  t: number
  /** how big it gets */
  big: number
}

export function drawRings(g: CanvasRenderingContext2D, rings: Ring[]) {
  for (const r of rings) {
    const u = r.t / 1.6
    if (u < 0 || u > 1) continue
    // each ring is a pair: a light crest and, just inside it, its dark trough; fast out, slow to spread
    const rx = 8 + 54 * r.big * (1 - (1 - u) * (1 - u))
    g.lineWidth = 1.25
    g.strokeStyle = `rgba(255,255,255,${0.5 * (1 - u)})`
    g.beginPath()
    g.ellipse(r.x, r.y, rx, rx * 0.26, 0, 0, Math.PI * 2)
    g.stroke()
    g.lineWidth = 1
    g.strokeStyle = `rgba(52,80,76,${0.18 * (1 - u)})`
    g.beginPath()
    g.ellipse(r.x, r.y, rx - 1, (rx - 1) * 0.26, 0, 0, Math.PI * 2)
    g.stroke()
  }
}
