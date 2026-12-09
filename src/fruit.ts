// The mandarin (spec section 4, hero 2): oblate, 52 x 38, peel not plastic. About 60 pores spread evenly and
// compressed toward the rim, a soft highlight patch (never a hard white dot), a five-point calyx with a stem stub,
// a leaf on one in four, and a label in dark marker that follows the curve. One sprite per label at first use;
// eight radii and pore layouts by index.
import { FRUIT_H, FRUIT_W, makeCanvas, rng } from './geom'

export const PAD = 14

export interface FruitSprite {
  c: HTMLCanvasElement
  R: number
  /** the body's half width and half height (design px) */
  a: number
  b: number
  leaf: boolean
  idx: number
  label: string | null
}

const VAR = [
  [1, 1],
  [0.97, 1.02],
  [1.04, 0.98],
  [0.95, 0.97],
  [1.02, 1.04],
  [0.99, 0.95],
  [1.05, 1.02],
  [0.96, 1.0],
]

export const hasLeaf = (idx: number) => idx % 4 === 1

/** the body outline: an oblate fruit, a little flatter on top and bottom, a dimple at the calyx */
function bodyPath(g: CanvasRenderingContext2D | Path2D, a: number, b: number) {
  const n = 48
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    const x = a * Math.sign(c) * Math.pow(Math.abs(c), 0.9)
    let y = b * Math.sign(s) * Math.pow(Math.abs(s), 0.82)
    // the shallow dimple round the calyx on top
    if (s < 0) y += 1.6 * Math.exp(-((c / 0.22) ** 2))
    if (i === 0) g.moveTo(x, y)
    else g.lineTo(x, y)
  }
  g.closePath()
}

/** label size and the cut (spec: 13 px for up to 2 CJK or 4 Latin, 11 px for 3–4 CJK or 5–7 Latin; longer is cut) */
export function fitLabel(s: string): { text: string; px: number } {
  const chars = [...s.trim()]
  const cjk = chars.some((ch) => /[　-鿿＀-￯]/.test(ch))
  // the spec's sizes; a label one size too long (收到请回复, "You there?") is shrunk to fit the face in
  // paintMandarin rather than cut into nonsense; anything longer than these is cut
  if (cjk) {
    const t = chars.slice(0, 5)
    return { text: t.join(''), px: t.length <= 2 ? 13 : 11 }
  }
  const t = chars.slice(0, 10)
  return { text: t.join(''), px: t.length <= 4 ? 13 : 11 }
}

/** the widest a label may be on the fruit's face (design px) */
const LABEL_W = 44
const MIN_PX = 8.5

const FONT = '"PingFang SC","Hiragino Sans","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",ui-rounded,system-ui,sans-serif'

