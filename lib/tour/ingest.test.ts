import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Attraction } from '@/lib/data/types'
import type { LDongArea } from '@/lib/geo/ldongMap'
import { TourApiError } from './parse.ts'
import {
  REGION_BUDGET_MS,
  OVERVIEW_LIMIT,
  ingestRegions,
  type IngestDb,
  type IngestDeps,
} from './ingest.ts'

const area = (regn: string, signgu: string | null): LDongArea => ({ regn, signgu })

const TARGETS = [
  { code: '42150', areas: [area('51', '150')] },
  { code: '42210', areas: [area('51', '210')] },
  { code: '42230', areas: [area('51', '230')] },
]

function attraction(id: string, type: 12 | 39, regionCode: string): Attraction {
  return {
    contentId: id,
    contentTypeId: type,
    regionCode,
    title: `스팟 ${id}`,
    addr: null,
    coords: null,
    imageUrl: null,
    overview: null,
  }
}

/** 호출 기록을 남기는 가짜 DB. */
function fakeDb() {
  const upserted: Attraction[] = []
  const marked: string[] = []
  const emptied: { code: string; message: string }[] = []
  const pruned: { code: string; keep: string[] }[] = []
  const db: IngestDb = {
    async pruneRegion(code, keep) {
      pruned.push({ code, keep })
    },
    async upsertAttractions(rows) {
      upserted.push(...rows)
    },
    async markIngested(code) {
      marked.push(code)
    },
    async markEmpty(code, message) {
      emptied.push({ code, message })
    },
  }
  return { db, upserted, marked, emptied, pruned }
}

/** 시각을 손으로 돌리는 시계. 시군구를 하나 끝낼 때마다 step만큼 흐른다. */
function fakeClock(step: number) {
  let t = 0
  return {
    now: () => t,
    tick: () => {
      t += step
    },
  }
}

function deps(
  overrides: Partial<IngestDeps> & { onRegion?: () => void },
): IngestDeps {
  const { db } = fakeDb()
  return {
    client: {
      async listByArea(_area, type, regionCode) {
        overrides.onRegion?.()
        return [attraction(`${regionCode}-${type}`, type, regionCode)]
      },
      async getOverview() {
        return '설명'
      },
    },
    db,
    now: () => 0,
    ...overrides,
  }
}

test('대상 시군구를 전부 처리한다', async () => {
  const { db, upserted, marked } = fakeDb()
  const result = await ingestRegions(TARGETS, {
    ...deps({}),
    db,
  })

  assert.deepEqual(result.processed, ['42150', '42210', '42230'])
  assert.deepEqual(result.skipped, [])
  // 시군구마다 관광지 1 + 음식점 1
  assert.equal(upserted.length, 6)
  assert.equal(result.upserted, 6)
  assert.equal(marked.length, 3)
})

test('관광지에만 overview를 채운다 — 음식점은 detailCommon을 부르지 않는다', async () => {
  const { db, upserted } = fakeDb()
  let overviewCalls = 0
  await ingestRegions([TARGETS[0]], {
    ...deps({}),
    db,
    client: {
      async listByArea(_area, type, regionCode) {
        return [attraction(`${regionCode}-${type}`, type, regionCode)]
      },
      async getOverview() {
        overviewCalls += 1
        return '조선 왕조 제일의 법궁.'
      },
    },
  })

  assert.equal(overviewCalls, 1)
  assert.equal(
    upserted.find((a) => a.contentTypeId === 12)?.overview,
    '조선 왕조 제일의 법궁.',
  )
  assert.equal(upserted.find((a) => a.contentTypeId === 39)?.overview, null)
})

test('overview는 상위 OVERVIEW_LIMIT건까지만 부른다 — 건별 API 콜이라 비용이 직결된다', async () => {
  const { db } = fakeDb()
  let overviewCalls = 0
  await ingestRegions([TARGETS[0]], {
    ...deps({}),
    db,
    client: {
      async listByArea(_area, type, regionCode) {
        // 관광지 8건. slice(0, OVERVIEW_LIMIT)이 사라지면 8번 부르게 된다.
        return type === 12
          ? Array.from({ length: 8 }, (_, i) =>
              attraction(`${regionCode}-12-${i}`, 12, regionCode),
            )
          : []
      },
      async getOverview() {
        overviewCalls += 1
        return '설명'
      },
    },
  })

  assert.equal(overviewCalls, OVERVIEW_LIMIT)
})

test('실패한 지역은 사유를 남긴다 — 구조적 버그와 일시적 장애를 구분해야 한다', async () => {
  const { db } = fakeDb()
  const result = await ingestRegions(TARGETS, {
    ...deps({}),
    db,
    client: {
      async listByArea(_area, type, regionCode) {
        if (regionCode === '42210')
          throw new Error('column "titel" does not exist')
        return [attraction(`${regionCode}-${type}`, type, regionCode)]
      },
      async getOverview() {
        return null
      },
    },
  })

  assert.deepEqual(result.failures, [
    { code: '42210', message: 'column "titel" does not exist' },
  ])
})

