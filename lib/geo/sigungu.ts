import { PROVINCE_TO_REGION } from '@/lib/utils/labels'
import { koreaMap } from './koreaMap'

/**
 * 시군구 목록과 이름표. 여행방의 지역 선택과 다녀온 곳 지도가 같은 코드를 쓰게 하는
 * 자리다. 원본은 korea-sigungu.json(다트 지도와 같은 파일)이라 두 화면의 코드가 어긋날
 * 수 없다.
 *
 * 지도 path까지 들어 있는 큰 JSON을 읽으므로 **서버에서만 import한다.** 클라이언트
 * 컴포넌트에는 `SIGUNGU_OPTIONS`를 서버 컴포넌트가 prop으로 넘긴다.
 */
export type SigunguOption = {
  /** 통계청 5자리. 앞 두 자리가 시도. */
  code: string
  name: string
  /** 시도 정식 명칭(서울특별시, 강원특별자치도 …). */
  province: string
}

export const SIGUNGU_OPTIONS: readonly SigunguOption[] = koreaMap.regions.map(
  ({ code, name, province }) => ({ code, name, province }),
)

const BY_CODE = new Map(SIGUNGU_OPTIONS.map((option) => [option.code, option]))

export function findSigungu(code: string): SigunguOption | null {
  return BY_CODE.get(code) ?? null
}

/**
 * 여행권·목록에 찍히는 지역 글자. «강원 강릉시», «경기 수원시 장안구».
 * 시군구 이름이 시도 약칭으로 시작하면(«제주시», «세종시») 약칭을 겹쳐 쓰지 않는다.
 */
export function sigunguLabel(option: SigunguOption): string {
  const short = PROVINCE_TO_REGION[option.province] ?? option.province
  return option.name.startsWith(short) ? option.name : `${short} ${option.name}`
}

/** «강릉시» → «강릉». 한 글자만 남으면(«중구» → «중») 너무 흔해 추정에 쓰지 않는다. */
function stem(name: string): string | null {
  const stripped = name.replace(/(시|군|구)$/, '')
  return stripped.length >= 2 ? stripped : null
}

/**
 * 코드가 생기기 전에 만든 방의 지역 글자(«강원 강릉», «부산 해운대»)로 시군구를 짐작한다.
 * 확실할 때만 답한다 — 틀린 곳을 미리 골라 두면 방장이 모르고 저장해 엉뚱한 곳이
 * 지도에 칠해진다. 못 고르면 null이고, 방장이 직접 고른다.
 *
 * 마이그레이션 0012의 백필과 같은 규칙(이름에서 시·군·구를 뗀 두 글자 이상이 들어 있는
 * 시군구가 하나뿐일 때)이고, 여기서는 여럿이 걸리면 시도 약칭으로 한 번 더 좁힌다
 * («강원 고성» → 강원 고성군, «고성»만 있으면 null).
 */
export function guessSigunguCode(text: string): string | null {
  const hits = SIGUNGU_OPTIONS.filter((option) => {
    const s = stem(option.name)
    return s !== null && text.includes(s)
  })
  if (hits.length === 1) return hits[0]!.code
  if (hits.length === 0) return null

  const narrowed = hits.filter((option) => {
    const short = PROVINCE_TO_REGION[option.province]
    return short !== undefined && text.includes(short)
  })
  return narrowed.length === 1 ? narrowed[0]!.code : null
}
