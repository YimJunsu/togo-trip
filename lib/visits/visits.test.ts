import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  autoLevelForTrip,
  buildVisitMap,
  fitViewBox,
  type VisitTrip,
} from './visits.ts'
import { isVisitLevel } from './levels.ts'

const CODES = ['32030', '39010', '37020', '11010']

function trip(over: Partial<VisitTrip>): VisitTrip {
  return {
    id: 't',
    name: '여행',
    startDate: '2026-10-01',
    endDate: '2026-10-02',
    regionCode: '32030',
    finishedAt: '2026-10-03T00:00:00Z',
    ...over,
  }
}

test('당일치기는 여행(3), 이틀 이상은 숙박(4)', () => {
  assert.equal(
    autoLevelForTrip({ startDate: '2026-10-01', endDate: '2026-10-01' }),
    3,
  )
  assert.equal(
    autoLevelForTrip({ startDate: '2026-10-01', endDate: '2026-10-02' }),
    4,
  )
})

test('마무리한 여행만 칠한다 — 계획만 세운 방은 빠진다', () => {
  const map = buildVisitMap(
    CODES,
    [],
    [
      trip({ id: 'a' }),
      trip({ id: 'b', regionCode: '39010', finishedAt: null }),
      trip({ id: 'c', regionCode: null }),
    ],
  )
  assert.equal(map.regions['32030']!.level, 4)
  assert.equal(map.regions['39010']!.level, 0)
  assert.equal(map.score, 4)
  assert.equal(map.maxScore, 16)
})

test('손으로 칠한 단계와 자동 단계 중 큰 쪽을 쓴다', () => {
  const map = buildVisitMap(
    CODES,
    [
      { regionCode: '32030', level: 1 },
      { regionCode: '37020', level: 4 },
    ],
    [
      trip({ id: 'a', endDate: '2026-10-01' }),
      trip({ id: 'b', regionCode: '37020', endDate: '2026-10-01' }),
    ],
  )
  // 자동 3이 손으로 칠한 1보다 크다 — 손으로는 다녀온 여행 아래로 내릴 수 없다.
  assert.equal(map.regions['32030']!.level, 3)
  assert.equal(map.regions['32030']!.manualLevel, 1)
  // 손으로 칠한 4가 자동 3보다 크다 — 자동 반영이 낮추지 않는다.
  assert.equal(map.regions['37020']!.level, 4)
  assert.equal(map.score, 7)
})

test('같은 곳을 여러 번 가면 방문이 쌓이고 단계는 가장 높은 여행을 따른다', () => {
  const map = buildVisitMap(
    CODES,
    [],
    [
      trip({ id: 'old', startDate: '2025-05-01', endDate: '2025-05-01' }),
      trip({ id: 'new', startDate: '2026-10-01', endDate: '2026-10-03' }),
    ],
  )
  const region = map.regions['32030']!
  assert.equal(region.level, 4)
  assert.deepEqual(
    region.trips.map((t) => t.id),
    ['new', 'old'],
  )
})

test('지도에 없는 코드는 버리고 단계별 수를 센다', () => {
  const map = buildVisitMap(
    CODES,
    [
      { regionCode: '99999', level: 4 },
      { regionCode: '11010', level: 2 },
    ],
    [trip({ regionCode: '00000' })],
  )
  assert.equal(map.score, 2)
  assert.deepEqual(map.counts, { 0: 3, 1: 0, 2: 1, 3: 0, 4: 0 })
  assert.equal(map.regions['99999'], undefined)
})

test('단계 값 검사', () => {
  assert.equal(isVisitLevel(0), true)
  assert.equal(isVisitLevel(4), true)
  assert.equal(isVisitLevel(5), false)
  assert.equal(isVisitLevel(1.5), false)
  assert.equal(isVisitLevel('3'), false)
})

const FRAME = { width: 800, height: 1000 }

test('확대 영역은 지도와 같은 비율이고 지도 밖으로 나가지 않는다', () => {
  const box = fitViewBox(
    [
      [10, 20],
      [60, 40],
    ],
    FRAME,
  )
  assert.equal(box.w / box.h, 0.8)
  assert.ok(box.x >= 0 && box.y >= 0)
  assert.ok(box.x + box.w <= FRAME.width && box.y + box.h <= FRAME.height)
  assert.ok(box.w < FRAME.width)
})

test('점이 없거나 지도보다 넓으면 전체를 보여 준다', () => {
  const full = { x: 0, y: 0, w: 800, h: 1000 }
  assert.deepEqual(fitViewBox([], FRAME), full)
  assert.deepEqual(
    fitViewBox(
      [
        [0, 0],
        [800, 1000],
      ],
      FRAME,
    ),
    full,
  )
})