test('예산이 모자라 건너뛴 지역은 실패가 아니다', async () => {
  const { db } = fakeDb()
  const clock = fakeClock(REGION_BUDGET_MS)
  const result = await ingestRegions(TARGETS, {
    ...deps({ onRegion: () => clock.tick() }),
    db,
    now: clock.now,
    budgetMs: REGION_BUDGET_MS,
  })

  assert.ok(result.skipped.length > 0, '건너뛴 지역이 없다')
  assert.deepEqual(
    result.failures,
    [],
    '예산 초과는 failures에 들어가면 안 된다',
  )
})

test('시간 예산을 넘으면 남은 지역을 미처리로 남긴다', async () => {
  const { db, marked } = fakeDb()
  // 시군구 하나에 예산의 절반이 든다 → 두 번째까지 하면 남은 예산이 한 건치보다 적다.
  const clock = fakeClock(REGION_BUDGET_MS)
  const result = await ingestRegions(TARGETS, {
    ...deps({ onRegion: () => clock.tick() }),
    db,
    now: clock.now,
    budgetMs: REGION_BUDGET_MS * 2,
  })

  assert.ok(result.processed.length < TARGETS.length, '전부 처리해 버렸다')
  assert.deepEqual(
    [...result.processed, ...result.skipped].sort(),
    TARGETS.map((t) => t.code).sort(),
    '처리 + 미처리가 대상 전체와 같아야 한다',
  )
  // 미처리 지역은 markIngested를 부르지 않는다 — 그래야 다음 실행이 다시 집는다.
  assert.equal(marked.length, result.processed.length)
})

test('한 시군구가 실패해도 나머지는 계속 처리한다', async () => {
  const { db, marked } = fakeDb()
  const result = await ingestRegions(TARGETS, {
    ...deps({}),
    db,
    client: {
      async listByArea(_area, type, regionCode) {
        if (regionCode === '42210') throw new TourApiError('일시 오류', '0001')
        return [attraction(`${regionCode}-${type}`, type, regionCode)]
      },
      async getOverview() {
        return null
      },
    },
  })

  assert.deepEqual(result.processed, ['42150', '42230'])
  assert.deepEqual(result.skipped, ['42210'])
  assert.equal(marked.length, 2)
})

test('한도 초과는 즉시 중단한다 — 재시도해도 소용없는 오류다', async () => {
  const { db } = fakeDb()
  const result = await ingestRegions(TARGETS, {
    ...deps({}),
    db,
    client: {
      async listByArea() {
        throw new TourApiError('한도 초과', '22', true)
      },
      async getOverview() {
        return null
      },
    },
  })

  assert.equal(result.limitExceeded, true)
  assert.deepEqual(result.processed, [])
  assert.deepEqual(result.skipped, ['42150', '42210', '42230'])
})

test('대상이 없으면 아무것도 하지 않는다', async () => {
  const { db, upserted } = fakeDb()
  const result = await ingestRegions([], { ...deps({}), db })

  assert.deepEqual(result.processed, [])
  assert.equal(upserted.length, 0)
})

test('구역이 여럿인 시군구는 구역마다 받아 한 시군구로 합친다', async () => {
  const { db, upserted, marked } = fakeDb()
  const asked: string[] = []
  const result = await ingestRegions(
    // 화성시: 법정동 체계는 구로 쪼개 주고, 상위 시 코드는 0건이거나 일부만 준다.
    [{ code: '31240', areas: [area('41', '591'), area('41', '597')] }],
    {
      ...deps({}),
      db,
      client: {
        async listByArea(a, type, regionCode) {
          asked.push(`${a.signgu}/${type}`)
          return [attraction(`${a.signgu}-${type}`, type, regionCode)]
        },
        async getOverview() {
          return null
        },
      },
    },
  )

  assert.deepEqual(asked.sort(), ['591/12', '591/39', '597/12', '597/39'])
  assert.deepEqual(result.processed, ['31240'])
  // 두 구역 × (관광지 1 + 맛집 1) = 4행, 전부 이 시군구 코드로.
  assert.equal(upserted.length, 4)
  assert.deepEqual([...new Set(upserted.map((r) => r.regionCode))], ['31240'])
  assert.deepEqual(marked, ['31240'])
})

