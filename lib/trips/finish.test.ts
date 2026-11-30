// 개발 기기가 이미 KST라 timeZone 지정을 지워도 통과하던 사고가 있었다 (CLAUDE.md
// 테스트 항목). 한국과 날짜가 갈리는 시간대로 프로세스를 고정한다.
process.env.TZ = 'America/New_York'

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasTripStarted, kstToday, tripPhase } from './finish.ts'

// UTC 시각을 직접 넣어, 한국과 날짜가 갈리는 순간을 본다.
const KST_0830_DEC1 = new Date('2026-11-30T23:30:00Z')
const KST_2330_NOV30 = new Date('2026-11-30T14:30:00Z')

test('한국 날짜로 자른다 — UTC로는 전날인 한국 아침', () => {
  assert.equal(kstToday(KST_0830_DEC1), '2026-12-01')
  assert.equal(kstToday(KST_2330_NOV30), '2026-11-30')
})

test('출발일 당일부터 마무리할 수 있다', () => {
  assert.equal(hasTripStarted('2026-12-01', KST_0830_DEC1), true)
  assert.equal(hasTripStarted('2026-12-01', KST_2330_NOV30), false)
  assert.equal(hasTripStarted('2026-11-20', KST_2330_NOV30), true)
})

test('돌아오는 날이 지나도 마무리 전이면 ongoing', () => {
  const trip = { startDate: '2026-11-01', finishedAt: null }
  assert.equal(tripPhase(trip, KST_2330_NOV30), 'ongoing')
  assert.equal(
    tripPhase({ ...trip, finishedAt: '2026-11-03T10:00:00Z' }, KST_2330_NOV30),
    'finished',
  )
  assert.equal(
    tripPhase({ startDate: '2026-12-24', finishedAt: null }, KST_2330_NOV30),
    'upcoming',
  )
})
