// @ts-check
/**
 * 전량 선적재. Vercel 60초 제한 밖에서 돈다.
 *
 * 실행:
 *   node --env-file=.env.local --experimental-strip-types scripts/bulk-ingest.mjs
 *   node --env-file=.env.local --experimental-strip-types scripts/bulk-ingest.mjs --no-overview
 *   node --env-file=.env.local --experimental-strip-types scripts/bulk-ingest.mjs --budget 500
 *   node --env-file=.env.local --experimental-strip-types scripts/bulk-ingest.mjs --all
 *
 * --all: 미적재뿐 아니라 적재된 지역도 가장 오래 갱신 안 된 순으로 다시 받는다. 법정동
 * 전환(2026-12-18) 직후처럼 전 지역을 한 번에 새로 받아야 할 때 쓴다 — cron은 하루 10곳이라
 * 한 바퀴에 25일 걸린다. 한도(약 950콜)로 하루 130곳 남짓이라 이틀 돌린다. 갱신한 지역은
 * refreshed_at이 오늘로 찍혀 뒤로 가므로, 다음 날 같은 명령이 남은 곳부터 이어 간다.
 *
 * 재실행 안전하다 — 처리된 지역만 ingested_at이 찍히므로 다시 돌리면 안 된
 * 것부터 이어간다. 어디까지 했는지 기억할 필요가 없다.
 */
import { createClient } from '@supabase/supabase-js'
import { ingestRegions, OVERVIEW_LIMIT } from '../lib/tour/ingest.ts'
import ldongMap from '../lib/geo/ldong-map.json' with { type: 'json' }
import { tourClient } from '../lib/tour/client.ts'
import { createIngestDb } from '../lib/tour/ingestDb.ts'

// lib/tour/ingestDeps.ts 는 import하지 않는다 — 그 파일이 @/lib/supabase/admin 을
// 값으로 끌어와서 순수 node가 @/ 별칭을 못 푼다. 쓰기 구현 자체는 ingestDb.ts에
// 한 벌만 두고 클라이언트를 주입한다.

const args = process.argv.slice(2)
const noOverview = args.includes('--no-overview')
const all = args.includes('--all')
// overview 없이 이미 적재된 지역을 다시 쓰면 있던 overview가 null로 덮인다.
if (all && noOverview) {
  console.error('--all과 --no-overview는 함께 쓰지 않는다 — 있던 overview를 지운다.')
  process.exit(1)
}
const budgetIndex = args.indexOf('--budget')
/** TourAPI 개발계정 일일 한도. 넘기지 않도록 콜 수를 세면서 진행한다. */
const budgetArg = budgetIndex >= 0 ? Number(args[budgetIndex + 1]) : 950
// --budget에 값을 안 붙이면 NaN이 되고, slice(0, NaN)이 0개를 잘라 "0개 그룹"을
// 성공처럼 출력한다.
if (!Number.isFinite(budgetArg) || budgetArg <= 0) {
  console.error('--budget 값이 올바르지 않다:', args[budgetIndex + 1])
  process.exit(1)
}
const CALL_BUDGET = budgetArg

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 없다.')
  console.error('--env-file=.env.local 을 붙였는지 확인한다.')
  process.exit(1)
}

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const base = admin.from('regions').select('code')
const { data: pending, error } = all
  ? await base.order('refreshed_at', { nullsFirst: true }).order('priority').order('code')
  : await base.is('ingested_at', null).order('priority').order('code')

if (error) {
  console.error('regions 조회 실패:', error.message)
  process.exit(1)
}

// 조회 구역은 법정동 매핑에서 꺼낸다. regions.tour_* 컬럼은 TourAPI가 더 이상 받지
// 않는 옛 체계다(lib/geo/ldongMap.ts). 매핑에 없는 코드는 건너뛰고 알린다.
/** @type {Record<string, { regn: string, signgu: string | null }[]>} */
const areasByCode = ldongMap
const unmapped = (pending ?? []).filter((r) => !areasByCode[r.code]).map((r) => r.code)
if (unmapped.length > 0) console.warn(`법정동 매핑 없음, 건너뜀: ${unmapped.join(', ')}`)
const targets = (pending ?? [])
  .filter((r) => areasByCode[r.code])
  .map((r) => ({ code: r.code, areas: areasByCode[r.code] }))

if (targets.length === 0) {
  console.log(all ? '대상 지역이 없다.' : '미적재 지역이 없다. 전부 끝났다.')
  process.exit(0)
}

// 구역마다 목록 2콜 + 시군구마다 overview 5콜. --no-overview면 overview를 뺀다.
const callsOf = (t) => t.areas.length * 2 + (noOverview ? 0 : OVERVIEW_LIMIT)
const planned = []
let plannedCalls = 0
for (const t of targets) {
  if (plannedCalls + callsOf(t) > CALL_BUDGET) break
  planned.push(t)
  plannedCalls += callsOf(t)
}

console.log(`${all ? '전체' : '미적재'} 시군구 ${targets.length}개, 예산 ${CALL_BUDGET}콜`)
console.log(`이번 실행: 시군구 ${planned.length}개 / 약 ${plannedCalls}콜`)
if (planned.length < targets.length) {
  console.log(`남는 ${targets.length - planned.length}개는 다음 실행에서 이어간다.`)
}
console.log('')

const db = createIngestDb(admin)

const deps = {
  // overview를 건너뛰면 250개 페이지를 하루에 먼저 살릴 수 있다. 본문은 약 980자로
  // 800자 기준을 넘고, 나머지는 cron 2순위가 채운다.
  client: noOverview ? { ...tourClient, getOverview: async () => null } : tourClient,
  db,
  now: () => Date.now(),
  budgetMs: Number.MAX_SAFE_INTEGER,
}

const startedAt = Date.now()
const result = await ingestRegions(planned, deps)
const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1)

console.log(`완료 ${elapsed}초`)
console.log(`  적재  ${result.processed.length}개 시군구 / ${result.upserted}행`)
console.log(`  0건   ${result.empty.length}개`)
console.log(`  실패  ${result.failures.length}개`)
for (const f of result.failures.slice(0, 10)) {
  console.log(`    ${f.code}: ${f.message}`)
}
if (result.limitExceeded) {
  console.log('')
  console.log('TourAPI 일일 한도를 넘었다. 내일 같은 명령을 다시 돌리면 이어서 간다.')
}
