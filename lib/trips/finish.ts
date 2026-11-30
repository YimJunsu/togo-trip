import type { Trip } from '@/lib/data/types'

/**
 * 한국 날짜(YYYY-MM-DD). 서버리스는 UTC로 돌아 자정~09시에 하루 전 날짜가 나온다 —
 * 그 시간에 출발한 여행이 «아직 안 떠남»으로 보이지 않게 Asia/Seoul로 못박는다.
 * DB의 finish_trip이 `now() at time zone 'Asia/Seoul'`로 같은 기준을 쓴다.
 */
export function kstToday(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** 출발일 당일부터 마무리할 수 있다. 다녀오지 않은 곳을 지도에 칠하지 않기 위해서다. */
export function hasTripStarted(startDate: string, now: Date): boolean {
  return kstToday(now) >= startDate
}

export type TripPhase = 'upcoming' | 'ongoing' | 'finished'

/**
 * 여행방 머리의 상태. «ongoing»은 출발했지만 아직 마무리하지 않은 방이다 —
 * 돌아오는 날이 지나도 자동으로 finished가 되지 않는다. 날짜만 보고 칠하면
 * 계획만 세우고 안 간 여행까지 다녀온 곳이 된다.
 */
export function tripPhase(
  trip: Pick<Trip, 'startDate' | 'finishedAt'>,
  now: Date,
): TripPhase {
  if (trip.finishedAt) return 'finished'
  return hasTripStarted(trip.startDate, now) ? 'ongoing' : 'upcoming'
}