test('구역 경계에 걸친 장소는 한 번만 넣는다 — 같은 키가 두 번이면 upsert가 배치째 거부된다', async () => {
  const { db, upserted } = fakeDb()
  await ingestRegions(
    [{ code: '23010', areas: [area('28', '125'), area('28', '155')] }],
    {
      ...deps({}),
      db,
      client: {
        async listByArea(_a, type, regionCode) {
          // 두 구역이 같은 장소를 함께 준다.
          return [attraction(`shared-${type}`, type, regionCode)]
        },
        async getOverview() {
          return null
        },
      },
    },
  )

  assert.deepEqual(upserted.map((r) => r.contentId).sort(), ['shared-12', 'shared-39'])
})

test('markIngested가 실패한 시군구만 미처리로 남고 나머지는 처리된다', async () => {
  const upserted: Attraction[] = []
  const marked: string[] = []
  const db: IngestDb = {
    async upsertAttractions(rows) {
      upserted.push(...rows)
    },
    async markIngested(code) {
      if (code === '42210') throw new Error('regions 갱신 실패(42210)')
      marked.push(code)
    },
    async markEmpty() {},
    async pruneRegion() {},
  }

  const result = await ingestRegions(TARGETS, { ...deps({}), db })

  assert.deepEqual(result.processed, ['42150', '42230'])
  assert.deepEqual(result.skipped, ['42210'])
  assert.deepEqual(marked, ['42150', '42230'])
  assert.deepEqual(result.failures, [{ code: '42210', message: 'regions 갱신 실패(42210)' }])

  // 같은 코드가 양쪽에 들어가면 이력이 거짓말을 한다.
  const both = result.processed.filter((c) => result.skipped.includes(c))
  assert.deepEqual(both, [], 'processed와 skipped에 같은 코드가 있다')

  // upsert는 이미 성공했다. markIngested 실패로 건수를 깎으면 실제보다 적게 보고된다.
  assert.equal(result.upserted, upserted.length)
})

test('TourAPI가 0건을 주면 적재 완료로 표시하지 않는다', async () => {
  const { db, marked, upserted } = fakeDb()
  const result = await ingestRegions([TARGETS[0]], {
    ...deps({}),
    db,
    client: {
      async listByArea() {
        return []
      },
      async getOverview() {
        return null
      },
    },
  })

  // 표시하면 빈 페이지가 sitemap에 올라가고 큐에서도 사라진다.
  assert.equal(marked.length, 0)
  assert.equal(upserted.length, 0)
  assert.deepEqual(result.empty, ['42150'])
  assert.deepEqual(result.processed, [])
  // 실패는 아니다 — 예외가 난 게 아니라 그 지역에 데이터가 없을 뿐이다.
  assert.deepEqual(result.failures, [])
})

test('0건이 아니면 empty에 들어가지 않는다', async () => {
  const { db } = fakeDb()
  const result = await ingestRegions([TARGETS[0]], { ...deps({}), db })

  assert.deepEqual(result.empty, [])
  assert.deepEqual(result.processed, ['42150'])
})

test('0건 지역은 확인 흔적을 남긴다 — 안 남기면 큐 맨 앞에 영원히 눌러앉는다', async () => {
  const { db, marked, emptied } = fakeDb()
  const result = await ingestRegions([TARGETS[0]], {
    ...deps({}),
    db,
    client: {
      async listByArea() {
        return []
      },
      async getOverview() {
        return null
      },
    },
  })

  // 적재 완료로 표시하지는 않는다 — 본문 없는 페이지가 sitemap에 올라가면 안 된다.
  assert.equal(marked.length, 0)
  assert.deepEqual(result.empty, ['42150'])
  // 하지만 확인했다는 흔적은 남겨야 다음 실행에서 큐 맨 앞을 다시 차지하지 않는다.
  assert.deepEqual(emptied, [{ code: '42150', message: 'TourAPI 0건' }])
  // 실패는 아니다. 예외가 난 게 아니라 그 지역에 데이터가 없을 뿐이다.
  assert.deepEqual(result.failures, [])
})

test('정상 응답이면 이번에 받은 장소만 남기고 나머지를 정리한다', async () => {
  const { db, pruned } = fakeDb()
  await ingestRegions([TARGETS[0]], { ...deps({}), db })

  assert.deepEqual(pruned, [{ code: '42150', keep: ['42150-12', '42150-39'] }])
})

test('관광지가 0건인 응답으로는 정리하지 않는다 — 덜 준 날 멀쩡한 목록이 지워진다', async () => {
  const { db, pruned, upserted } = fakeDb()
  await ingestRegions([TARGETS[0]], {
    ...deps({}),
    db,
    client: {
      async listByArea(_a, type, regionCode) {
        return type === 39 ? [attraction(`${regionCode}-39`, 39, regionCode)] : []
      },
      async getOverview() {
        return null
      },
    },
  })

  assert.equal(upserted.length, 1)
  assert.deepEqual(pruned, [])
})
