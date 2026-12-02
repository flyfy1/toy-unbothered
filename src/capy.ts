// The capybara (spec section 4, hero 1). Three-quarter view cheated toward profile, facing left, in water up to
// its shoulders. A long box of a head: a blunt muzzle as deep at the nose as at the eye, a flat top (the shelf),
// a small half-closed eye set high and far back, a small round ear behind it. Coarse, straight, matt fur as 1.5 px
// strokes pointing back over a flat base; a darker wet band with pointed locks at the water.
// Baked once per scale into three sprites (body, head, lower jaw); the eye and the near ear are drawn live.
import { WATER_Y, clamp, hsl, hslStr, makeCanvas, rng, smooth } from './geom'

/** the sprites' box in design px */
const BX = 96
const BY = 470
const BW = 336
/** the sprites go this far under the water (seen faintly through it) */
const DEEP = WATER_Y + 40
const BH = DEEP + 2 - BY

const TOP = '#A47A52'
const CHEEK = '#C9A87C'
const MUZZLE = '#5B4334'
const EYE_RING = '#8A6544'
const WET = '#6E4F36'

/** the eye, the ear and the yawn's pivots (design px) */
export const EYE = { x: 236, y: 518 }
export const EAR = { x: 272, y: 500 }
export const HEAD_PIVOT = { x: 292, y: 610 }
const JAW_HINGE = { x: 234, y: 606 }

function headPath(p: Path2D | CanvasRenderingContext2D) {
  p.moveTo(124, 499)
  // the flat top, from above the nose to behind the eye
  p.lineTo(200, 496.5)
  p.lineTo(262, 495)
  // the back of the skull, into the nape
  p.bezierCurveTo(281, 494.5, 294, 502, 300, 516)
  p.bezierCurveTo(305, 532, 306, 560, 304, 590)
  p.lineTo(302, DEEP)
  p.lineTo(238, DEEP)
  // throat and the underside of the jaw, up to the chin
  p.bezierCurveTo(214, 641, 172, 628, 142, 620)
  p.bezierCurveTo(128, 616, 119, 610, 117, 602)
  // the front of the muzzle: blunt, near vertical
  p.bezierCurveTo(113, 598, 111, 592, 111, 584)
  // the nose pad bulges a little at the top front
  p.bezierCurveTo(110, 560, 107, 534, 108, 520)
  p.bezierCurveTo(109, 504, 116, 499, 124, 499)
  p.closePath()
}

function jawPath(p: Path2D | CanvasRenderingContext2D) {
  p.moveTo(113, 597)
  p.bezierCurveTo(128, 599, 146, 600, 156, 602)
  p.quadraticCurveTo(200, 606, JAW_HINGE.x, JAW_HINGE.y + 8)
  p.lineTo(244, DEEP)
  p.lineTo(238, DEEP)
  p.bezierCurveTo(214, 641, 172, 628, 142, 620)
  p.bezierCurveTo(128, 616, 119, 610, 117, 602)
  p.closePath()
}

function bodyPath(p: Path2D | CanvasRenderingContext2D) {
  // the nape, a low sliver of shoulders, then the back goes under: the rest of the animal is in the water
  p.moveTo(258, 528)
  p.bezierCurveTo(284, 520, 318, 524, 340, 546)
  p.bezierCurveTo(358, 566, 380, 598, 404, 632)
  p.lineTo(424, DEEP)
  // under the head, the chest (only ever seen faintly through the water)
  p.lineTo(160, DEEP)
  p.quadraticCurveTo(170, 612, 230, 600)
  p.lineTo(258, 560)
  p.closePath()
}

