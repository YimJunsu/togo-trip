// 이 파일은 ingest.test.ts가 직접 로드한다. @/ 는 타입으로만, 상대 경로는 .ts 확장자로.
// 실 의존성 조립은 ingestDeps.ts에 있다 — 여기서 값으로 끌어오면 pnpm test가 깨진다.
import type { Attraction } from '@/lib/data/types'
import type { LDongArea } from '@/lib/geo/ldongMap'
import type { TourClient } from './client.ts'
import { TourApiError } from './parse.ts'

/** 시군구 하나를 처리하는 데 잡는 예상 시간. 남은 예산이 이보다 적으면 멈춘다. */
export const REGION_BUDGET_MS = 12_000

/** Vercel Hobby의 함수 실행시간 상한(60초대)에서 안전 여유를 뺀 값. */
export const DEFAULT_BUDGET_MS = 45_000

/** overview는 건별 호출이라 비싸다. 관광지 상위 N건만 채운다. */
export const OVERVIEW_LIMIT = 5

export type IngestTarget = {
  code: string
  /**
   * 이 시군구를 이루는 법정동 구역. 대개 하나다. 여럿이면 구역마다 받아 합친다
   * (`lib/geo/ldongMap.ts`). 호출부가 `getLDongAreas`로 채운다 — 매핑을 값으로
   * 여기서 끌어오지 않는 건 테스트가 구역을 손으로 정하기 위해서다.
   */
  areas: LDongArea[]
}

/** 쓰기 경로. 테스트에서 가짜로 갈아끼운다. */
export interface IngestDb {
  upsertAttractions(rows: Attraction[]): Promise<void>
  /**
   * 적재 완료를 찍고 건수를 다시 센다. 건수는 이번 응답이 아니라 **표에 실제로 있는 행**으로
   * 센다 — upsert는 지우지 않으므로 화면은 지난 적재분까지 다 보여 주는데, 예전처럼 이번
   * 응답으로 세면 TourAPI가 덜 준 날 관광지가 멀쩡히 보이는 지역이 0건으로 기록된다.
   * 실제로 2026-11~12월 TourAPI가 areaCode 조회에 0~2건만 주자 12개 지역이 그렇게
   * noindex로 떨어지고 sitemap에서 빠졌다(서치콘솔 «NOINDEX 태그에 의해 제외됨»).
   */
  markIngested(code: string): Promise<void>
  /**
   * 이 시군구 행 중 `keep`에 없는 것을 지운다. upsert는 지우지 않으므로, 이게 없으면
   * TourAPI 목록에서 빠진 장소와 옛 체계의 잔재(통합시 구들이 시 전체 목록을 나눠 갖던
   * 행, 죽은 areaCode 조회가 섞어 준 엉뚱한 지역 행)가 영원히 남는다.
   */
  pruneRegion(code: string, keep: string[]): Promise<void>
  /**
   * TourAPI가 0건을 준 지역. 적재 완료로 표시하지 않되 "확인은 했다"는 흔적은
   * 남겨야 한다 — 안 남기면 이 지역이 큐 맨 앞에 영원히 눌러앉는다.
   */
  markEmpty(code: string, message: string): Promise<void>
}

export type IngestDeps = {
  client: TourClient
  db: IngestDb
  /** 주입 가능한 시계. 테스트가 시간을 손으로 돌린다. */
  now: () => number
  budgetMs?: number
}

/** 예외로 실패한 시군구. 예산이 모자라 건너뛴 지역은 여기 들어가지 않는다. */
export type IngestFailure = { code: string; message: string }

export type IngestResult = {
  processed: string[]
  /** 미처리 지역 전부 — 예외로 실패한 것과 예산이 모자라 건너뛴 것을 함께 담는다. */
  skipped: string[]
  /**
   * TourAPI가 0건을 준 시군구. 실패가 아니라 "그 지역에 데이터가 없음"이다.
   * ingested_at을 찍지 않으므로 큐에 남아 다음에 다시 시도한다 — 찍어 버리면
   * 본문 없는 페이지가 sitemap에 올라가고 큐에서도 사라진다.
   */
  empty: string[]
  /**
   * 실패 사유. 이게 없으면 upsert 컬럼 오타 같은 구조적 버그가 "전 지역 skipped"로만
   * 보여서, 일시적 장애와 구분이 안 된 채 매일 조용히 반복된다.
   */
  failures: IngestFailure[]
  upserted: number
  limitExceeded: boolean
}

/**
 * 시군구 N개를 적재한다. cron과 read-through가 **같은 함수**를 쓴다 —
 * 경로가 둘인데 로직이 둘이면 반드시 갈라진다.
 *
 * 재실행 안전성이 이 설계의 핵심이다. 처리된 시군구만 ingested_at이 찍히므로
 * 타임아웃으로 프로세스가 죽어도 결과는 같다. 그래서 별도 재시도 큐를 두지 않는다.
 */
