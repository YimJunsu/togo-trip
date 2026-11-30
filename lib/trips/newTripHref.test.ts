import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newTripHref } from './newTripHref.ts'

test('지역·이름·테마를 쿼리로 싣는다', () => {
  const href = newTripHref({
    name: '양양 여행',
    region: '강원 양양',
    theme: 'sea',
  })
  const url = new URL(href, 'https://togo-trip.com')
  assert.equal(url.pathname, '/trips/new')
  assert.equal(url.searchParams.get('name'), '양양 여행')
  assert.equal(url.searchParams.get('region'), '강원 양양')
  assert.equal(url.searchParams.get('theme'), 'sea')
})

test('다트 결과는 시군구 코드를 싣는다', () => {
  const url = new URL(
    newTripHref({ name: '강릉 여행', regionCode: '32030' }),
    'https://togo-trip.com',
  )
  assert.equal(url.searchParams.get('regionCode'), '32030')
})

test('빈 값은 싣지 않는다', () => {
  assert.equal(newTripHref({}), '/trips/new')
  assert.equal(
    newTripHref({ name: '', region: '부산' }),
    '/trips/new?region=%EB%B6%80%EC%82%B0',
  )
})
