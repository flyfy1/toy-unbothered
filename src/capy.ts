// The capybara (spec section 4, hero 1). Three-quarter view cheated toward profile, facing left, in water up to
// its shoulders. A long box of a head: a blunt muzzle as deep at the nose as at the eye, a flat top (the shelf),
// a small half-closed eye set high and far back, a small round ear behind it. Coarse, straight, matt fur as 1.5 px
// strokes pointing back over a flat base; a darker wet band with pointed locks at the water.
// Baked once per scale into three sprites (body, head, lower jaw); the eye and the near ear are drawn live.
import { WATER_Y, clamp, hsl, hslStr, makeCanvas, rng, smooth } from './geom'

/** the sprites' box in design px */
const BX = 96
const BY = 470
const BW = 350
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
const JAW_HINGE = { x: 178, y: 589 }
/** the mouth line, corner to front (the upper lip stays; the lower lip drops with the jaw) */
const LIP: [number, number][] = [[170, 584.5], [158, 585], [140, 585.2], [124, 583.6], [112, 581]]
/** where the throat goes into the water: in front of this the chin is clear of the surface */
const THROAT_X = 180

function headPath(p: Path2D | CanvasRenderingContext2D) {
  p.moveTo(132, 499.5)
  // the flat top, from above the nose to behind the eye (the shelf: unchanged)
  p.lineTo(200, 496.5)
  p.lineTo(262, 495)
  // the back of the skull, into the nape
  p.bezierCurveTo(281, 494.5, 294, 502, 300, 516)
  p.bezierCurveTo(305, 532, 306, 560, 304, 590)
  p.lineTo(302, DEEP)
  p.lineTo(206, DEEP)
  // the throat comes out of the water; the underside of the jaw rises to the chin, clear of the surface
  p.lineTo(THROAT_X + 8, 616)
  p.bezierCurveTo(170, 608.5, 152, 604.5, 137, 602.5)
  p.bezierCurveTo(127, 601.5, 119.5, 597.5, 117.5, 590.5)
  // lower lip, tucked in behind the upper one
  p.bezierCurveTo(116.5, 586.5, 114.5, 583, 112, 581)
  // the front of the muzzle: blunt, full, leaning a little forward of the lip
  p.bezierCurveTo(106.5, 574, 103.5, 560, 103, 544)
  // the nose: a round corner, not a box corner
  p.bezierCurveTo(102.6, 527, 105, 513, 112.5, 506)
  p.bezierCurveTo(117.5, 501.4, 124.5, 499.6, 132, 499.5)
  p.closePath()
}

function jawPath(p: Path2D | CanvasRenderingContext2D) {
  p.moveTo(LIP[4][0], LIP[4][1])
  p.bezierCurveTo(124, 583.6, 140, 585.2, 158, 585)
  p.lineTo(LIP[0][0], LIP[0][1])
  // back to the hinge and down into the throat
  p.lineTo(196, 596)
  p.lineTo(198, 620)
  p.lineTo(THROAT_X + 8, 616)
  p.bezierCurveTo(170, 608.5, 152, 604.5, 137, 602.5)
  p.bezierCurveTo(127, 601.5, 119.5, 597.5, 117.5, 590.5)
  p.bezierCurveTo(116.5, 586.5, 114.5, 583, 112, 581)
  p.closePath()
}

