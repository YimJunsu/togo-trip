import type { DestinationTheme } from '@/lib/data/types'
import { THEME_ORDER } from '@/lib/utils/labels'
import { listTripDays } from '@/lib/utils/days'

/** 이름 상한. 여행권(보딩패스) 한 줄에 들어가는 길이로 잡았다. */
export const TRIP_TEXT_MAX = 30

/**
 * 여행 기간 상한. 없을 때는 «2026-01-01 ~ 2036-01-01»도 통과해 일정 탭이 DAY를
 * 3,650개 그렸다. 국내 여행에 두 달을 넘는 방은 입력 실수로 본다.
 */
export const TRIP_MAX_DAYS = 60

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export type TripInputValues = {
  name: string
  /** 표시용 글자. 코드에서 만든다 — 손으로 적은 글자와 코드가 어긋날 수 없게. */
  region: string
  regionCode: string
  startDate: string
  endDate: string
  coverTheme: DestinationTheme
}

export type TripInputResult = {
  values: TripInputValues
  errors: Record<string, string>
}

/**
 * 시군구 코드 → 표시 글자. 없는 코드면 null. 지도 JSON이 커서 이 파일이 직접
 * import하지 않고 호출부(서버 액션)가 lib/geo/sigungu.ts를 넘긴다 — 이 파일은
 * 클라이언트 폼도 상수를 읽으러 import한다.
 */
export type ResolveRegion = (code: string) => string | null

/**
 * 여행방 만들기·고치기가 같이 쓰는 검증. 규칙을 두 액션에 따로 적으면 반드시
 * 갈라진다 (CONVENTIONS §5).
 */
export function validateTripInput(
  raw: {
    name: string
    regionCode: string
    startDate: string
    endDate: string
    coverTheme: string
  },
  resolveRegion: ResolveRegion,
): TripInputResult {
  const name = raw.name.trim()
  const regionCode = raw.regionCode.trim()
  // 폼 값은 누구나 조작할 수 있다 — 목록에 없는 코드는 고르지 않은 것과 같다.
  const region = regionCode ? resolveRegion(regionCode) : null
  const startDate = raw.startDate.trim()
  const endDate = raw.endDate.trim()
  // 폼 값은 누구나 조작할 수 있다 — 목록에 없는 테마는 'sea'로 되돌린다.
  const coverTheme: DestinationTheme = (
    THEME_ORDER as readonly string[]
  ).includes(raw.coverTheme)
    ? (raw.coverTheme as DestinationTheme)
    : 'sea'

  const errors: Record<string, string> = {}
  if (!name) errors.name = '이름은 있어야 합니다.'
  else if (name.length > TRIP_TEXT_MAX)
    errors.name = `이름은 ${TRIP_TEXT_MAX}자까지입니다.`
  if (!region) errors.regionCode = '어디로 가는지 시군구까지 골라 주세요.'

  const startOk =
    ISO_DATE.test(startDate) && !Number.isNaN(Date.parse(startDate))
  const endOk = ISO_DATE.test(endDate) && !Number.isNaN(Date.parse(endDate))
  if (!startOk) errors.startDate = '출발일을 고르세요.'
  if (!endOk) errors.endDate = '돌아오는 날을 고르세요.'
  if (startOk && endOk) {
    if (endDate < startDate) {
      errors.endDate = '돌아오는 날이 출발일보다 빠릅니다.'
    } else if (listTripDays(startDate, endDate).length > TRIP_MAX_DAYS) {
      errors.endDate = `여행 기간은 ${TRIP_MAX_DAYS}일까지입니다.`
    }
  }

  return {
    values: {
      name,
      region: region ?? '',
      regionCode: region ? regionCode : '',
      startDate,
      endDate,
      coverTheme,
    },
    errors,
  }
}

/**
 * 날짜를 바꿨을 때 새 기간 밖으로 밀려나는 일정 수. 일정 탭은 기간 안의 날만 그리므로,
 * 막지 않으면 그 일정들이 지워지지도 않은 채 화면에서 조용히 사라진다.
 */
export function countItemsOutsideRange(
  itemDays: readonly string[],
  startDate: string,
  endDate: string,
): number {
  const days = new Set(listTripDays(startDate, endDate))
  return itemDays.filter((day) => !days.has(day)).length
}