export async function ingestRegions(
  targets: IngestTarget[],
  deps: IngestDeps,
): Promise<IngestResult> {
  const { client, db, now } = deps
  const budgetMs = deps.budgetMs ?? DEFAULT_BUDGET_MS
  const startedAt = now()

  const processed: string[] = []
  const skipped: string[] = []
  const empty: string[] = []
  const failures: IngestFailure[] = []
  let upserted = 0
  let limitExceeded = false

  for (const [index, target] of targets.entries()) {
    const { code } = target
    if (limitExceeded) {
      skipped.push(code)
      continue
    }

    // 첫 건은 무조건 시도한다 — 예산이 빠듯하다고 아무것도 안 하면 진도가 안 나간다.
    const elapsed = now() - startedAt
    if (index > 0 && budgetMs - elapsed < REGION_BUDGET_MS) {
      skipped.push(code)
      continue
    }

    let rows: Attraction[]
    try {
      rows = await ingestRegion(target, client)

      // 0건이면 적재 완료로 표시하지 않는다. ingested_at을 찍으면 본문 없는
      // 페이지가 sitemap에 올라간다.
      //
      // 다만 "확인은 했다"는 흔적(refreshed_at, attempt_count)은 남긴다. 안 남기면
      // 이 지역이 큐 맨 앞에 영원히 눌러앉아 매일 같은 0건을 다시 받고, 그런
      // 지역이 BATCH만큼 쌓이면 2·3순위가 영영 실행되지 않아 갱신이 통째로 멈춘다.
      if (rows.length === 0) {
        await db.markEmpty(code, 'TourAPI 0건')
        empty.push(code)
        continue
      }

      await db.upsertAttractions(rows)
      // 쓰기가 끝난 시점에 센다. 아래 markIngested가 실패해도 이미 들어간 행은
      // 남아 있으므로, 여기서 세지 않으면 실제보다 적게 보고하게 된다.
      upserted += rows.length

      // 관광지가 한 건도 없는 응답으로는 정리하지 않는다. 옛 areaCode 조회가 죽어 가던
      // 때 응답이 맛집 1~2건뿐이었다 — 그런 응답을 기준으로 지우면 멀쩡한 목록이 날아간다.
      if (rows.some((r) => r.contentTypeId === 12)) {
        await db.pruneRegion(
          code,
          rows.map((r) => r.contentId),
        )
      }
    } catch (error) {
      // 사유를 남기지 않으면 구조적 버그와 일시적 장애가 구분되지 않는다.
      skipped.push(code)
      failures.push({ code, message: error instanceof Error ? error.message : String(error) })
      if (error instanceof TourApiError && error.limitExceeded) {
        limitExceeded = true
      }
      continue
    }

    // 쓰기와 따로 잡는다. upsert는 이미 성공했으므로 upserted를 되돌리지 않는다.
    try {
      await db.markIngested(code)
      processed.push(code)
    } catch (error) {
      skipped.push(code)
      failures.push({ code, message: error instanceof Error ? error.message : String(error) })
    }
  }

  return { processed, skipped, empty, failures, upserted, limitExceeded }
}

/**
 * 시군구 하나의 API 콜: 구역마다 (관광지 목록 1 + 음식점 목록 1) + overview 5.
 * 구역이 여럿이면(부천·화성 등) 목록을 이어 붙인다. 구역 경계에 걸친 장소가 양쪽에
 * 나오면 한 번만 남긴다 — 같은 배치에 같은 키가 두 번 들어가면 upsert가 통째로 거부된다.
 */
async function ingestRegion(target: IngestTarget, client: TourClient): Promise<Attraction[]> {
  const lists = await Promise.all(
    target.areas.map((area) =>
      Promise.all([
        client.listByArea(area, 12, target.code),
        client.listByArea(area, 39, target.code),
      ]),
    ),
  )
  const unique = (rows: Attraction[]) => [
    ...new Map(rows.map((r) => [r.contentId, r] as const)).values(),
  ]
  const spots = unique(lists.flatMap(([s]) => s))
  const restaurants = unique(lists.flatMap(([, r]) => r))

  // overview는 지역 페이지 본문의 재료다. 건별 호출이라 관광지 상위 N건만 채운다.
  const withOverview = await Promise.all(
    spots.slice(0, OVERVIEW_LIMIT).map(async (spot) => ({
      ...spot,
      overview: await client.getOverview(spot.contentId).catch(() => null),
    })),
  )

  return [...withOverview, ...spots.slice(OVERVIEW_LIMIT), ...restaurants]
}
