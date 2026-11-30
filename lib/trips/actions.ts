'use server'

import { redirect } from 'next/navigation'
import { requireHost, requireUser } from '@/lib/auth/session'
import {
  InvalidInviteCodeError,
  TripAlreadySettledError,
  TripNotStartedError,
  itineraryRepo,
  tripRepo,
} from '@/lib/data'
import type { Member, Trip } from '@/lib/data/types'
import { parseBudget } from '@/lib/budget/budget'
import { findSigungu, sigunguLabel } from '@/lib/geo/sigungu'
import { countItemsOutsideRange, validateTripInput } from '@/lib/trips/validate'

export type TripFormState = {
  errors?: Record<string, string>
  message?: string
  /**
   * 검증에 걸렸을 때 사용자가 넣은 값. React 19는 폼 액션이 끝나면 폼을 리셋해
   * 이게 없으면 날짜 하나 빠뜨렸다고 이름·지역까지 지워졌다.
   */
  values?: Record<string, string>
}

export type JoinFormState = { message?: string; trip?: Trip }

function field(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value : ''
}

function resolveRegion(code: string): string | null {
  const option = findSigungu(code)
  return option ? sigunguLabel(option) : null
}

function readTripForm(formData: FormData) {
  return validateTripInput(
    {
      name: field(formData, 'name'),
      regionCode: field(formData, 'regionCode'),
      startDate: field(formData, 'startDate'),
      endDate: field(formData, 'endDate'),
      coverTheme: field(formData, 'coverTheme'),
    },
    resolveRegion,
  )
}

export async function createTripAction(
  _prev: TripFormState,
  formData: FormData,
): Promise<TripFormState> {
  const user = await requireUser()

  const { values, errors } = readTripForm(formData)
  if (Object.keys(errors).length > 0) return { errors, values }

  const trip = await tripRepo.create(user.id, user.name, values)
  redirect(`/trips/${trip.id}`)
}

/**
 * 여행 정보 고치기. 방장만, 확정 전에만 (DB 정책과 같은 규칙).
 * useActionState에 tripId를 bind해서 쓴다 — 폼 hidden 값으로 받으면 다른 방 id로
 * 바꿔 보낼 수 있고, 그래도 requireHost가 막지만 경계를 하나 덜 믿게 된다.
 */
export async function updateTripAction(
  tripId: string,
  _prev: TripFormState,
  formData: FormData,
): Promise<TripFormState> {
  await requireHost(tripId)

  const { values, errors } = readTripForm(formData)
  if (Object.keys(errors).length > 0) return { errors, values }

  // 일정 탭은 기간 안의 날만 그린다. 기간을 줄여 일정이 밖으로 밀려나면 지워지지도
  // 않은 채 화면에서만 사라진다 — 먼저 옮기거나 지우라고 돌려보낸다.
  const items = await itineraryRepo.listByTrip(tripId)
  const outside = countItemsOutsideRange(
    items.map((item) => item.day),
    values.startDate,
    values.endDate,
  )
  if (outside > 0) {
    return {
      values,
      errors: {
        endDate: `새 기간 밖에 일정 ${outside}개가 있습니다. 일정 탭에서 먼저 지워 주세요.`,
      },
    }
  }

  try {
    await tripRepo.update(tripId, values)
  } catch (error) {
    if (error instanceof TripAlreadySettledError) {
      return { values, message: '정산이 확정된 방은 고칠 수 없습니다.' }
    }
    throw error
  }
  redirect(`/trips/${tripId}`)
}

export type BudgetFormState = { message?: string; budget?: number | null }

/**
 * 예산 정하기·지우기. 방장만. 빈 칸으로 저장하면 예산을 지운다.
 * 입력 규칙은 화면과 같은 parseBudget이다 (CONVENTIONS §5).
 */
export async function setBudgetAction(
  tripId: string,
  input: string,
): Promise<BudgetFormState> {
  await requireHost(tripId)
  const parsed = parseBudget(input)
  if (!parsed.ok) return { message: parsed.message }
  try {
    const trip = await tripRepo.setBudget(tripId, parsed.budget)
    return { budget: trip.budget }
  } catch (error) {
    if (error instanceof TripAlreadySettledError) {
      return { message: '정산이 확정된 방은 예산을 바꿀 수 없습니다.' }
    }
    throw error
  }
}

