import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_BUDGET,
  isValidBudget,
  parseBudget,
  summarizeBudget,
} from './budget.ts'

test('예산 100만 원에서 쓴 만큼 차감한다', () => {
  const s = summarizeBudget(1_000_000, [
    { amount: 300_000, category: '숙박' },
    { amount: 52_000, category: '식비' },
    { amount: 18_000, category: '식비' },
  ])
  assert.equal(s.spent, 370_000)
  assert.equal(s.remaining, 630_000)
  assert.equal(s.ratio, 0.37)
  assert.equal(s.isOver, false)
})

test('넘으면 남은 돈이 음수이고 isOver', () => {
  const s = summarizeBudget(100_000, [{ amount: 130_000, category: '숙박' }])
  assert.equal(s.remaining, -30_000)
  assert.equal(s.isOver, true)
  assert.equal(s.ratio, 1.3)
})

test('딱 맞게 쓰면 넘은 게 아니다', () => {
  const s = summarizeBudget(100_000, [{ amount: 100_000, category: '숙박' }])
  assert.equal(s.isOver, false)
  assert.equal(s.remaining, 0)
})

test('카테고리별 합계는 많이 쓴 순, 같으면 이름순', () => {
  const { byCategory } = summarizeBudget(1_000_000, [
    { amount: 10_000, category: '카페' },
    { amount: 40_000, category: '교통' },
    { amount: 30_000, category: '식비' },
    { amount: 10_000, category: '간식' },
    { amount: 10_000, category: '식비' },
  ])
  assert.deepEqual(
    byCategory.map((c) => [c.category, c.amount]),
    [
      ['교통', 40_000],
      ['식비', 40_000],
      ['간식', 10_000],
      ['카페', 10_000],
    ],
  )
  assert.equal(byCategory[0]!.share, 0.4)
})

test('지출이 없으면 0원, 비율 0', () => {
  const s = summarizeBudget(500_000, [])
  assert.equal(s.spent, 0)
  assert.equal(s.ratio, 0)
  assert.deepEqual(s.byCategory, [])
})

test('예산 입력: 쉼표·원 허용, 비우면 예산 없음', () => {
  assert.deepEqual(parseBudget('1,000,000원'), { ok: true, budget: 1_000_000 })
  assert.deepEqual(parseBudget('  '), { ok: true, budget: null })
})

test('예산은 지출 한 건 상한(1억)보다 크게 받고 10억에서 막는다', () => {
  assert.deepEqual(parseBudget('300000000'), { ok: true, budget: 300_000_000 })
  assert.deepEqual(parseBudget(String(MAX_BUDGET)), {
    ok: true,
    budget: MAX_BUDGET,
  })
  assert.equal(parseBudget(String(MAX_BUDGET + 1)).ok, false)
})

test('0원·소수점·글자는 거절한다', () => {
  assert.equal(parseBudget('0').ok, false)
  assert.equal(parseBudget('1000.5').ok, false)
  assert.equal(parseBudget('백만원').ok, false)
})

test('서버 경계 검사', () => {
  assert.equal(isValidBudget(null), true)
  assert.equal(isValidBudget(1), true)
  assert.equal(isValidBudget(0), false)
  assert.equal(isValidBudget(1.5), false)
  assert.equal(isValidBudget(MAX_BUDGET + 1), false)
})
