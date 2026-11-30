import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  TRIP_MAX_DAYS,
  TRIP_TEXT_MAX,
  countItemsOutsideRange,
  validateTripInput,
} from './validate.ts'

// 실제 시군구 표 대신 작은 가짜를 넘긴다 — 검증 규칙만 본다.
const resolve = (code: string) => (code === '32080' ? '강원 양양군' : null)
const check = (raw: typeof ok) => validateTripInput(raw, resolve)

const ok = {
  name: '양양 서핑',
  regionCode: '32080',
  startDate: '2026-12-12',
  endDate: '2026-12-14',
  coverTheme: 'sea',
}

test('정상 입력은 오류가 없고 앞뒤 공백을 걷어 낸다', () => {
  const { errors, values } = check({ ...ok, name: '  양양 서핑 ' })
  assert.deepEqual(errors, {})
  assert.equal(values.name, '양양 서핑')
})

test('지역 글자는 코드에서 만든다', () => {
  const { values } = check(ok)
  assert.equal(values.region, '강원 양양군')
  assert.equal(values.regionCode, '32080')
})

test('목록에 없는 코드는 고르지 않은 것과 같다', () => {
  const { errors, values } = check({ ...ok, regionCode: '99999' })
  assert.ok(errors.regionCode)
  assert.equal(values.regionCode, '')
})

test('빈 이름·지역·날짜를 각각 알린다', () => {
  const { errors } = check({
    name: ' ',
    regionCode: '',
    startDate: '',
    endDate: '',
    coverTheme: 'sea',
  })
  assert.deepEqual(Object.keys(errors).sort(), [
    'endDate',
    'name',
    'regionCode',
    'startDate',
  ])
})

test('글자 수 상한을 넘으면 거절한다', () => {
  const long = '가'.repeat(TRIP_TEXT_MAX + 1)
  const { errors } = check({ ...ok, name: long })
  assert.ok(errors.name)
  assert.deepEqual(
    check({ ...ok, name: '가'.repeat(TRIP_TEXT_MAX) }).errors,
    {},
  )
})

test('돌아오는 날이 출발일보다 빠르면 거절한다', () => {
  const { errors } = check({ ...ok, endDate: '2026-12-11' })
  assert.ok(errors.endDate)
})

test(`기간은 ${TRIP_MAX_DAYS}일까지`, () => {
  // 2026-01-01부터 60일째는 03-01, 61일째는 03-02.
  assert.deepEqual(
    check({ ...ok, startDate: '2026-01-01', endDate: '2026-03-01' }).errors,
    {},
  )
  assert.ok(
    check({ ...ok, startDate: '2026-01-01', endDate: '2026-03-02' }).errors
      .endDate,
  )
})

test('형식이 틀린 날짜를 거절한다', () => {
  assert.ok(check({ ...ok, startDate: '20266-01-01' }).errors.startDate)
  assert.ok(check({ ...ok, endDate: 'tomorrow' }).errors.endDate)
})

test('목록에 없는 테마는 sea로 되돌린다', () => {
  assert.equal(check({ ...ok, coverTheme: 'x' }).values.coverTheme, 'sea')
  assert.equal(
    check({ ...ok, coverTheme: 'healing' }).values.coverTheme,
    'healing',
  )
})

test('새 기간 밖으로 밀려나는 일정 수를 센다', () => {
  const days = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-14']
  assert.equal(countItemsOutsideRange(days, '2026-12-12', '2026-12-14'), 0)
  assert.equal(countItemsOutsideRange(days, '2026-12-12', '2026-12-13'), 2)
  assert.equal(countItemsOutsideRange(days, '2026-12-13', '2026-12-20'), 1)
})
