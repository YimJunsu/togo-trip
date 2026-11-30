import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SIGUNGU_OPTIONS,
  findSigungu,
  guessSigunguCode,
  sigunguLabel,
} from './sigungu.ts'

test('시군구 250곳, 코드는 5자리이고 겹치지 않는다', () => {
  assert.equal(SIGUNGU_OPTIONS.length, 250)
  assert.ok(SIGUNGU_OPTIONS.every((o) => /^\d{5}$/.test(o.code)))
  assert.equal(new Set(SIGUNGU_OPTIONS.map((o) => o.code)).size, 250)
})

test('이름표는 시도 약칭 + 시군구, 약칭이 겹치면 한 번만', () => {
  assert.equal(sigunguLabel(findSigungu('32030')!), '강원 강릉시')
  assert.equal(sigunguLabel(findSigungu('39010')!), '제주시')
  assert.equal(sigunguLabel(findSigungu('29010')!), '세종시')
})

test('없는 코드는 null', () => {
  assert.equal(findSigungu('99999'), null)
})

test('옛 지역 글자에서 시군구를 짐작한다', () => {
  assert.equal(guessSigunguCode('강원 강릉'), '32030')
  assert.equal(guessSigunguCode('부산 해운대'), findCode('해운대구'))
  assert.equal(guessSigunguCode('제주 제주 성산일출봉'), '39010')
})

test('여럿이 걸리면 시도 약칭으로 좁히고, 그래도 모르면 null', () => {
  assert.equal(guessSigunguCode('고성'), null)
  const gangwonGoseong = SIGUNGU_OPTIONS.find(
    (o) => o.name === '고성군' && o.province.startsWith('강원'),
  )!
  assert.equal(guessSigunguCode('강원 고성'), gangwonGoseong.code)
})

test('한 글자 이름(중구·동구)이나 동네 이름만으로는 짐작하지 않는다', () => {
  assert.equal(guessSigunguCode('서울 중구'), null)
  assert.equal(guessSigunguCode('서울 성수동'), null)
})

function findCode(name: string): string {
  const hits = SIGUNGU_OPTIONS.filter((o) => o.name === name)
  assert.equal(hits.length, 1)
  return hits[0]!.code
}