/** the fur's base colour at a point: top of head, cheek and under the jaw, front of the muzzle, around the eye, wet band */
function furAt(x: number, y: number, body: boolean): [number, number, number] {
  const top = hsl(TOP)
  const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]
  let c = top
  if (body) {
    // the back: a little darker going back and down
    c = mix(c, hsl('#8C6646'), smooth(300, 380, x) * 0.7)
  } else {
    // cheek and under the jaw: the lower half of the head behind the muzzle
    const ck = smooth(530, 615, y) * smooth(120, 200, x) * (1 - smooth(270, 304, x) * 0.6)
    c = mix(c, hsl(CHEEK), ck * 0.7)
    // front of the muzzle
    c = mix(c, hsl(MUZZLE), 1 - smooth(116, 146, x + (y - 540) * 0.08))
    // around the eye
    const de = Math.hypot((x - EYE.x) / 17, (y - EYE.y) / 11)
    c = mix(c, hsl(EYE_RING), (1 - smooth(0.6, 1.15, de)) * 0.9)
    // the flat top catches the dusk light
    c = mix(c, hsl('#B88E63'), (1 - smooth(497, 506, y)) * smooth(130, 150, x) * 0.6)
  }
  // the wet band: 26 px above the water
  c = mix(c, hsl(WET), smooth(WATER_Y - 24, WATER_Y - 14, y))
  return c
}

/** the slant of the fur (radians; 0 points straight back, to the right) */
function slantAt(x: number, y: number, body: boolean) {
  if (body) return 0.35 + smooth(280, 380, x) * 0.5
  if (y < 508) return -0.03
  const cheek = smooth(540, 600, y) * smooth(140, 200, x)
  return 0.06 + cheek * 0.38 - (1 - smooth(112, 140, x)) * 0.1 + smooth(600, 640, y) * 0.12
}

type Spr = { c: HTMLCanvasElement; R: number }

function sprite(R: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = makeCanvas(BW * R, BH * R)
  const g = c.getContext('2d')!
  g.setTransform(R, 0, 0, R, -BX * R, -BY * R)
  return [c, g]
}

/** the flat base: per pixel from furAt, masked by the shape */
function paintBase(g: CanvasRenderingContext2D, R: number, shape: (p: CanvasRenderingContext2D) => void, body: boolean, rnd: () => number) {
  const W = Math.round(BW * R)
  const H = Math.round(BH * R)
  const img = g.createImageData(W, H)
  const d = img.data
  for (let j = 0; j < H; j++) {
    const y = BY + (j + 0.5) / R
    for (let i = 0; i < W; i++) {
      const x = BX + (i + 0.5) / R
      const [h, s, l] = furAt(x, y, body)
      // fine grain in the base, so it is never a flat plastic fill
      const L = l + (rnd() - 0.5) * 0.035
      const [r, gg, b] = hslToRgb(h, s, L)
      const k = (j * W + i) * 4
      d[k] = r
      d[k + 1] = gg
      d[k + 2] = b
      d[k + 3] = 255
    }
  }
  const tmp = makeCanvas(W, H)
  tmp.getContext('2d')!.putImageData(img, 0, 0)
  g.save()
  g.beginPath()
  shape(g)
  g.clip()
  g.drawImage(tmp, BX, BY, BW, BH)
  g.restore()
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  l = clamp(l, 0, 1)
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}

/** coarse straight strokes over the base: 1.5 px, 10 to 14 px, all pointing back; colours vary by ±8% lightness */
function paintFur(g: CanvasRenderingContext2D, shape: (p: CanvasRenderingContext2D) => void, body: boolean, x0: number, x1: number, y0: number, rnd: () => number) {
  g.save()
  g.beginPath()
  shape(g)
  g.clip()
  g.lineCap = 'round'
  const step = 2.3
  for (let y = y0; y < DEEP; y += step) {
    for (let x = x0; x < x1; x += step) {
      const px = x + (rnd() - 0.5) * step * 1.6
      const py = y + (rnd() - 0.5) * step * 1.6
      const [h, s, l] = furAt(px, py, body)
      const a = slantAt(px, py, body) + (rnd() - 0.5) * 0.16
      const len = 10 + rnd() * 4
      const dark = rnd() < 0.34
      const L = l + (rnd() - 0.5) * 0.16 - (dark ? 0.1 : 0)
      g.strokeStyle = hslStr(h, s * 0.95, L, dark ? 0.55 : 0.8)
      g.lineWidth = dark ? 1 : 1.5
      // a hair: starts at its root and runs back, a slight sag
      const ex = px + Math.cos(a) * len
      const ey = py + Math.sin(a) * len
      g.beginPath()
      g.moveTo(px, py)
      g.quadraticCurveTo((px + ex) / 2, (py + ey) / 2 + 0.6, ex, ey)
      g.stroke()
    }
  }
  g.restore()
}