export type FinishResult = { trip?: Trip; message?: string }

/**
 * 여행 마무리. 방장만. 다녀온 곳 지도가 이 표시를 보고 칠한다.
 * 출발 전이면 거절한다 — 버튼은 출발일부터 보이지만, 날짜가 바뀌는 순간 열어 둔 화면이나
 * 직접 호출은 그 게이트를 거치지 않는다 (CONVENTIONS §5).
 */
export async function finishTripAction(tripId: string): Promise<FinishResult> {
  await requireHost(tripId)
  try {
    return { trip: await tripRepo.finish(tripId) }
  } catch (error) {
    if (error instanceof TripNotStartedError) return { message: error.message }
    throw error
  }
}

/** 마무리 취소. 방장만. 정산이 확정된 방은 확정부터 풀어야 한다. */
export async function unfinishTripAction(
  tripId: string,
): Promise<FinishResult> {
  await requireHost(tripId)
  try {
    return { trip: await tripRepo.unfinish(tripId) }
  } catch (error) {
    if (error instanceof TripAlreadySettledError) {
      return { message: '정산이 확정된 여행은 정산을 먼저 취소해야 합니다.' }
    }
    throw error
  }
}

/**
 * 참여는 redirect하지 않고 Trip을 돌려준다.
 * 폼이 보딩패스에 BOARDED 도장을 찍어 보여주는 연출을 유지하기 위해서다.
 * 인증은 여기 requireUser()가 이미 걸었으므로 그대로다.
 */
export async function joinTripAction(
  _prev: JoinFormState,
  formData: FormData,
): Promise<JoinFormState> {
  const user = await requireUser()

  try {
    const trip = await tripRepo.joinByCode(
      user.id,
      user.name,
      field(formData, 'code'),
    )
    return { trip }
  } catch (error) {
    if (error instanceof InvalidInviteCodeError) {
      return { message: '그런 코드는 없습니다. 방장에게 다시 물어보세요.' }
    }
    if (error instanceof TripAlreadySettledError) {
      return { message: '이미 정산이 끝난 여행방입니다.' }
    }
    throw error
  }
}

/** 운전자 지정. 방장만. 여러 명일 수 있다 — 장거리 여행은 교대 운전이 흔하다. */
export async function setDriverAction(
  tripId: string,
  userId: string,
  isDriver: boolean,
): Promise<Member[]> {
  await requireHost(tripId)
  return tripRepo.setDriver(tripId, userId, isDriver)
}

/** 할인율 조정. 방장만. rate는 0 ~ 0.5. 검증은 repo가 한 번 더 한다. */
export async function setDiscountRateAction(
  tripId: string,
  rate: number,
): Promise<Trip> {
  await requireHost(tripId)
  return tripRepo.setDiscountRate(tripId, rate)
}

/*
 * 나가기와 내보내기는 repo에서 같은 메서드지만 액션은 둘로 나눈다.
 * 하나로 합쳐 userId 유무로 분기하면 requireUser냐 requireHost냐가 런타임 값에
 * 달리게 된다 — 보안 경계가 조건문 안으로 들어가면, 나중에 그 분기를 잘못 고쳐
 * 아무나 남을 내보낼 수 있게 되는 종류의 사고가 난다. 이름으로 갈라 둔다.
 */

/** 본인이 나간다. 방장은 못 나간다(repo가 HostCannotLeaveError). */
export async function leaveTripAction(tripId: string): Promise<void> {
  const user = await requireUser()
  await tripRepo.leaveTrip(tripId, user.id)
  // 나가는 순간 requireMemberPage가 notFound()를 부른다. 리다이렉트가 없으면
  // 방금까지 보던 화면이 404로 바뀌는 것을 사용자가 그대로 본다.
  redirect('/')
}

/** 방장이 멤버를 내보낸다. 갱신된 멤버 목록을 돌려준다. */
export async function removeMemberAction(
  tripId: string,
  userId: string,
): Promise<Member[]> {
  await requireHost(tripId)
  await tripRepo.leaveTrip(tripId, userId)
  return tripRepo.listMembers(tripId)
}
