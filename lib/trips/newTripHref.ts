import type { DestinationTheme } from '@/lib/data/types'

/**
 * 여행지 결과 → 여행방 만들기로 넘어가는 주소. /trips/new가 이 쿼리를 받아 폼을 채운다.
 * 빈 값은 싣지 않는다 — `?theme=`처럼 빈 키가 남으면 폼 쪽에서 «값 있음»으로 오해한다.
 */
export function newTripHref(input: {
  name?: string
  region?: string
  theme?: DestinationTheme
}): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(input)) {
    if (value) params.set(key, value)
  }
  const query = params.toString()
  return query ? `/trips/new?${query}` : '/trips/new'
}
