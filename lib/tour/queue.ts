import type { SupabaseClient } from '@supabase/supabase-js'
import { getLDongAreas, type LDongArea } from '@/lib/geo/ldongMap'
import { OVERVIEW_LIMIT } from './ingest.ts'

/**
 * 이 횟수를 넘게 실패한 지역은 같은 순위 안에서 뒤로 민다.
 * 지우지는 않는다 — 원인이 TourAPI 일시 장애일 수 있고, 관리자 페이지에서
 * 사유를 볼 수 있어야 한다.
 */
export const MAX_ATTEMPTS = 3

export type QueueReason = 'pending' | 'overview' | 'refresh'

export type QueueTarget = {
  code: string
  areas: LDongArea[]
  /** 이 지역이 뽑힌 이유. 응답에 담아 큐가 의도대로 도는지 눈으로 볼 수 있게 한다. */
  reason: QueueReason
}

type RegionRow = { code: string }

// regions.tour_area_code/tour_sigungu_code는 읽지 않는다 — TourAPI가 더 이상 받지 않는
// 옛 체계다. 조회 구역은 커밋된 법정동 매핑에서 꺼낸다.
const SELECT = 'code'

/**
 * cron이 처리할 대상을 우선순위대로 고른다.
 *
 *   1순위  미적재            선적재 누락·실패분. 평소엔 비어 있다
 *   2순위  overview 부족     지역 페이지 본문 보강
 *   3순위  가장 오래된 갱신   항상 있으므로 일감이 마르지 않는다
 *
 * 3순위가 무한히 공급되는 것이 핵심이다. 적재가 끝나도 cron이 놀지 않고,
 * 그 쓰기가 Supabase 무료 플랜의 정지를 막는다.
 */
export async function selectQueue(
  admin: SupabaseClient,
  limit: number,
): Promise<QueueTarget[]> {
  const picked: QueueTarget[] = []
  const seen = new Set<string>()

  const take = (rows: RegionRow[] | null, reason: QueueReason) => {
    for (const row of rows ?? []) {
      if (picked.length >= limit) return
      if (seen.has(row.code)) continue
      seen.add(row.code)
      // 매핑에 없는 코드는 regions와 korea-sigungu.json이 어긋났다는 뜻이다. 넘기면
      // 빈 구역으로 0건을 받아 markEmpty가 실패를 «데이터 없음»으로 둔갑시킨다.
      const areas = getLDongAreas(row.code)
      if (!areas) continue
      picked.push({ code: row.code, areas, reason })
    }
  }

  // 1순위: 한 번도 적재되지 않은 지역. 실패가 적은 것부터 집는다.
  const pending = await admin
    .from('regions')
    .select(SELECT)
    .is('ingested_at', null)
    .order('attempt_count')
    .order('priority')
    .order('code')
    .limit(limit)
  if (pending.error) throw new Error(`큐 조회 실패(pending): ${pending.error.message}`)
  take(pending.data, 'pending')
  if (picked.length >= limit) return picked

  // 2순위: 적재는 됐지만 overview가 부족한 지역. 본문 길이가 여기 달려 있다.
  // overview_count는 markIngested가 채워 둔 값이라 조인 없이 바로 본다.
  const thin = await admin
    .from('regions')
    .select(SELECT)
    .not('ingested_at', 'is', null)
    .lt('overview_count', OVERVIEW_LIMIT)
    // 실패가 잦은 지역은 배제하지 않고 뒤로 민다. 배제하면 3연속 실패한 지역이
    // 영영 큐에서 사라져 수동 SQL 없이는 돌아오지 못한다.
    .order('attempt_count')
    .order('priority')
    .order('code')
    .limit(limit)
  if (thin.error) throw new Error(`큐 조회 실패(overview): ${thin.error.message}`)
  take(thin.data, 'overview')
  if (picked.length >= limit) return picked

  // 3순위: 가장 오래 안 건드린 지역부터 갱신. 실패가 잦은 지역은 뒤로 민다.
  const stale = await admin
    .from('regions')
    .select(SELECT)
    .not('ingested_at', 'is', null)
    // 여기서도 배제가 아니라 후순위. TourAPI가 사흘 죽으면 같은 지역이 세 번
    // 연속으로 뽑혀 임계를 넘는데, 그 지역을 영구 제외해 버리면 안 된다.
    .order('attempt_count')
    .order('refreshed_at', { nullsFirst: true })
    .order('priority')
    .limit(limit)
  if (stale.error) throw new Error(`큐 조회 실패(refresh): ${stale.error.message}`)
  take(stale.data, 'refresh')

  return picked
}