/** the wet band: darker, clumped into pointed locks 6 to 10 px wide that hang to the water */
function paintWet(g: CanvasRenderingContext2D, shape: (p: CanvasRenderingContext2D) => void, x0: number, x1: number, rnd: () => number) {
  g.save()
  g.beginPath()
  shape(g)
  g.clip()
  const [h, s, l] = hsl(WET)
  // the band darkens toward the water
  const grd = g.createLinearGradient(0, WATER_Y - 20, 0, WATER_Y)
  grd.addColorStop(0, hslStr(h, s, l, 0))
  grd.addColorStop(0.4, hslStr(h, s, l - 0.03, 0.7))
  grd.addColorStop(1, hslStr(h, s, l - 0.1, 0.95))
  g.fillStyle = grd
  g.fillRect(x0, WATER_Y - 22, x1 - x0, 24)
  // locks, two rows so they overlap
  for (let row = 0; row < 2; row++) {
    let x = x0 + rnd() * 6
    while (x < x1) {
      const w = 6 + rnd() * 4
      const top = WATER_Y - 15 + row * 5 + rnd() * 8
      const tip = WATER_Y + 1 + rnd() * 4
      const lean = 3 + rnd() * 3
      const L = l + (rnd() - 0.5) * 0.07 + (row ? -0.02 : 0.01)
      g.fillStyle = hslStr(h, s * 1.05, L, 0.6)
      g.beginPath()
      g.moveTo(x, top)
      g.quadraticCurveTo(x + w * 0.1, top + (tip - top) * 0.6, x + lean, tip)
      g.quadraticCurveTo(x + w * 0.8, top + (tip - top) * 0.5, x + w, top + 1)
      g.closePath()
      g.fill()
      // the lit, wet edge of the lock and the dark groove beside it
      g.lineWidth = 0.9
      g.strokeStyle = hslStr(h, s * 0.8, L + 0.12, 0.32)
      g.beginPath()
      g.moveTo(x + 1.2, top + 2)
      g.quadraticCurveTo(x + w * 0.2, top + (tip - top) * 0.6, x + lean, tip - 1)
      g.stroke()
      g.strokeStyle = hslStr(h, s, L - 0.12, 0.45)
      g.beginPath()
      g.moveTo(x + w - 0.5, top + 2)
      g.quadraticCurveTo(x + w * 0.75, top + (tip - top) * 0.5, x + lean + 0.6, tip - 1)
      g.stroke()
      // a few straight hairs inside it
      g.lineWidth = 0.8
      for (let k = 0; k < 3; k++) {
        const u = 0.25 + k * 0.25
        g.strokeStyle = hslStr(h, s, L + (rnd() - 0.5) * 0.12, 0.6)
        g.beginPath()
        g.moveTo(x + w * u, top + 2)
        g.lineTo(x + lean + (w * u - lean) * 0.3, tip - 3)
        g.stroke()
      }
      x += w * (0.55 + rnd() * 0.3)
    }
  }
  g.restore()
}