/** paint one mandarin centred at (0,0) in design px into g (already scaled) */
export function paintMandarin(g: CanvasRenderingContext2D, idx: number, label: string | null, leaf = hasLeaf(idx), ly = 3) {
  const [ka, kb] = VAR[((idx % 8) + 8) % 8]
  const a = (FRUIT_W / 2) * ka
  const b = (FRUIT_H / 2) * kb
  const rnd = rng(1000 + (((idx % 8) + 8) % 8) * 37)
  const body = new Path2D()
  bodyPath(body, a, b)
  // base, lit upper left, shaded underside
  g.fillStyle = '#F28C1B'
  g.fill(body)
  g.save()
  g.clip(body)
  let grd = g.createRadialGradient(-a * 0.38, -b * 0.42, 2, -a * 0.1, -b * 0.05, a * 1.25)
  grd.addColorStop(0, '#FFB03A')
  grd.addColorStop(0.45, '#F59A24')
  grd.addColorStop(0.75, '#EC8417')
  grd.addColorStop(1, '#C96A0E')
  g.fillStyle = grd
  g.fillRect(-a - 2, -b - 2, a * 2 + 4, b * 2 + 4)
  // the underside in shade, a reflected glow at the very bottom
  grd = g.createLinearGradient(0, -b, 0, b)
  grd.addColorStop(0.5, 'rgba(160,70,8,0)')
  grd.addColorStop(0.86, 'rgba(150,64,6,0.42)')
  grd.addColorStop(1, 'rgba(190,96,30,0.35)')
  g.fillStyle = grd
  g.fillRect(-a - 2, -b - 2, a * 2 + 4, b * 2 + 4)
  // the right side turns away from the light
  grd = g.createLinearGradient(-a, 0, a, 0)
  grd.addColorStop(0.55, 'rgba(150,60,0,0)')
  grd.addColorStop(1, 'rgba(150,60,0,0.3)')
  g.fillStyle = grd
  g.fillRect(-a - 2, -b - 2, a * 2 + 4, b * 2 + 4)
  // faint mottling of the oil glands under the surface
  for (let i = 0; i < 26; i++) {
    const x = (rnd() * 2 - 1) * a * 0.9
    const y = (rnd() * 2 - 1) * b * 0.9
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,190,90,0.10)' : 'rgba(190,90,10,0.10)'
    g.beginPath()
    g.arc(x, y, 2 + rnd() * 3, 0, Math.PI * 2)
    g.fill()
  }
  // pores: points on the visible half of an oblate spheroid, projected, so they crowd toward the rim
  let placed = 0
  let tries = 0
  const pts: [number, number][] = []
  while (placed < 62 && tries < 900) {
    tries++
    // uniform on the front hemisphere
    const u = rnd() * 2 - 1
    const ph = rnd() * Math.PI - Math.PI / 2
    const r = Math.sqrt(1 - u * u)
    const px = r * Math.sin(ph) * a * 0.97
    const py = u * b * 0.95
    if (pts.some(([qx, qy]) => (qx - px) ** 2 + (qy - py) ** 2 < 14)) continue
    pts.push([px, py])
    placed++
    // the pore and the lit lip beside it (upper left, toward the light)
    g.fillStyle = 'rgba(160,70,0,0.25)'
    g.fillRect(px - 0.5, py - 0.5, 1, 1)
    g.fillStyle = 'rgba(255,214,150,0.28)'
    g.fillRect(px - 1.4, py - 1.3, 1, 1)
  }
  // the soft highlight: a patch about 14 px across at 35% white, upper left
  grd = g.createRadialGradient(-a * 0.42, -b * 0.42, 0, -a * 0.42, -b * 0.42, 8)
  grd.addColorStop(0, 'rgba(255,255,255,0.35)')
  grd.addColorStop(0.55, 'rgba(255,255,255,0.18)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.save()
  g.translate(-a * 0.42, -b * 0.42)
  g.scale(1.15, 0.85)
  g.translate(a * 0.42, b * 0.42)
  g.fillRect(-a, -b, a, b)
  g.restore()
  g.restore()
  // the rim: a darker edge so it sits in the picture, not cut out
  g.strokeStyle = 'rgba(140,58,4,0.45)'
  g.lineWidth = 0.8
  g.stroke(body)

  // the marker label
  if (label) {
    const fit = fitLabel(label)
    let chars = [...fit.text]
    let px = fit.px
    g.save()
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    const width = () => {
      g.font = `600 ${px}px ${FONT}`
      return g.measureText(chars.join('')).width * 0.96
    }
    while (width() > LABEL_W && px > MIN_PX) px = Math.max(MIN_PX, px - 0.5)
    while (width() > LABEL_W + 2 && chars.length > 2) chars = chars.slice(0, -1)
    const widths = chars.map((ch) => g.measureText(ch).width)
    const total = widths.reduce((s, w) => s + w, 0) * 0.96
    let x = -total / 2
    const lr = rng(label.length * 131 + label.charCodeAt(0))
    chars.forEach((ch, i) => {
      const w = widths[i] * 0.96
      const cx = x + w / 2
      // squeezed toward the ends so it follows the curve; a marker's wobble
      const edge = Math.abs(cx) / a
      const sq = 1 - 0.05 * Math.min(1, edge * 1.6)
      const y = ly + Math.pow(edge, 2) * 1.6 +(lr() - 0.5) * 0.9
      g.save()
      g.translate(cx, y)
      g.rotate((lr() - 0.5) * 0.09 + cx * 0.004)
      g.scale(sq, 1)
      // a little bleed into the peel, then the stroke
      g.fillStyle = 'rgba(43,28,16,0.25)'
      g.fillText(ch, 0.35, 0.3)
      g.fillStyle = 'rgba(43,28,16,0.94)'
      g.fillText(ch, 0, 0)
      g.restore()
      x += w
    })
    g.restore()
  }

  // calyx: a green five-point star, 8 px, on the top, and a 2 px stem stub
  const cy = -b + 3
  g.save()
  g.translate(0.5, cy)
  g.scale(1, 0.55)
  g.fillStyle = '#4E7A2E'
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 1.6 : 4.2
    const t = (i / 10) * Math.PI * 2 - Math.PI / 2 + 0.2
    g.lineTo(Math.cos(t) * r, Math.sin(t) * r)
  }
  g.closePath()
  g.fill()
  g.fillStyle = 'rgba(30,50,16,0.5)'
  g.beginPath()
  g.arc(0, 0.5, 1.6, 0, Math.PI * 2)
  g.fill()
  g.restore()
  g.strokeStyle = '#5C6A2E'
  g.lineWidth = 2
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(0.5, cy)
  g.lineTo(1.2, cy - 2.4)
  g.stroke()
  g.strokeStyle = 'rgba(190,200,120,0.6)'
  g.lineWidth = 0.6
  g.beginPath()
  g.moveTo(0.1, cy - 0.3)
  g.lineTo(0.7, cy - 2.2)
  g.stroke()

  if (leaf) {
    // a single leaf, 16 px, from the stem, lying back over the shoulder
    g.save()
    g.translate(1.6, cy - 1.8)
    g.rotate(-0.38)
    const lf = new Path2D()
    lf.moveTo(0, 0)
    lf.bezierCurveTo(4, -5.5, 11, -5.5, 16, -0.5)
    lf.bezierCurveTo(11, 3.6, 4, 3.4, 0, 0)
    g.fillStyle = '#3E6B2A'
    g.fill(lf)
    g.fillStyle = 'rgba(150,190,110,0.25)'
    g.save()
    g.clip(lf)
    g.fillRect(0, -6, 16, 5)
    g.restore()
    g.strokeStyle = 'rgba(170,200,130,0.55)'
    g.lineWidth = 0.6
    g.beginPath()
    g.moveTo(0.5, 0)
    g.quadraticCurveTo(8, -1.4, 15, -0.5)
    g.stroke()
    g.restore()
  }
}

