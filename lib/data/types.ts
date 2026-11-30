/**
 * 도메인 타입의 단일 출처. PROJECT_SPEC.md §3이 원본이다.
 * Destination / QuizQuestion은 SPEC에 타입 정의가 없어 화면 요구에 맞춰 여기서 정의한다.
 */

export type DestinationTheme =
  'sea' | 'mountain' | 'city' | 'healing' | 'activity'
export type BudgetLevel = 'low' | 'mid' | 'high'
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export type QuizAxis = 'plan' | 'morning' | 'activity' | 'budget'

export type AuthProvider = 'email' | 'kakao' | 'google'

export type Profile = {
  id: string
  /**
   * 닉네임. 실명이 아니다 — 결제도 본인확인도 없어 실명이 필요한 자리가 없다.
   * 가입·온보딩에서 받고 설정에서 바꾼다. 여행방 안의 표시 이름은 Member.displayName이다.
   */
  name: string
  email: string
  /** 숫자만. 하이픈은 저장하지 않는다. */
  phone: string
  birthDate: string
  /**
   * 처음 가입할 때 쓴 수단. "지금 쓰는 로그인 수단"이 아니다 —
   * 이메일로 가입한 뒤 같은 주소의 구글 계정을 연결해도 이 값은 'email'로 남는다
   * (profiles insert 트리거가 가입 시점에 한 번만 쓴다).
   */
  provider: AuthProvider
  /**
   * 약관·개인정보에 동의한 시각. null이면 온보딩 미완료다.
   *
   * OAuth는 인증 직후 트리거가 profiles 행을 만들어 버려서, 행이 있는 것만으로는
   * 동의 여부를 알 수 없다. 이 값이 그 구분을 맡는다. birthDate처럼 ''로 눌러
   * 담지 않는다 — null 여부가 로그인 판정 기준이라 그대로 드러나야 한다.
   */
  onboardedAt: string | null
  /**
   * 정산 완료 시 +1, 취소 시 -1(0 미만으로는 내려가지 않는다). Supabase에서는
   * settle_trip/unsettle_trip(schema.sql)이 트랜잭션 안에서 증감시킨다.
   * mock(lib/data/mock)은 이 값을 건드리지 않는다 — 아직 어느 화면도 렌더링하지
   * 않는 값이라 지금은 두 구현이 갈려도 눈에 띄지 않는다는 걸 알려 둔다.
   */
  completedTripCount: number
  /**
   * 관리자. /admin/** 페이지와 헤더의 «관리» 링크가 본다. 원본은 profiles.is_admin이고
   * 사용자가 스스로 켤 수 없다(컬럼 grant에서 제외). mock은 seed의 값을 그대로 쓴다.
   */
  isAdmin: boolean
  createdAt: string
  travelStyle?: QuizResult
}

/**
 * 자격증명이 붙은 회원. authRepo 안에서만 존재한다.
 * AuthRepository의 어떤 메서드도 이 타입을 반환하지 않는다 —
 * Profile이 서버 컴포넌트에서 클라이언트 prop으로 넘어가면 HTML에 직렬화되기 때문이다.
 */
export type Account = Profile & { passwordHash: string }

export type Trip = {
  id: string
  name: string
  /** 표시용 지역 글자. 새 방은 regionCode에서 만든다 (lib/geo/sigungu.ts). */
  region: string
  /**
   * 시군구 5자리 코드. 다녀온 곳 지도가 이 값으로 칠한다. null은 코드가 생기기 전에
   * 만든 방에서 지역 글자로 시군구를 특정하지 못한 경우다 — 방장이 고치기에서 고른다.
   */
  regionCode: string | null
  startDate: string
  endDate: string
  inviteCode: string
  createdBy: string
  coverTheme: DestinationTheme
  /** 운전자 할인율. 0 ~ 0.5. 계산 입력이므로 확정 시 지출과 함께 잠긴다. */
  driverDiscountRate: number
  /** null이면 진행 중. 값이 있으면 잠겨서 지출을 고칠 수 없다. */
  settledAt: string | null
  /**
   * null이면 아직 다녀오지 않은 여행. 방장의 «여행 마무리» 또는 정산 확정이 찍는다.
   * 혼자 간 여행·지출 없는 방은 정산을 확정할 수 없어 settledAt과 따로 둔다.
   */
  finishedAt: string | null
  /**
   * 방 전체 예산(정수 원). null이면 정하지 않음. 정산 계산의 입력이 아니다 —
   * 남은 돈은 저장하지 않고 지출 합계로 매번 낸다 (lib/budget/budget.ts).
   */
  budget: number | null
}