/** a soft shading pass in the shape: form shadows, the cheek's bulge, the lit top plane */
function shadeHead(g: CanvasRenderingContext2D) {
  g.save()
  g.beginPath()
  headPath(g)
  g.clip()
  // the front plane of the muzzle turns away from the light a little
  let grd = g.createLinearGradient(108, 0, 134, 0)
  grd.addColorStop(0, 'rgba(30,18,10,0.28)')
  grd.addColorStop(1, 'rgba(30,18,10,0)')
  g.fillStyle = grd
  g.fillRect(100, 490, 40, 170)
  // the side of the head under the top edge: a crisp change of plane, which is what makes the top flat
  grd = g.createLinearGradient(0, 497, 0, 512)
  grd.addColorStop(0, 'rgba(255,235,200,0.0)')
  grd.addColorStop(0.35, 'rgba(255,235,200,0.10)')
  grd.addColorStop(0.5, 'rgba(40,24,12,0.10)')
  grd.addColorStop(1, 'rgba(40,24,12,0)')
  g.fillStyle = grd
  g.fillRect(118, 494, 170, 20)
  // the cheek's bulge: lit above, shadow along the jaw line under it
  const ck = g.createRadialGradient(214, 574, 4, 214, 582, 54)
  ck.addColorStop(0, 'rgba(255,240,215,0.16)')
  ck.addColorStop(0.7, 'rgba(255,240,215,0.04)')
  ck.addColorStop(1, 'rgba(255,240,215,0)')
  g.fillStyle = ck
  g.fillRect(150, 520, 140, 120)
  // the form: the head is a box lit from the upper left; the side darkens going down and back
  grd = g.createLinearGradient(0, 500, 0, 650)
  grd.addColorStop(0, 'rgba(255,236,205,0.10)')
  grd.addColorStop(0.35, 'rgba(255,236,205,0)')
  grd.addColorStop(0.7, 'rgba(36,22,12,0.10)')
  grd.addColorStop(1, 'rgba(36,22,12,0.34)')
  g.fillStyle = grd
  g.fillRect(100, 490, 210, 170)
  // the jaw line: from the corner of the mouth back under the cheek, a soft groove (wide soft strokes, no filter)
  g.lineCap = 'round'
  for (const [w, a] of [[9, 0.05], [5, 0.07], [2, 0.08]] as const) {
    g.strokeStyle = `rgba(48,28,14,${a})`
    g.lineWidth = w
    g.beginPath()
    g.moveTo(158, 605)
    g.bezierCurveTo(190, 612, 222, 616, 246, 612)
    g.stroke()
  }
  // under the jaw: in shadow
  grd = g.createLinearGradient(0, 604, 0, 640)
  grd.addColorStop(0, 'rgba(40,24,12,0.06)')
  grd.addColorStop(1, 'rgba(40,24,12,0.42)')
  g.fillStyle = grd
  g.beginPath()
  jawPath(g)
  g.fill()
  // the back of the head is further from the lantern
  grd = g.createLinearGradient(246, 0, 306, 0)
  grd.addColorStop(0, 'rgba(30,20,14,0)')
  grd.addColorStop(1, 'rgba(30,20,14,0.12)')
  g.fillStyle = grd
  g.fillRect(246, 490, 64, 170)
  // a thin dark edge round the head's front, top and jaw (not the back: the head flows into the neck)
  g.save()
  g.beginPath()
  g.rect(90, 480, 192, 190)
  g.clip()
  g.strokeStyle = 'rgba(34,20,10,0.35)'
  g.lineWidth = 2.4
  g.beginPath()
  headPath(g)
  g.stroke()
  g.restore()
  g.restore()
}