const cache = new Map<string, FruitSprite>()

/** one sprite per (label, index layout, scale), baked at first use */
export function fruitSprite(idx: number, label: string | null, R: number, float = false): FruitSprite {
  const k = `${label ?? ''}|${((idx % 8) + 8) % 8}|${hasLeaf(idx) ? 1 : 0}|${R}|${float ? 1 : 0}`
  let s = cache.get(k)
  if (s) return s
  const W = FRUIT_W + PAD * 2
  const H = FRUIT_H + PAD * 2
  const c = makeCanvas(W * R, H * R)
  const g = c.getContext('2d')!
  g.scale(R, R)
  g.translate(W / 2, H / 2)
  // a floating one shows only its top two thirds: the label sits higher so it stays above the water
  paintMandarin(g, idx, label, hasLeaf(idx), float ? -6 : 3)
  const [ka, kb] = VAR[((idx % 8) + 8) % 8]
  s = { c, R, a: (FRUIT_W / 2) * ka, b: (FRUIT_H / 2) * kb, leaf: hasLeaf(idx), idx, label }
  cache.set(k, s)
  if (cache.size > 80) cache.delete(cache.keys().next().value!)
  return s
}

export function clearFruitCache() {
  cache.clear()
}

/** draw a sprite centred at (x, y) in design px, rotated, squashed (sy < 1 squashes) */
export function drawFruit(g: CanvasRenderingContext2D, s: FruitSprite, x: number, y: number, rot = 0, sq = 0) {
  const W = FRUIT_W + PAD * 2
  const H = FRUIT_H + PAD * 2
  g.save()
  g.translate(x, y + (sq * s.b))
  if (rot) g.rotate(rot)
  if (sq) g.scale(1 + sq * 0.6, 1 - sq)
  g.drawImage(s.c, -W / 2, -H / 2 - sq * s.b, W, H)
  g.restore()
}

/** a floating mandarin: the top two thirds above the water, a 1 px light line where it meets it */
/** a floating mandarin: its short reflection and a contact shade on the water, the fruit above a waterline that is the
 *  front half of an ellipse (it wraps the fruit, it is not a ruler cut), the part just under it seen through the milky
 *  water, and the meniscus on the same arc. `y0` is where it rests. */
