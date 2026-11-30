'use server'

import { requireUser } from '@/lib/auth/session'
import { visitRepo } from '@/lib/data'
import { findSigungu } from '@/lib/geo/sigungu'
import { isVisitLevel } from '@/lib/visits/levels'

export type VisitMarkResult = { message?: string }

/**
 * 다녀온 곳 지도에서 시군구 하나의 단계를 손으로 정한다. 0이면 손으로 칠한 것을 지운다.
 *
 * 마무리한 여행에서 오는 자동 단계는 여기서 건드리지 않는다 — 화면이 여행방에서 매번
 * 계산하고 큰 쪽을 쓴다(lib/visits/visits.ts). 그래서 자동 단계보다 낮게 저장돼도
 * 지도에는 자동 단계가 보인다. 그 값을 막지 않는 이유: 나중에 그 여행방의 마무리를
 * 취소하면 손으로 정한 단계가 그대로 드러나야 한다.
 */
export async function setVisitMarkAction(
  regionCode: string,
  level: number,
): Promise<VisitMarkResult> {
  const me = await requireUser()

  // 화면을 거치지 않은 호출도 여기서 거른다. DB는 다섯 자리 숫자인지까지만 본다.
  if (!findSigungu(regionCode)) {
    return { message: '지도에 없는 지역입니다.' }
  }
  if (!isVisitLevel(level)) {
    return { message: '단계를 다시 골라 주세요.' }
  }

  try {
    await visitRepo.setMark(me.id, regionCode, level)
    return {}
  } catch {
    return { message: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' }
  }
}
