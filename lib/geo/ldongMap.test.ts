import { test } from 'node:test'
import assert from 'node:assert/strict'
import korea from '../geo/korea-sigungu.json' with { type: 'json' }
import { LDONG_MAP, getLDongAreas } from './ldongMap.ts'

const REGIONS = (korea as { regions: { code: string; name: string; province: string }[] }).regions

test('시군구 250건이 전부 법정동 구역을 하나 이상 갖는다', () => {
  const missing = REGIONS.filter((r) => (getLDongAreas(r.code)?.length ?? 0) === 0)
  assert.equal(
    missing.length,
    0,
    `매핑 없음 ${missing.length}건: ${missing.map((r) => `${r.province} ${r.name}(${r.code})`).join(', ')}`,
  )
})

test('매핑 개수가 시군구 개수와 같다 — 유령 키가 없다', () => {
  assert.equal(Object.keys(LDONG_MAP).length, REGIONS.length)
})

test('코드는 숫자 문자열이다 — 숫자로 바뀌면 앞자리 0이 사라질 수 있다', () => {
  for (const [code, areas] of Object.entries(LDONG_MAP)) {
    for (const area of areas) {
      assert.match(area.regn, /^\d+$/, `${code}의 regn이 ${area.regn}`)
      if (area.signgu !== null) {
        assert.match(area.signgu, /^\d{3}$/, `${code}의 signgu가 ${area.signgu}`)
      }
    }
  }
})

test('세종만 시군구 코드가 없다 — 시도 단위로 조회한다', () => {
  for (const region of REGIONS) {
    const areas = getLDongAreas(region.code) ?? []
    const nullSigngu = areas.some((a) => a.signgu === null)
    assert.equal(
      nullSigngu,
      region.province === '세종특별자치시',
      `${region.province} ${region.name}`,
    )
  }
})

test('한 시군구 안에서 같은 구역이 두 번 나오지 않는다 — 같은 목록을 두 번 받는다', () => {
  for (const [code, areas] of Object.entries(LDONG_MAP)) {
    const keys = areas.map((a) => `${a.regn}/${a.signgu}`)
    assert.equal(new Set(keys).size, keys.length, `${code}에 중복 구역`)
  }
})

test('없는 코드는 null을 준다', () => {
  assert.equal(getLDongAreas('99999'), null)
})
