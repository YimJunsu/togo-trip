import raw from './ldong-map.json' with { type: 'json' }

/**
 * TourAPI 법정동 코드. 2026-11경부터 TourAPI가 옛 지역코드(areaCode/sigunguCode) 조회에
 * 0건을 줘서 이 체계로 옮겼다. 표는 scripts/build-ldong-map.mjs가 만들고 커밋한다 —
 * 런타임 조회를 하지 않는다.
 */
export type LDongArea = {
  /** 시도 코드. 세종은 시도 자체가 `36110`이다. */
  regn: string
  /** 시군구 코드. 세종은 하위 시군구가 없어 null — 시도 단위로 조회한다. */
  signgu: string | null
}

/**
 * 통계청 시군구 코드 → 법정동 구역 목록. 대부분 하나지만, 우리 표가 시 하나로 두는데
 * TourAPI가 구로 쪼갠 곳(부천시·화성시)과 행정구역 개편으로 나뉜 곳(인천 중구·서구)은
 * 여럿이다. 적재가 구역마다 받아 합친다.
 */
export const LDONG_MAP = raw as Record<string, LDongArea[]>

/** 없는 통계청 코드면 null. 공유 URL로 아무 값이나 들어올 수 있다. */
export function getLDongAreas(code: string): LDongArea[] | null {
  return LDONG_MAP[code] ?? null
}