function paintFace(g: CanvasRenderingContext2D) {
  // eye socket: a slight hollow under the brow, the brow ridge lit above it
  g.save()
  g.fillStyle = 'rgba(48,30,16,0.18)'
  g.beginPath()
  g.ellipse(EYE.x + 1, EYE.y + 2, 11, 6.5, -0.08, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(255,232,196,0.18)'
  g.lineWidth = 2
  g.beginPath()
  g.ellipse(EYE.x, EYE.y + 1, 12, 8, -0.06, Math.PI * 1.08, Math.PI * 1.9)
  g.stroke()
  g.restore()

  // the nose: the wet pad at the top front, a slit nostril, the 3 px soft highlight
  g.save()
  g.fillStyle = 'rgba(40,26,18,0.35)'
  g.beginPath()
  g.moveTo(111, 508)
  g.quadraticCurveTo(112, 500, 124, 500)
  g.quadraticCurveTo(132, 504, 132, 516)
  g.quadraticCurveTo(130, 532, 118, 536)
  g.quadraticCurveTo(111, 534, 110.5, 522)
  g.closePath()
  g.fill()
  g.strokeStyle = '#1E130C'
  g.lineCap = 'round'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(116.5, 516)
  g.quadraticCurveTo(121, 518.5, 124.5, 526)
  g.stroke()
  g.lineWidth = 1
  g.strokeStyle = 'rgba(20,12,8,0.6)'
  g.beginPath()
  g.moveTo(124.5, 526)
  g.lineTo(126, 528.5)
  g.stroke()
  const hl = g.createRadialGradient(116, 508, 0, 116, 508, 3.2)
  hl.addColorStop(0, 'rgba(255,248,238,0.55)')
  hl.addColorStop(1, 'rgba(255,248,238,0)')
  g.fillStyle = hl
  g.fillRect(110, 502, 12, 12)
  // the divided upper lip: a faint groove from the nostril down
  g.strokeStyle = 'rgba(25,15,9,0.32)'
  g.lineWidth = 1.2
  g.beginPath()
  g.moveTo(120, 530)
  g.quadraticCurveTo(116, 560, 116, 594)
  g.stroke()
  // the mouth: a short line low on the muzzle, slightly down-turned at the back
  g.strokeStyle = 'rgba(28,17,10,0.85)'
  g.lineWidth = 1.6
  g.beginPath()
  g.moveTo(113, 597)
  g.bezierCurveTo(126, 598.5, 140, 599, 150, 600)
  g.quadraticCurveTo(155, 601, 157, 604.5)
  g.stroke()
  // whisker pores and a few sparse whiskers, dark and short
  g.fillStyle = 'rgba(30,18,10,0.45)'
  for (const [x, y] of [[128, 556], [134, 562], [127, 566], [136, 572], [131, 575], [140, 566]]) {
    g.beginPath()
    g.arc(x, y, 0.8, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = 'rgba(25,15,8,0.5)'
  g.lineWidth = 0.7
  for (const [x, y, dx, dy] of [[128, 556, -16, -4], [134, 562, -20, 2], [136, 572, -18, 8]]) {
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + dx * 0.5, y + dy * 0.4 - 1, x + dx, y + dy)
    g.stroke()
  }
  g.restore()
}

/** sparse straight hairs past the outline along the top-back and the nape, so the edge is coarse, not cut out */
function fringe(g: CanvasRenderingContext2D, pts: [number, number, number][], rnd: () => number) {
  g.save()
  g.lineCap = 'round'
  const [h, s, l] = hsl(TOP)
  for (const [x, y, a] of pts) {
    const len = 4 + rnd() * 5
    g.strokeStyle = hslStr(h, s, l + (rnd() - 0.5) * 0.14 - 0.04, 0.85)
    g.lineWidth = 1.1
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
    g.stroke()
  }
  g.restore()
}

export interface CapySprites {
  body: Spr
  head: Spr
  jaw: Spr
}

export function bakeCapy(R: number): CapySprites {
  const rnd = rng(77)
  // body (shoulders and back), behind the head
  const [bc, bg] = sprite(R)
  paintBase(bg, R, bodyPath, true, rnd)
  paintFur(bg, bodyPath, true, 250, 430, 500, rnd)
  {
    // the back's top edge, lit, and its shadow side
    bg.save()
    bg.beginPath()
    bodyPath(bg)
    bg.clip()
    const grd = bg.createLinearGradient(300, 520, 360, 600)
    grd.addColorStop(0, 'rgba(255,230,190,0.08)')
    grd.addColorStop(1, 'rgba(20,14,10,0.25)')
    bg.fillStyle = grd
    bg.fillRect(250, 500, 190, 160)
    bg.restore()
  }
  paintWet(bg, bodyPath, 252, 430, rnd)
  const bp: [number, number, number][] = []
  // along the hump: the two curves of bodyPath
  const bez = (t: number, a: number, b: number, c: number, d: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
  for (let t = 0.35; t <= 1; t += 0.035) bp.push([bez(t, 258, 284, 318, 340) + rnd(), bez(t, 528, 520, 524, 546) + 1, -0.2 + t * 0.5 + (rnd() - 0.5) * 0.3])
  for (let t = 0; t <= 0.8; t += 0.04) bp.push([bez(t, 340, 358, 380, 404) + rnd(), bez(t, 546, 566, 598, 632) + 1, 0.6 + t * 0.5 + (rnd() - 0.5) * 0.3])
  fringe(bg, bp, rnd)

  // head
  const [hc, hg] = sprite(R)
  paintBase(hg, R, headPath, false, rnd)
  paintFur(hg, headPath, false, 104, 308, 492, rnd)
  shadeHead(hg)
  paintWet(hg, headPath, 168, 306, rnd)
  paintFace(hg)
  const hp: [number, number, number][] = []
  for (let x = 236; x < 300; x += 2.6) {
    const y = x < 262 ? 495.5 : 495 + Math.pow((x - 262) / 38, 2) * 21
    hp.push([x + rnd(), y + 0.8, -0.12 + smooth(262, 300, x) * 0.9 + (rnd() - 0.5) * 0.25])
  }
  for (let y = 520; y < WATER_Y - 20; y += 3) hp.push([303 + rnd(), y, 0.5 + (rnd() - 0.5) * 0.4])
  fringe(hg, hp, rnd)
  {
    // the back of the head fades into the neck behind it: no seam where the two sprites meet
    hg.save()
    hg.globalCompositeOperation = 'destination-out'
    const fade = hg.createLinearGradient(282, 0, 308, 0)
    fade.addColorStop(0, 'rgba(0,0,0,0)')
    fade.addColorStop(1, 'rgba(0,0,0,1)')
    hg.fillStyle = fade
    hg.fillRect(282, 512, 30, 150)
    hg.restore()
  }

  // lower jaw (its own sprite for the yawn): the head's pixels inside the jaw shape
  const [jc, jg] = sprite(R)
  jg.save()
  jg.setTransform(1, 0, 0, 1, 0, 0)
  jg.drawImage(hc, 0, 0)
  jg.restore()
  jg.globalCompositeOperation = 'destination-in'
  jg.beginPath()
  jawPath(jg)
  jg.fill()
  jg.globalCompositeOperation = 'source-over'

  return { body: { c: bc, R }, head: { c: hc, R }, jaw: { c: jc, R } }
}

export interface CapyPose {
  /** breathing rise, px (0..1.5) */
  rise: number
  /** upper lid: 0 half closed (always), 1 lower, 2 shut */
  lid: number
  /** near ear flick, 0..1 (20 degrees) */
  ear: number
  /** the yawn, 0..1 */
  yawn: number
}

const put = (g: CanvasRenderingContext2D, s: Spr) => g.drawImage(s.c, BX, BY, BW, BH)

/** the head's transform during the yawn (design px; applied about the pivot) */
export function headTilt(yawn: number) {
  return (yawn * 6 * Math.PI) / 180
}

export function drawCapy(g: CanvasRenderingContext2D, S: CapySprites, pose: CapyPose) {
  // under the surface: the body is only a faint shape through the milky water, fading with depth
  const tilt0 = headTilt(pose.yawn)
  for (let i = 0; i < 12; i++) {
    const y0 = i * 3
    const y1 = y0 + 3
    const a = 0.22 * (1 - i / 12) ** 1.6
    g.save()
    g.beginPath()
    g.rect(BX - 20, WATER_Y + 1.5 + y0, BW + 60, y1 - y0)
    g.clip()
    g.globalAlpha = a
    g.translate(0, -pose.rise)
    put(g, S.body)
    if (tilt0) {
      g.translate(HEAD_PIVOT.x, HEAD_PIVOT.y)
      g.rotate(tilt0)
      g.translate(-HEAD_PIVOT.x, -HEAD_PIVOT.y)
    }
    put(g, S.head)
    g.restore()
  }
  drawCapyAbove(g, S, pose)
  // the waterline round the animal: wet shade just under it, a bright meniscus on it, a still ring round the neck
  g.save()
  const y = WATER_Y + 1.2
  const sh = g.createLinearGradient(0, y, 0, y + 7)
  sh.addColorStop(0, 'rgba(48,66,62,0.32)')
  sh.addColorStop(1, 'rgba(48,66,62,0)')
  g.fillStyle = sh
  g.fillRect(118, y, 300, 7)
  g.strokeStyle = 'rgba(255,255,255,0.55)'
  g.lineWidth = 1.2
  g.beginPath()
  g.moveTo(116, y + 0.4)
  g.quadraticCurveTo(250, y - 0.6, 412, y + 0.6)
  g.stroke()
  g.strokeStyle = 'rgba(255,255,255,0.28)'
  g.lineWidth = 1
  g.beginPath()
  g.ellipse(262, y + 2, 168, 10, 0, 0.08, Math.PI - 0.08)
  g.stroke()
  g.strokeStyle = 'rgba(255,255,255,0.14)'
  g.beginPath()
  g.ellipse(262, y + 3, 190, 16, 0, 0.12, Math.PI - 0.12)
  g.stroke()
  g.restore()
}

function drawCapyAbove(g: CanvasRenderingContext2D, S: CapySprites, pose: CapyPose) {
  g.save()
  g.translate(0, -pose.rise)
  // only what is above the water shows; the water is opaque
  g.beginPath()
  g.rect(BX - 20, BY - 60, BW + 60, WATER_Y + 1.5 - (BY - 60) + pose.rise)
  g.clip()
  put(g, S.body)
  const tilt = headTilt(pose.yawn)
  g.save()
  if (tilt) {
    g.translate(HEAD_PIVOT.x, HEAD_PIVOT.y)
    g.rotate(tilt)
    g.translate(-HEAD_PIVOT.x, -HEAD_PIVOT.y)
  }
  put(g, S.head)
  if (pose.yawn > 0) {
    const open = (-pose.yawn * 16 * Math.PI) / 180
    // the mouth's dark inside, between the upper lip and the dropped jaw (no teeth)
    g.save()
    const c = Math.cos(open)
    const s = Math.sin(open)
    const H = JAW_HINGE
    const rot = (x: number, y: number): [number, number] => [H.x + (x - H.x) * c - (y - H.y) * s, H.y + (x - H.x) * s + (y - H.y) * c]
    // from the corner of the mouth forward: the upper lip stays, the lower lip comes down with the jaw
    const lip: [number, number][] = [[160, 605], [150, 600.5], [132, 598.6], [113, 597]]
    const low = lip.map(([x, y]) => rot(x, y + 1))
    g.fillStyle = '#2E1912'
    g.beginPath()
    g.moveTo(lip[0][0] + 6, lip[0][1] + 1)
    for (const [x, y] of lip) g.lineTo(x, y)
    for (let i = low.length - 1; i >= 0; i--) g.lineTo(low[i][0], low[i][1])
    g.closePath()
    g.fill()
    // the tongue, low in the mouth, in shadow
    const m = rot(140, 600)
    g.fillStyle = 'rgba(132,60,54,0.85)'
    g.beginPath()
    g.ellipse(m[0] + 2, m[1] - 4, 20, 5, open * 0.6, 0, Math.PI * 2)
    g.fill()
    g.translate(H.x, H.y)
    g.rotate(open)
    g.translate(-JAW_HINGE.x, -JAW_HINGE.y)
    put(g, S.jaw)
    g.restore()
  }
  drawEye(g, pose.lid + pose.yawn * 1.6)
  g.restore()
  drawEar(g, pose.ear, tilt)
  g.restore()
}

/** the eye: a dark almond 9 px long under a heavy upper lid; one 2 px highlight. Half closed is the expression. */
function drawEye(g: CanvasRenderingContext2D, lid: number) {
  const { x, y } = EYE
  const shut = clamp(lid / 2, 0, 1)
  g.save()
  // the almond (lower lid line fixed, the upper lid comes down over it)
  const hh = 3.6 * (1 - shut)
  g.fillStyle = '#140C08'
  g.beginPath()
  g.moveTo(x - 4.8, y + 0.8)
  g.quadraticCurveTo(x - 0.5, y + 1 - hh * 0.4 - 0.4, x + 4.6, y - 0.4 - hh * 0.25)
  g.quadraticCurveTo(x + 0.6, y + 3.3, x - 4.8, y + 0.8)
  g.fill()
  if (shut < 0.7) {
    g.beginPath()
    g.moveTo(x - 4.6, y + 1)
    g.quadraticCurveTo(x, y - hh, x + 4.5, y - 0.2)
    g.quadraticCurveTo(x + 0.5, y + 3.2, x - 4.6, y + 1)
    g.fill()
    // one 2 px highlight under the lid
    g.fillStyle = 'rgba(255,250,240,0.85)'
    g.beginPath()
    g.arc(x - 1.2, y + 0.4 - hh * 0.35, 1, 0, Math.PI * 2)
    g.fill()
  }
  // the heavy upper lid: a fold of skin and fur across the top of the eye
  const ly = y + 0.6 - hh * 0.55
  g.fillStyle = '#6E4F38'
  g.beginPath()
  g.moveTo(x - 6.5, y + 0.6)
  g.quadraticCurveTo(x - 1, ly - 5.5, x + 6.4, y - 1.6)
  g.quadraticCurveTo(x + 0.4, ly - 0.2, x - 6.5, y + 0.6)
  g.fill()
  g.strokeStyle = '#1A100A'
  g.lineWidth = 1.5
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(x - 5.6, y + 0.9)
  g.quadraticCurveTo(x - 0.2, ly - 0.6, x + 5.6, y - 1)
  g.stroke()
  // the lid fold above, and the lower lid's soft line
  g.strokeStyle = 'rgba(40,24,14,0.55)'
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(x - 5, y - 2.6)
  g.quadraticCurveTo(x, y - 6.4, x + 6, y - 4)
  g.stroke()
  g.strokeStyle = 'rgba(40,24,14,0.35)'
  g.beginPath()
  g.moveTo(x - 4, y + 3)
  g.quadraticCurveTo(x + 1, y + 4.4, x + 5, y + 1.6)
  g.stroke()
  g.restore()
}

/** the near ear: small, round, nearly bare, set far back behind the eye; flicks 20 degrees */
function drawEar(g: CanvasRenderingContext2D, flick: number, tilt: number) {
  g.save()
  if (tilt) {
    g.translate(HEAD_PIVOT.x, HEAD_PIVOT.y)
    g.rotate(tilt)
    g.translate(-HEAD_PIVOT.x, -HEAD_PIVOT.y)
  }
  const bx = EAR.x
  const by = EAR.y + 5
  g.translate(bx, by)
  g.rotate((-flick * 20 * Math.PI) / 180)
  // the outer ear: a rounded cup, darker and less furred than the head
  g.fillStyle = '#5E4230'
  g.beginPath()
  g.moveTo(-6, 2)
  g.bezierCurveTo(-8, -6, -4, -11.5, 1, -11.5)
  g.bezierCurveTo(6.5, -11.5, 8.5, -5, 7, 2)
  g.closePath()
  g.fill()
  // the inside, in shadow
  g.fillStyle = '#3A271B'
  g.beginPath()
  g.moveTo(-3.6, 1)
  g.bezierCurveTo(-4.8, -5, -2, -8.6, 1.2, -8.4)
  g.bezierCurveTo(3.2, -8, 3.6, -3.5, 2.6, 1)
  g.closePath()
  g.fill()
  // the rim catches the light
  g.strokeStyle = 'rgba(210,170,128,0.55)'
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(-6.2, 0)
  g.bezierCurveTo(-7.6, -6, -4, -11, 1, -11.2)
  g.stroke()
  // short fur at its base so it grows out of the head
  g.strokeStyle = 'rgba(150,108,72,0.9)'
  g.lineWidth = 1.2
  for (let i = 0; i < 6; i++) {
    const x = -6 + i * 2.6
    g.beginPath()
    g.moveTo(x, 3)
    g.lineTo(x + 4, 0.5)
    g.stroke()
  }
  g.restore()
}