export function drawFloating(g: CanvasRenderingContext2D, s: FruitSprite, x: number, y0: number, rot: number, sink = 0) {
  const W = FRUIT_W + PAD * 2
  const H = FRUIT_H + PAD * 2
  // the water line stays where the surface is; the fruit is `sink` px lower in it (just after it has gone in)
  const wl = y0 + s.b * 0.3
  const y = y0 + sink
  const hw = s.a * Math.sqrt(1 - 0.3 * 0.3) + 0.5
  const sag = 4.2
  // 1. its short reflection: the lit top, mirrored under the line, squashed, 26%
  g.save()
  g.beginPath()
  g.rect(x - W, wl, W * 2, 26)
  g.clip()
  g.globalAlpha = 0.26
  g.translate(x, wl + (wl - y) * 0.6)
  g.scale(1, -0.6)
  g.rotate(rot)
  g.drawImage(s.c, -W / 2, -H / 2, W, H)
  g.restore()
  // 2. a contact shade on the water, wider than the fruit
  const cs = g.createRadialGradient(x, wl + 3, 2, x, wl + 3, hw + 12)
  cs.addColorStop(0, 'rgba(46,70,66,0.30)')
  cs.addColorStop(1, 'rgba(46,70,66,0)')
  g.save()
  g.translate(x, wl + 3)
  g.scale(1, 0.24)
  g.translate(-x, -(wl + 3))
  g.fillStyle = cs
  g.fillRect(x - hw - 14, wl - hw - 12, hw * 2 + 28, hw * 2 + 30)
  g.restore()
  // 3. the fruit above the line: everything above the front arc of the waterline ellipse
  g.save()
  g.beginPath()
  g.moveTo(x - W, y - H)
  g.lineTo(x + W, y - H)
  g.lineTo(x + W, wl)
  g.lineTo(x + hw, wl)
  g.ellipse(x, wl, hw, sag, 0, 0, Math.PI)
  g.lineTo(x - W, wl)
  g.closePath()
  g.clip()
  g.translate(x, y)
  g.rotate(rot)
  g.drawImage(s.c, -W / 2, -H / 2, W, H)
  g.restore()
  // 4. the part under the line, through the milky water: a fifth of it, for 10 px
  g.save()
  g.beginPath()
  g.rect(x - W, wl, W * 2, 10)
  g.clip()
  g.globalAlpha = 0.2
  g.translate(x, y)
  g.rotate(rot)
  g.drawImage(s.c, -W / 2, -H / 2, W, H)
  g.restore()
  // 5. the meniscus: a bright line that climbs the peel on the front arc, a dark one and a faint one outside it
  g.lineCap = 'round'
  g.strokeStyle = 'rgba(244,252,248,0.85)'
  g.lineWidth = 1.2
  g.beginPath()
  g.ellipse(x, wl, hw, sag, 0, 0.12, Math.PI - 0.12)
  g.stroke()
  g.strokeStyle = 'rgba(60,88,84,0.22)'
  g.lineWidth = 1
  g.beginPath()
  g.ellipse(x, wl + 2.2, hw + 5, sag + 2, 0, 0.05, Math.PI - 0.05)
  g.stroke()
  g.strokeStyle = 'rgba(244,252,248,0.30)'
  g.beginPath()
  g.ellipse(x, wl + 3.5, hw + 12, sag + 4.5, 0, 0.3, Math.PI - 0.3)
  g.stroke()
}

/** the contact shadow on the one below (or on the fur): rgba(90,40,0,0.35), 6 px */
export function drawContact(g: CanvasRenderingContext2D, x: number, y: number, a: number) {
  const grd = g.createRadialGradient(x, y, 0, x, y, a * 0.85)
  grd.addColorStop(0, 'rgba(90,40,0,0.35)')
  grd.addColorStop(0.7, 'rgba(90,40,0,0.22)')
  grd.addColorStop(1, 'rgba(90,40,0,0)')
  g.save()
  g.translate(x, y)
  g.scale(1, 6 / (a * 0.85))
  g.translate(-x, -y)
  g.fillStyle = grd
  g.fillRect(x - a, y - a, a * 2, a * 2)
  g.restore()
}
