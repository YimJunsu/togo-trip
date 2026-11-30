import expenseSeed from '@/mocks/expenses.json'
import memberSeed from '@/mocks/members.json'
import settlementSeed from '@/mocks/settlements.json'
import tripSeed from '@/mocks/trips.json'
import type {
  Expense,
  ItineraryItem,
  Member,
  Settlement,
  Trip,
  UserRequest,
  VisitMark,
} from '../types'

/**
 * mock repo들이 공유하는 메모리 상태.
 *
 * 각 repo가 자기 seed를 따로 복사해 갖고 있었으나, 정산 확정이 trips(잠금)와
 * settlements(송금 리스트)를 한 번에 건드리게 되면서 공유가 필요해졌다.
 * Supabase 쪽에서는 이 역할을 트랜잭션이 한다.
 *
 * 프로세스 메모리라 서버가 재시작되면 seed로 돌아간다. mock의 한계이고,
 * 실서버 전환(NEXT_PUBLIC_DATA_SOURCE=supabase)이 이걸 해소한다.
 */
function seedState() {
  return {
    // seed 객체를 그대로 넣으면 repo가 고친 값(settledAt 등)이 seed 모듈까지 바꿔
    // 아래 resetMockStore가 고쳐진 값으로 «초기화»한다. 그래서 복사해서 넣는다.
    trips: structuredClone(tripSeed as Trip[]),
    members: structuredClone(memberSeed as Member[]),
    expenses: structuredClone(expenseSeed as Expense[]),
    settlements: structuredClone(settlementSeed as Settlement[]),
    // seed가 없다. 일정은 방마다 다르고 빈 상태가 기본이라, 채워 둘 그럴듯한 값이 없다.
    itineraryItems: [] as ItineraryItem[],
    // seed가 없다. 요청은 빈 상태가 기본이고 관리 화면의 빈 상태도 그대로 확인해야 한다.
    requests: [] as UserRequest[],
    // 사용자별 손으로 칠한 지도. seed가 없다 — 지도는 마무리한 여행의 자동 단계만으로도
    // 칠해져 보여야 하고, 빈 상태에서 시작하는 흐름도 그대로 확인해야 한다.
    visitMarks: {} as Record<string, VisitMark[]>,
  }
}

/*
 * globalThis에 붙여 두는 이유: dev 서버는 파일을 고칠 때마다 서버 모듈을 다시
 * 평가하는데, 그때마다 store가 seed로 새로 만들어져 방금 만든 여행방이 사라졌다.
 * 더 나쁘게는 다시 평가된 모듈과 그렇지 않은 모듈이 서로 다른 store를 들고 있어,
 * 여행방을 만든 직후 그 방 페이지가 404로 떨어졌다(서버 액션과 페이지가 다른 사본).
 * 프로세스에 하나만 두면 둘 다 사라진다.
 */
const globalForStore = globalThis as unknown as {
  __togoMockStore?: ReturnType<typeof seedState>
}

export const store = (globalForStore.__togoMockStore ??= seedState())

/**
 * 테스트 모드의 «초기화». 한 흐름을 밟고 나서 서버를 다시 띄우지 않고 seed로 되돌린다.
 */
export function resetMockStore(): void {
  Object.assign(store, seedState())
}

export function findTrip(tripId: string): Trip | undefined {
  return store.trips.find((trip) => trip.id === tripId)
}