export type Member = {
  tripId: string
  userId: string
  /** 이 여행방에서 쓰는 이름. 참여 시 기본값은 Profile.name이다. */
  displayName: string
  role: 'host' | 'member'
  isDriver: boolean
}

export type Expense = {
  id: string
  tripId: string
  payerId: string
  amount: number
  description: string
  category: string
  participantIds: string[]
  createdAt: string
}

/**
 * 날짜별 일정 한 줄. 돈 계산에 들어가지 않아 정산 확정과 무관하다 —
 * 확정된 방에서도 계속 넣고 지울 수 있다.
 */
export type ItineraryItem = {
  id: string
  tripId: string
  /** YYYY-MM-DD. 여행 기간 안이어야 한다 (lib/itinerary/actions.ts가 본다). */
  day: string
  /** HH:MM. 시간을 안 정한 일정도 있어 비어 있을 수 있다. */
  at: string | null
  title: string
  memo: string
  createdAt: string
}

export type Place = {
  id: string
  name: string
  category: string
  lat: number
  lng: number
  isChakan: boolean
  savedToTripId?: string
}

export type QuizResult = {
  userId: string
  answers: number[]
  scores: Record<QuizAxis, number>
}

/**
 * 확정된 송금 리스트. 이것만 저장한다 — 각자의 부담액·할인액(SettleShare)은
 * 저장하지 않고 lib/settle/로 매번 재계산한다. 확정 시 계산 입력이 전부 잠기므로
 * 출력도 불변이고, 저장하면 같은 값을 두 곳에 두게 된다.
 */
export type Settlement = {
  id: string
  tripId: string
  from: string
  to: string
  amount: number
  /** 실제로 송금했는지. 계산으로 알 수 없는 유일한 값이라 저장이 필요하다. */
  isPaid: boolean
}

export type Destination = {
  id: string
  name: string
  region: string
  themes: DestinationTheme[]
  budget: BudgetLevel
  seasons: Season[]
  summary: string
  emoji: string
}

export type DestinationFilter = {
  /** 시도 단위 키('강원', '부산' …). PROVINCE_TO_REGION이 만든다. */
  region?: string
  themes?: DestinationTheme[]
  budget?: BudgetLevel
  season?: Season
}

/**
 * 음식 종류. CSV의 한글 라벨과의 대응은 scripts/build-food-data.mjs가,
 * 화면 라벨은 lib/utils/labels.ts가 갖는다.
 */
export type FoodCategory =
  | 'korean'
  | 'chinese'
  | 'japanese'
  | 'western'
  | 'bunsik'
  | 'fastfood'
  | 'asian'
  | 'salad'
  | 'dessert'
  | 'beverage'

/**
 * "지금 어떤 상태냐"로 음식을 고르는 태그. 날씨·몸 상태·상황이 섞여 있지만
 * 판정은 한 덩어리 OR이다 — 무리 나누기는 화면의 표시 방식일 뿐이다.
 * 메뉴당 태그가 2~3개뿐이라 무리끼리 AND로 걸면 후보가 즉시 0이 된다.
 */
export type FoodCondition =
  | 'cold'
  | 'hot'
  | 'tired'
  | 'stress'
  | 'hangover'
  | 'sick'
  | 'alcohol'
  | 'cheap'
  | 'diet'
  | 'special'

/** 1인분 기준 영양성분. 원 단위 통화처럼 정수로만 다룬다. */
export type Nutrition = {
  kcal: number
  carbsG: number
  proteinG: number
  fatG: number
  sodiumMg: number
}

export type Food = {
  id: string
  name: string
  category: FoodCategory
  conditions: FoodCondition[]
  /** 카드·목록에 세우는 표정. 팔레트 채도를 낮게 잡은 대신 원색을 이게 맡는다. (DESIGN_SYSTEM §8) */
  emoji: string
  nutrition: Nutrition
}

export type FoodFilter = {
  /** 종류는 하나만 고른다. 여러 종류를 동시에 원하면 아예 안 고르는 것과 같다. */
  category?: FoodCategory
  /** 하나라도 걸리면 후보다. 고를수록 후보가 늘어난다. */
  conditions?: FoodCondition[]
}

