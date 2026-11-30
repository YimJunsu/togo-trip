import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resetMockStore } from './store.ts'
import { mockVisitRepo } from './visitRepo.ts'

test('칠하고 고치고 0으로 지운다 — 시군구 하나에 한 줄', async () => {
  resetMockStore()
  await mockVisitRepo.setMark('u1', '32030', 2)
  await mockVisitRepo.setMark('u1', '32030', 4)
  await mockVisitRepo.setMark('u1', '39010', 1)
  assert.deepEqual(
    (await mockVisitRepo.listMine('u1'))
      .map((m) => [m.regionCode, m.level])
      .sort(),
    [
      ['32030', 4],
      ['39010', 1],
    ],
  )

  await mockVisitRepo.setMark('u1', '32030', 0)
  assert.deepEqual(
    (await mockVisitRepo.listMine('u1')).map((m) => m.regionCode),
    ['39010'],
  )
})

test('남의 지도는 보이지 않는다', async () => {
  resetMockStore()
  await mockVisitRepo.setMark('u1', '32030', 3)
  assert.deepEqual(await mockVisitRepo.listMine('u2'), [])
})