function bodyPath(p: Path2D | CanvasRenderingContext2D) {
  // behind the whole back of the head (so the head can fade into it), a dip at the nape, then the round of the
  // shoulders, which goes under further back: the rest of the animal is in the water
  p.moveTo(246, 532)
  p.bezierCurveTo(270, 521, 298, 515, 324, 518)
  p.bezierCurveTo(356, 523, 386, 558, 412, 612)
  p.lineTo(444, DEEP)
  p.lineTo(160, DEEP)
  p.quadraticCurveTo(170, 612, 230, 600)
  p.lineTo(246, 560)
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
    // the back: darker and cooler going back and down, away from the lantern
    c = mix(c, hsl('#7E5E44'), 0.35 + smooth(300, 400, x) * 0.5)
  } else {
    // cheek and under the jaw: paler, the lower half of the head behind the muzzle
    const ck = smooth(528, 600, y) * smooth(132, 196, x) * (1 - smooth(262, 304, x) * 0.7)
    c = mix(c, hsl(CHEEK), ck * 0.62)
    // the muzzle: darker, short fur, strongest at the nose and along the lip
    const mz = 1 - smooth(112, 152, x + (y - 540) * 0.1)
    c = mix(c, hsl(MUZZLE), mz * 0.62)
    // the chin and lower lip: paler again
    c = mix(c, hsl('#B8966E'), smooth(584, 592, y) * (1 - smooth(140, 176, x)) * 0.55)
    // around the eye: the darker ring of short fur
    const de = Math.hypot((x - EYE.x) / 19, (y - EYE.y) / 12)
    c = mix(c, hsl(EYE_RING), (1 - smooth(0.55, 1.15, de)) * 0.9)
    // the flat top catches the sky
    c = mix(c, hsl('#B38D66'), (1 - smooth(497, 507, y)) * smooth(130, 150, x) * 0.6)
  }
  // the wet band: 26 px above the water (the chin is dry: it is clear of the surface)
  c = mix(c, hsl(WET), smooth(WATER_Y - 24, WATER_Y - 14, y) * (body ? 1 : smooth(THROAT_X - 6, THROAT_X + 34, x)))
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
function paintWet(g: CanvasRenderingContext2D, shape: (p: CanvasRenderingContext2D) => void, x0: number, x1: number, rnd: () => number, soft = 0) {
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
  if (soft) {
    // the band comes in over `soft` px, so the throat has no step where it starts
    for (let i = 0; i < 8; i++) {
      g.globalAlpha = (i + 0.5) / 8
      g.fillRect(x0 + (soft * i) / 8, WATER_Y - 22, soft / 8 + 0.5, 24)
    }
    g.globalAlpha = 1
    g.fillRect(x0 + soft, WATER_Y - 22, x1 - x0 - soft, 24)
  } else g.fillRect(x0, WATER_Y - 22, x1 - x0, 24)
  // locks, two rows so they overlap
  for (let row = 0; row < 2; row++) {
    let x = x0 + rnd() * 6
    while (x < x1) {
      const w = 6 + rnd() * 4
      const top = WATER_Y - 15 + row * 5 + rnd() * 8 + (soft ? Math.max(0, 1 - (x - x0) / soft) * 9 : 0)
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
  // 1. the form: a box with round corners under a dusk sky. The side plane darkens down and back.
  let grd = g.createLinearGradient(150, 500, 290, 640)
  grd.addColorStop(0, 'rgba(24,18,22,0)')
  grd.addColorStop(0.45, 'rgba(24,18,22,0.10)')
  grd.addColorStop(1, 'rgba(24,18,22,0.46)')
  g.fillStyle = grd
  g.fillRect(100, 490, 215, 170)
  // 2. the top plane: a cool strip of sky light, then the crisp turn into the side (this is what makes it flat)
  grd = g.createLinearGradient(0, 495, 0, 514)
  grd.addColorStop(0, 'rgba(206,220,238,0.30)')
  grd.addColorStop(0.3, 'rgba(206,220,238,0.14)')
  grd.addColorStop(0.5, 'rgba(34,22,16,0.14)')
  grd.addColorStop(1, 'rgba(34,22,16,0)')
  g.fillStyle = grd
  g.fillRect(118, 494, 180, 22)
  // 3. the lantern: the only warm light, low and in front of the face. It lights the muzzle and the cheek.
  g.globalCompositeOperation = 'soft-light'
  let lg = g.createRadialGradient(92, 548, 6, 92, 548, 150)
  lg.addColorStop(0, 'rgba(255,196,120,0.95)')
  lg.addColorStop(0.45, 'rgba(255,190,116,0.45)')
  lg.addColorStop(1, 'rgba(255,190,116,0)')
  g.fillStyle = lg
  g.fillRect(96, 490, 220, 170)
  g.globalCompositeOperation = 'source-over'
  lg = g.createRadialGradient(100, 548, 4, 100, 548, 78)
  lg.addColorStop(0, 'rgba(255,206,140,0.30)')
  lg.addColorStop(1, 'rgba(255,206,140,0)')
  g.fillStyle = lg
  g.fillRect(96, 490, 100, 140)
  // 4. the cheek: a low round swell behind the mouth, lit above, turning under toward the jaw
  const ck = g.createRadialGradient(206, 556, 4, 210, 566, 50)
  ck.addColorStop(0, 'rgba(255,236,206,0.20)')
  ck.addColorStop(0.6, 'rgba(255,236,206,0.06)')
  ck.addColorStop(1, 'rgba(255,236,206,0)')
  g.fillStyle = ck
  g.fillRect(150, 510, 130, 110)
  g.lineCap = 'round'
  for (const [w, a] of [[12, 0.05], [7, 0.07], [3, 0.09]] as const) {
    g.strokeStyle = `rgba(40,24,14,${a})`
    g.lineWidth = w
    g.beginPath()
    g.moveTo(172, 590)
    g.bezierCurveTo(196, 604, 228, 608, 256, 598)
    g.stroke()
  }
  // 5. the muzzle swells in front of the cheek: a soft groove between them, from under the eye to the mouth corner
  for (const [w, a] of [[10, 0.04], [5, 0.06]] as const) {
    g.strokeStyle = `rgba(40,24,14,${a})`
    g.lineWidth = w
    g.beginPath()
    g.moveTo(176, 532)
    g.bezierCurveTo(166, 550, 164, 568, 171, 583)
    g.stroke()
  }
  // 6. under the chin and the jaw: turned away from everything
  grd = g.createLinearGradient(0, 590, 0, 612)
  grd.addColorStop(0, 'rgba(30,18,10,0)')
  grd.addColorStop(1, 'rgba(30,18,10,0.50)')
  g.fillStyle = grd
  g.fillRect(110, 590, 90, 26)
  // 7. the back of the head is further from the lantern
  grd = g.createLinearGradient(240, 0, 306, 0)
  grd.addColorStop(0, 'rgba(26,20,22,0)')
  grd.addColorStop(1, 'rgba(26,20,22,0.20)')
  g.fillStyle = grd
  g.fillRect(240, 490, 70, 170)
  g.restore()
  // 8. the edge: a thin dark line under the chin and jaw only; the lit front needs none
  g.save()
  g.beginPath()
  g.rect(104, 588, 80, 30)
  g.clip()
  g.strokeStyle = 'rgba(30,18,10,0.45)'
  g.lineWidth = 1.6
  g.beginPath()
  headPath(g)
  g.stroke()
  g.restore()
  // a warm rim on the front of the muzzle, where it faces the lantern
  g.save()
  g.beginPath()
  g.rect(98, 512, 16, 70)
  g.clip()
  g.strokeStyle = 'rgba(255,210,150,0.50)'
  g.lineWidth = 1.4
  g.beginPath()
  headPath(g)
  g.stroke()
  g.restore()
}

function paintFace(g: CanvasRenderingContext2D) {
  // the eye's hollow: set under the edge of the top plane, a paler lower lid bag under it
  g.save()
  g.fillStyle = 'rgba(44,28,16,0.22)'
  g.beginPath()
  g.ellipse(EYE.x + 1, EYE.y + 1.5, 13, 7.5, -0.08, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(255,232,196,0.20)'
  g.lineWidth = 2.2
  g.beginPath()
  g.ellipse(EYE.x, EYE.y + 1, 14, 9.5, -0.06, Math.PI * 1.08, Math.PI * 1.9)
  g.stroke()
  g.strokeStyle = 'rgba(236,206,166,0.22)'
  g.lineWidth = 2
  g.beginPath()
  g.ellipse(EYE.x + 1, EYE.y + 3, 10, 5.5, -0.05, Math.PI * 0.15, Math.PI * 0.85)
  g.stroke()
  g.restore()

  // the nose: a bare, dark, slightly wet pad wrapped round the top front corner
  g.save()
  const pad = new Path2D()
  pad.moveTo(104, 523)
  pad.bezierCurveTo(104, 512, 109, 504, 119, 500.8)
  pad.bezierCurveTo(125, 499.8, 129, 501, 130, 504.5)
  pad.bezierCurveTo(130.5, 512, 126, 522, 118, 526.5)
  pad.bezierCurveTo(111, 530, 105, 529, 104, 523)
  pad.closePath()
  const pg = g.createLinearGradient(104, 500, 134, 534)
  pg.addColorStop(0, 'rgba(66,46,36,0.62)')
  pg.addColorStop(1, 'rgba(44,30,22,0.40)')
  g.fillStyle = pg
  g.fill(pad)
  // the nostril: a comma, high on the pad, open toward the front
  g.strokeStyle = '#170E09'
  g.lineCap = 'round'
  g.lineWidth = 2.2
  g.beginPath()
  g.moveTo(110.5, 512)
  g.quadraticCurveTo(115.5, 511.5, 119, 517)
  g.stroke()
  g.lineWidth = 1.3
  g.beginPath()
  g.moveTo(119, 517)
  g.quadraticCurveTo(120.4, 520, 119.4, 522.5)
  g.stroke()
  // wet: one soft highlight on the top of the pad, cool from the sky, and a warm one on the front from the lantern
  let hl = g.createRadialGradient(120, 503.2, 0, 120, 503.2, 5)
  hl.addColorStop(0, 'rgba(226,236,250,0.55)')
  hl.addColorStop(1, 'rgba(226,236,250,0)')
  g.fillStyle = hl
  g.save()
  g.translate(120, 503.2)
  g.scale(1.5, 0.5)
  g.translate(-120, -503.2)
  g.fillRect(110, 495, 20, 17)
  g.restore()
  hl = g.createRadialGradient(107.5, 520, 0, 107.5, 520, 4.5)
  hl.addColorStop(0, 'rgba(255,214,160,0.50)')
  hl.addColorStop(1, 'rgba(255,214,160,0)')
  g.fillStyle = hl
  g.fillRect(102, 514, 12, 12)
  // the divided upper lip: a groove from under the nose down to the mouth
  g.strokeStyle = 'rgba(25,15,9,0.34)'
  g.lineWidth = 1.2
  g.beginPath()
  g.moveTo(110, 531)
  g.quadraticCurveTo(106.5, 556, 110.5, 579)
  g.stroke()
  // the mouth: one calm line, level, with a short crease turned down behind the corner
  g.strokeStyle = 'rgba(26,15,9,0.88)'
  g.lineWidth = 1.7
  g.beginPath()
  g.moveTo(LIP[4][0] + 0.5, LIP[4][1])
  g.bezierCurveTo(124, 583.6, 140, 585.2, 158, 585)
  g.quadraticCurveTo(166, 584.8, LIP[0][0], LIP[0][1])
  g.stroke()
  g.strokeStyle = 'rgba(26,15,9,0.42)'
  g.lineWidth = 1.3
  g.beginPath()
  g.moveTo(LIP[0][0], LIP[0][1])
  g.quadraticCurveTo(174.5, 586, 175.5, 591)
  g.stroke()
  // the upper lip's soft overhang shadow on the lower one
  g.strokeStyle = 'rgba(30,18,10,0.16)'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(116, 584.5)
  g.bezierCurveTo(128, 587, 144, 588.4, 164, 588)
  g.stroke()
  // whisker pads: three rows of pores, and long pale whiskers that catch the lantern
  const roots: [number, number, number, number][] = [
    [124, 548, -26, -7],
    [131, 553, -30, -1],
    [126, 558, -29, 5],
    [134, 562, -32, 9],
    [128, 567, -25, 13],
    [137, 570, -22, 17],
  ]
  g.fillStyle = 'rgba(30,18,10,0.5)'
  for (const [x, y] of roots) {
    g.beginPath()
    g.arc(x, y, 0.9, 0, Math.PI * 2)
    g.fill()
  }
  for (const [x, y, dx, dy] of roots) {
    const wg = g.createLinearGradient(x, y, x + dx, y + dy)
    wg.addColorStop(0, 'rgba(60,40,26,0.7)')
    wg.addColorStop(0.5, 'rgba(240,214,176,0.75)')
    wg.addColorStop(1, 'rgba(255,226,180,0)')
    g.strokeStyle = wg
    g.lineWidth = 0.8
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + dx * 0.5, y + dy * 0.35 - 1.5, x + dx, y + dy)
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
  paintFur(bg, bodyPath, true, 238, 448, 504, rnd)
  {
    // the back's top edge, lit, and its shadow side
    bg.save()
    bg.beginPath()
    bodyPath(bg)
    bg.clip()
    const grd = bg.createLinearGradient(300, 512, 372, 612)
    grd.addColorStop(0, 'rgba(206,220,238,0.10)')
    grd.addColorStop(0.3, 'rgba(22,16,18,0.10)')
    grd.addColorStop(1, 'rgba(22,16,18,0.42)')
    bg.fillStyle = grd
    bg.fillRect(236, 500, 215, 160)
    // the nape: the head's shadow on the neck behind it
    const ng = bg.createLinearGradient(292, 0, 330, 0)
    ng.addColorStop(0, 'rgba(22,14,12,0.34)')
    ng.addColorStop(1, 'rgba(22,14,12,0)')
    bg.fillStyle = ng
    bg.fillRect(236, 500, 96, 160)
    bg.restore()
  }
  paintWet(bg, bodyPath, 240, 448, rnd)
  const bp: [number, number, number][] = []
  // along the hump: the two curves of bodyPath
  const bez = (t: number, a: number, b: number, c: number, d: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
  for (let t = 0.55; t <= 1; t += 0.035) bp.push([bez(t, 246, 270, 298, 324) + rnd(), bez(t, 532, 521, 515, 518) + 1, -0.2 + t * 0.5 + (rnd() - 0.5) * 0.3])
  for (let t = 0; t <= 0.8; t += 0.04) bp.push([bez(t, 324, 356, 386, 412) + rnd(), bez(t, 518, 523, 558, 612) + 1, 0.6 + t * 0.5 + (rnd() - 0.5) * 0.3])
  fringe(bg, bp, rnd)

  // head
  const [hc, hg] = sprite(R)
  paintBase(hg, R, headPath, false, rnd)
  paintFur(hg, headPath, false, 98, 308, 492, rnd)
  shadeHead(hg)
  paintWet(hg, headPath, THROAT_X - 2, 306, rnd, 34)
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
    const fade = hg.createLinearGradient(286, 0, 306, 0)
    fade.addColorStop(0, 'rgba(0,0,0,0)')
    fade.addColorStop(1, 'rgba(0,0,0,1)')
    hg.fillStyle = fade
    hg.fillRect(286, 520, 30, 150)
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
  jg.globalCompositeOperation = 'destination-out'
  const jf = jg.createLinearGradient(176, 0, 197, 0)
  jf.addColorStop(0, 'rgba(0,0,0,0)')
  jf.addColorStop(1, 'rgba(0,0,0,1)')
  jg.fillStyle = jf
  jg.fillRect(176, 570, 30, 60)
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
  g.fillRect(THROAT_X - 2, y, 240, 7)
  // the chin is clear of the water: its soft shadow lies on the surface under it
  const cs = g.createRadialGradient(146, y + 3, 2, 146, y + 3, 40)
  cs.addColorStop(0, 'rgba(40,58,56,0.34)')
  cs.addColorStop(1, 'rgba(40,58,56,0)')
  g.save()
  g.translate(146, y + 3)
  g.scale(1, 0.16)
  g.translate(-146, -(y + 3))
  g.fillStyle = cs
  g.fillRect(100, y - 40, 96, 86)
  g.restore()
  g.strokeStyle = 'rgba(255,255,255,0.55)'
  g.lineWidth = 1.2
  g.beginPath()
  g.moveTo(THROAT_X - 3, y + 0.4)
  g.quadraticCurveTo(290, y - 0.6, 414, y + 0.6)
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

/** the animal above the surface only (no underwater ghost, no waterline): also what the water mirrors */
export function drawCapyAbove(g: CanvasRenderingContext2D, S: CapySprites, pose: CapyPose) {
  g.save()
  g.translate(0, -pose.rise)
  // only what is above the water shows; the water is opaque
  g.beginPath()
  g.rect(BX - 20, BY - 60, BW + 60, WATER_Y + 1.5 - (BY - 60) + pose.rise)
  g.clip()
  const tilt = headTilt(pose.yawn)
  drawEar(g, pose.ear * 0.6, tilt, true)
  put(g, S.body)
  g.save()
  if (tilt) {
    g.translate(HEAD_PIVOT.x, HEAD_PIVOT.y)
    g.rotate(tilt)
    g.translate(-HEAD_PIVOT.x, -HEAD_PIVOT.y)
  }
  put(g, S.head)
  if (pose.yawn > 0) {
    const open = (-pose.yawn * 20 * Math.PI) / 180
    // the mouth's dark inside: a wedge between the upper lip and the dropped lower one (no teeth)
    g.save()
    const c = Math.cos(open)
    const s = Math.sin(open)
    const H = JAW_HINGE
    const rot = (x: number, y: number): [number, number] => [H.x + (x - H.x) * c - (y - H.y) * s, H.y + (x - H.x) * s + (y - H.y) * c]
    const low = LIP.map(([x, y]) => rot(x, y + 0.5))
    const mouth = new Path2D()
    mouth.moveTo(H.x - 2, H.y - 3)
    for (const [x, y] of LIP) mouth.lineTo(x, y)
    for (let i = low.length - 1; i >= 0; i--) mouth.lineTo(low[i][0], low[i][1])
    mouth.closePath()
    const mg = g.createLinearGradient(112, 0, 176, 0)
    mg.addColorStop(0, '#4A211A')
    mg.addColorStop(1, '#1C0D09')
    g.fillStyle = mg
    g.fill(mouth)
    // the tongue lies on the lower jaw, lit a little at its tip by the lantern
    g.save()
    g.clip(mouth)
    g.translate(H.x, H.y)
    g.rotate(open)
    g.translate(-H.x, -H.y)
    const tg = g.createLinearGradient(118, 0, 162, 0)
    tg.addColorStop(0, '#C8776E')
    tg.addColorStop(1, '#7A3A36')
    g.fillStyle = tg
    g.beginPath()
    g.ellipse(140, 583.5, 24, 5.5, 0.02, 0, Math.PI * 2)
    g.fill()
    g.restore()
    g.translate(H.x, H.y)
    g.rotate(open)
    g.translate(-H.x, -H.y)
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
  // the almond, 13 px long (the lower lid line is fixed, the upper lid comes down over it)
  const hh = 5 * (1 - shut)
  g.fillStyle = '#120A07'
  g.beginPath()
  g.moveTo(x - 6.6, y + 1.2)
  g.quadraticCurveTo(x - 0.5, y + 1 - hh, x + 6.4, y - 0.6)
  g.quadraticCurveTo(x + 0.6, y + 4.2, x - 6.6, y + 1.2)
  g.fill()
  if (shut < 0.7) {
    // the lantern in the eye: one small warm glint toward the front
    g.fillStyle = 'rgba(255,226,180,0.9)'
    g.beginPath()
    g.ellipse(x - 2.6, y + 0.9 - hh * 0.2, 1.3, 1, 0, 0, Math.PI * 2)
    g.fill()
  }
  // the heavy upper lid: a fold of skin and fur across the top half of the eye. Half closed is the expression.
  const ly = y + 0.8 - hh * 0.5
  g.fillStyle = '#6A4B35'
  g.beginPath()
  g.moveTo(x - 8.4, y + 1)
  g.quadraticCurveTo(x - 1, ly - 7.5, x + 8.2, y - 1.8)
  g.quadraticCurveTo(x + 0.4, ly - 0.4, x - 8.4, y + 1)
  g.fill()
  g.strokeStyle = '#170E09'
  g.lineWidth = 1.7
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(x - 7.4, y + 1.3)
  g.quadraticCurveTo(x - 0.2, ly - 0.8, x + 7.4, y - 1.1)
  g.stroke()
  // the fold above the lid, and the lower lid's soft line
  g.strokeStyle = 'rgba(40,24,14,0.5)'
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(x - 6.5, y - 3.4)
  g.quadraticCurveTo(x, y - 8.2, x + 8, y - 5)
  g.stroke()
  g.strokeStyle = 'rgba(40,24,14,0.38)'
  g.beginPath()
  g.moveTo(x - 5, y + 4)
  g.quadraticCurveTo(x + 1, y + 5.8, x + 6.5, y + 2.2)
  g.stroke()
  g.restore()
}

/** the near ear: small, round, nearly bare, set far back behind the eye; flicks 20 degrees */
function drawEar(g: CanvasRenderingContext2D, flick: number, tilt: number, far = false) {
  g.save()
  if (tilt) {
    g.translate(HEAD_PIVOT.x, HEAD_PIVOT.y)
    g.rotate(tilt)
    g.translate(-HEAD_PIVOT.x, -HEAD_PIVOT.y)
  }
  const k = far ? 0.82 : 1.2
  g.translate(far ? EAR.x - 15 : EAR.x, far ? EAR.y - 2.5 : EAR.y + 6)
  g.rotate((-flick * 20 * Math.PI) / 180 + (far ? -0.12 : 0.06))
  g.scale(k, k)
  // the outer ear: a rounded cup, darker and less furred than the head
  const cup = new Path2D()
  cup.moveTo(-6.4, 2)
  cup.bezierCurveTo(-8.6, -6, -4.6, -12, 0.8, -12)
  cup.bezierCurveTo(6.6, -12, 8.8, -5, 7.2, 2)
  cup.closePath()
  g.fillStyle = far ? '#4A3426' : '#62452F'
  g.fill(cup)
  if (!far) {
    // the inside, in shadow, with a warm edge of light coming through the thin skin at the front
    g.fillStyle = '#35231A'
    g.beginPath()
    g.moveTo(-3.8, 1)
    g.bezierCurveTo(-5, -5, -2.2, -9, 1.2, -8.8)
    g.bezierCurveTo(3.4, -8.4, 3.8, -3.5, 2.8, 1)
    g.closePath()
    g.fill()
    g.strokeStyle = 'rgba(226,172,120,0.60)'
    g.lineWidth = 1.1
    g.beginPath()
    g.moveTo(-6.4, 0)
    g.bezierCurveTo(-8, -6, -4.4, -11.4, 0.8, -11.6)
    g.stroke()
    // short fur at its base so it grows out of the head
    g.strokeStyle = 'rgba(150,108,72,0.9)'
    g.lineWidth = 1.1
    g.lineCap = 'round'
    for (let i = 0; i < 6; i++) {
      const x = -6.4 + i * 2.6
      g.beginPath()
      g.moveTo(x, 3.2)
      g.lineTo(x + 4, 0.2)
      g.stroke()
    }
  } else {
    g.strokeStyle = 'rgba(206,220,238,0.30)'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(-6, -2)
    g.bezierCurveTo(-7.4, -7, -4, -11.4, 0.8, -11.6)
    g.stroke()
  }
  g.restore()
}