export type QuizQuestion = {
  id: string
  axis: QuizAxis
  text: string
  options: [QuizOption, QuizOption]
}

export type QuizOption = {
  label: string
  /** 축의 어느 쪽으로 기우는지. 낮을수록 축 이름 쪽(예: plan=계획형), 높을수록 반대쪽(즉흥형). */
  score: number
}

/**
 * 여행 성향 코드. 축마다 글자 하나씩, 순서는 plan·morning·activity·budget으로 고정한다.
 * 이 순서가 곧 공유 URL(/style/PMAS)이라 한 번 나간 뒤에는 바꿀 수 없다.
 */
export type StyleLetter = {
  plan: 'P' | 'F'
  morning: 'M' | 'N'
  activity: 'A' | 'R'
  budget: 'S' | 'L'
}
export type StyleCode = string

export type TravelStyle = {
  code: StyleCode
  /** "나는 ○○ 여행이다"의 ○○. */
  name: string
  tagline: string
  emoji: string
  description: string
  strength: string
  caution: string
  /** 잘 맞는 동행 유형. 같은 파일 안의 다른 code를 가리킨다. */
  matchCode: StyleCode
  matchReason: string
  /** 결과 이미지 생성용 장면 묘사. 화면에는 쓰지 않는다. (scripts/generate-style-assets.mjs) */
  scene: string
}

/** TourAPI에서 온 개별 스팟. Destination(큐레이션된 시도 단위 목적지)과 층위가 다르다. */
export type Attraction = {
  contentId: string
  /** 12 관광지 · 39 음식점 */
  contentTypeId: 12 | 39
  /** 통계청 시군구 5자리 */
  regionCode: string
  title: string
  addr: string | null
  /** 좌표가 없는 건이 있다. 목록 표시에는 지장이 없어 버리지 않는다. */
  coords: [number, number] | null
  imageUrl: string | null
  /** 음식점은 항상 null. detailCommon 호출 비용 때문에 관광지만 채운다. */
  overview: string | null
}

export type RegionSummary = {
  code: string
  name: string
  province: string
  /** null이면 미적재. 지역 페이지의 색인 여부를 이 값이 정한다. */
  ingestedAt: string | null
  attractionCount: number
  restaurantCount: number
}

/** 적재 이력 한 줄. 실패 원인을 확인하는 유일한 창구다. */
export type IngestRun = {
  id: number
  startedAt: string
  finishedAt: string | null
  regionCodes: string[]
  upserted: number
  trigger: 'cron' | 'read_through'
  status: 'running' | 'ok' | 'failed'
  error: string | null
}

/** 요청 종류. 라벨은 lib/requests/limits.ts에 있다. DB CHECK와 같은 집합이다. */
export type RequestKind = 'feature' | 'bug' | 'other'

/** open ↔ done. 되돌리기도 허용한다 — 잘못 누른 것을 고칠 길은 있어야 한다. */
export type RequestStatus = 'open' | 'done'

/**
 * 회원이 홈에서 보내는 요청사항. 관리자만 목록을 본다.
 * authorName·authorEmail은 보낸 시점의 스냅샷이다 — 닉네임을 바꿔도 따라가지 않는다.
 * 관리자가 남의 profiles를 읽지 않게 하려고 필요한 둘만 행에 복사한다.
 */
export type UserRequest = {
  id: string
  userId: string
  authorName: string
  authorEmail: string
  kind: RequestKind
  content: string
  status: RequestStatus
  createdAt: string
  resolvedAt: string | null
}

/**
 * 다녀온 곳 지도의 단계. 4 숙박 · 3 여행 · 2 들름 · 1 지나감 · 0 미방문.
 * 250개 시군구 × 4 = 1000점 만점. 라벨·설명의 원본은 lib/visits/levels.ts.
 */
export type VisitLevel = 0 | 1 | 2 | 3 | 4

/**
 * 회원이 손으로 칠한 시군구 하나. 0(미방문)은 행이 없는 것이라 1~4만 온다.
 * 마무리한 여행에서 오는 자동 단계는 여기 없다 — lib/visits/visits.ts가 매번 계산한다.
 */
export type VisitMark = {
  regionCode: string
  level: Exclude<VisitLevel, 0>
  updatedAt: string
}
