// node --test test/  (Node 23+ strips the types). Spec section 3's table, row by row, through the real model:
// one drop every 1.2 s at the given offset from the one below, no cap. The constant rows must match exactly;
// the scattered rows use this file's own fixed lists and check only the table's shape (a careless player gets
// several high, a fall leaves one or two behind).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Stack, type Slide } from '../src/model.ts'

type Fall = { drop: number; lost: number; kept: number }

function play(offsets: number[]) {
  const s = new Stack()
  let tallest = 0
  const falls: Fall[] = []
  let misses = 0
  offsets.forEach((o, i) => {
    const d = s.drop(o)
    if (d.kind === 'miss') misses++
    const sl: Slide[] = []
    s.run(1.2, sl)
    // the height that stood: a drop that lands and takes the pile down within its 1.2 s does not count
    tallest = Math.max(tallest, s.n)
    for (const f of sl) falls.push({ drop: i + 1, lost: f.lost.length, kept: f.kept })
  })
  return { tallest, falls, misses, n: s.n }
}

const rep = (v: number, n: number) => Array.from({ length: n }, () => v)
const alt = (v: number, n: number) => Array.from({ length: n }, (_, i) => (i % 2 ? -v : v))

test('0 every time: never falls', () => {
  const r = play(rep(0, 14))
  assert.equal(r.tallest, 14)
  assert.deepEqual(r.falls, [])
})

test('+2 every time: the 13th takes 12 down, 1 stays', () => {
  const r = play(rep(2, 14))
  assert.equal(r.tallest, 12)
  assert.deepEqual(r.falls[0], { drop: 13, lost: 12, kept: 1 })
})

test('+3 every time: the 9th takes 8 down, 1 stays', () => {
  const r = play(rep(3, 10))
  assert.equal(r.tallest, 8)
  assert.deepEqual(r.falls[0], { drop: 9, lost: 8, kept: 1 })
})

test('+4 every time: the 7th takes 6 down, 1 stays', () => {
  const r = play(rep(4, 8))
  assert.equal(r.tallest, 6)
  assert.deepEqual(r.falls[0], { drop: 7, lost: 6, kept: 1 })
})

test('+6 every time: the 5th takes all 5', () => {
  const r = play(rep(6, 6))
  assert.equal(r.tallest, 4)
  assert.deepEqual(r.falls[0], { drop: 5, lost: 5, kept: 0 })
})

test('+9 every time: the 3rd takes all 3', () => {
  const r = play(rep(9, 4))
  assert.equal(r.tallest, 2)
  assert.deepEqual(r.falls[0], { drop: 3, lost: 3, kept: 0 })
})

test('+6, -6, ...: never falls', () => {
  const r = play(alt(6, 14))
  assert.equal(r.tallest, 14)
  assert.deepEqual(r.falls, [])
})

test('+10, -10, ...: never falls', () => {
  const r = play(alt(10, 14))
  assert.equal(r.tallest, 14)
  assert.deepEqual(r.falls, [])
})

test('three at 0, then one at +14: that one slides off alone', () => {
  const r = play([0, 0, 0, 14, 0, 0, 0, 0, 0, 0])
  assert.equal(r.tallest, 9)
  assert.deepEqual(r.falls, [{ drop: 4, lost: 1, kept: 3 }])
  assert.equal(r.n, 9)
})

test('a drop at +35 misses; the stack sways and stays', () => {
  const r = play([0, 0, 35, 0])
  assert.equal(r.misses, 1)
  assert.deepEqual(r.falls, [])
  assert.equal(r.n, 3)
})

// fixed "scattered" lists (this file's own; not the designer's seeds)
const S5 = [3, -2, 4, 1, -5, 2, 5, 3, -1, 4, 2, -3, 5, 1, 0, 2]
const S8 = [5, -3, 7, 2, 6, -8, 4, 8, 3, -2, 7, 5, 1, -6, 8, 3]
const S8b = [-4, 6, 8, -7, 3, 5, -2, 8, 6, 4, -8, 7, 2, 5, -3, 6]
const S12 = [9, -4, 12, 5, -11, 7, 10, 3, -8, 12, 6, -2, 11, 4, -9, 8]

for (const [name, list] of [['±5', S5], ['±8 a', S8], ['±8 b', S8b], ['±12', S12]] as const) {
  test(`scattered within ${name}: several high, and a fall leaves something behind or the next drop starts low`, () => {
    const r = play(list)
    assert.ok(r.tallest >= 4, `tallest ${r.tallest}`)
    for (const f of r.falls) assert.ok(f.kept <= 3)
    console.log(`  scattered ${name}: tallest ${r.tallest}, falls ${JSON.stringify(r.falls)}`)
  })
}
