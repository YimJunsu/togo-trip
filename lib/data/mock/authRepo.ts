import seed from '@/mocks/accounts.json'
import {
  hashPassword,
  hashPasswordSync,
  verifyPassword,
} from '@/lib/auth/password'
import {
  DuplicateEmailError,
  InvalidCredentialsError,
  type AuthRepository,
  type SignUpInput,
} from '../repositories'
import type { Account, Profile } from '../types'

/**
 * mock 회원 저장소. seed의 평문 비밀번호를 모듈 로드 시 해싱한다 —
 * seed는 실제 데이터가 아니므로 평문으로 두는 편이 읽기 쉽다.
 * Supabase 전환 시 이 파일과 accounts.json은 함께 사라진다.
 */

type SeedAccount = Omit<Account, 'passwordHash' | 'isAdmin'> & {
  password: string
  /** JSON에서 빠져 있으면 일반 회원. usr-1만 켜 두어 /admin 화면을 mock으로 확인한다. */
  isAdmin?: boolean
}

/**
 * 동기로 채운다. 5건이라 로드 시 한 번 드는 비용이 무시할 만하다.
 */
function seedAccounts(): Account[] {
  return (seed as SeedAccount[]).map(({ password, ...rest }) => ({
    ...rest,
    passwordHash: hashPasswordSync(password),
    isAdmin: rest.isAdmin ?? false,
    // seed 계정은 가입 폼을 거친 것으로 본다. JSON에는 이 값이 없다.
    onboardedAt: rest.createdAt,
  }))
}

// store.ts와 같은 이유로 프로세스에 하나만 둔다 — dev 서버가 모듈을 다시 평가할 때마다
// 방금 가입한 계정이 사라지고, 세션 쿠키가 없는 사람을 가리키게 됐다.
const globalForAccounts = globalThis as unknown as {
  __togoMockAccounts?: Account[]
}
const accounts: Account[] = (globalForAccounts.__togoMockAccounts ??=
  seedAccounts())

/** 자격증명을 뗀 공개 프로필. 밖으로 나가는 건 항상 이것뿐이다. */
function toProfile({ passwordHash: _, ...profile }: Account): Profile {
  return profile
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export const mockAuthRepo: AuthRepository = {
  async signUp(input: SignUpInput) {
    const email = normalizeEmail(input.email)
    if (accounts.some((a) => normalizeEmail(a.email) === email)) {
      throw new DuplicateEmailError()
    }
    const account: Account = {
      id: `usr-${Date.now()}`,
      name: input.name.trim(),
      email,
      phone: input.phone,
      birthDate: input.birthDate,
      provider: 'email',
      // 가입 폼에서 약관·개인정보 동의를 이미 받았다.
      onboardedAt: new Date().toISOString(),
      completedTripCount: 0,
      isAdmin: false,
      createdAt: new Date().toISOString(),
      passwordHash: await hashPassword(input.password),
    }
    accounts.push(account)
    return toProfile(account)
  },

  async signIn(email, password) {
    const found = accounts.find(
      (a) => normalizeEmail(a.email) === normalizeEmail(email),
    )
    if (!found || !(await verifyPassword(password, found.passwordHash))) {
      throw new InvalidCredentialsError()
    }
    return toProfile(found)
  },

  async findById(id) {
    const found = accounts.find((a) => a.id === id)
    return found ? toProfile(found) : null
  },

  async completeOnboarding(userId, birthDate) {
    const account = accounts.find((a) => a.id === userId)
    if (!account) throw new Error('그런 사용자가 없습니다.')

    account.birthDate = birthDate
    // 이미 동의한 사람의 시각은 그대로 둔다 — 덮어쓰면 "언제 동의했나"가 바뀐다.
    account.onboardedAt ??= new Date().toISOString()

    return toProfile(account)
  },

  async updateName(userId, name) {
    const account = accounts.find((a) => a.id === userId)
    if (!account) throw new Error('그런 사용자가 없습니다.')
    account.name = name.trim()
    return toProfile(account)
  },

  async isEmailTaken(email) {
    const target = normalizeEmail(email)
    return accounts.some((a) => normalizeEmail(a.email) === target)
  },

  async changePassword(userId, currentPassword, newPassword) {
    const found = accounts.find((a) => a.id === userId)
    // "계정이 없다"와 "비밀번호가 틀리다"를 구분해 알리지 않는다 (signIn과 동일).
    if (
      !found ||
      !(await verifyPassword(currentPassword, found.passwordHash))
    ) {
      throw new InvalidCredentialsError()
    }
    found.passwordHash = await hashPassword(newPassword)
  },
}

/**
 * OAuth로 막 인증했지만 온보딩은 아직인 계정을 만든다.
 *
 * **mock 전용이라 AuthRepository에 없다.** 실서버에서는 Supabase의
 * on_auth_user_created 트리거가 이 일을 하고, 앱 코드가 부르는 자리가 없다.
 * 인터페이스에 넣으면 supabase 구현이 영영 쓰이지 않을 메서드를 갖게 된다.
 *
 * 이게 없으면 mock으로는 onboardedAt이 null인 계정을 만들 방법이 아예 없었다.
 * 그래서 이 기능의 핵심 전환(null → 타임스탬프)이 한 번도 검증되지 않았다 —
 * completeOnboarding 테스트가 이미 완료된 seed 계정을 써서, 아래 ??= 가 한 번도
 * 실행되지 않는데도 통과하고 있었다.
 */
export function createPendingAccount(input: {
  name: string
  email: string
}): Profile {
  const account: Account = {
    // Date.now()만 쓰면 같은 밀리초에 두 번 부를 때 id가 겹친다.
    id: `usr-pending-${Date.now()}-${accounts.length}`,
    name: input.name.trim(),
    email: normalizeEmail(input.email),
    // 구글은 전화번호도 생년월일도 주지 않는다. 온보딩에서 받는다.
    phone: '',
    birthDate: '',
    provider: 'google',
    // 동의를 아직 받지 않았다. 이 null이 이 기능의 전부다.
    onboardedAt: null,
    completedTripCount: 0,
    isAdmin: false,
    createdAt: new Date().toISOString(),
    // 비밀번호가 없는 계정이다. verifyPassword는 망가진 저장값에 false를 돌려주므로
    // (던지지 않는다) 이 계정으로는 비밀번호 로그인이 성립하지 않는다.
    passwordHash: '',
  }
  accounts.push(account)
  return toProfile(account)
}

/**
 * 테스트 모드(lib/testMode.ts)의 계정 전환 목록. **mock 전용이라 AuthRepository에 없다.**
 * 전환에 필요한 id·닉네임만 내보낸다 — 비밀번호 해시는 물론 이메일도 필요 없다.
 * 온보딩을 마치지 않은 계정은 빼 둔다. 전환해도 앱이 로그아웃으로 보기 때문이다.
 */
export function listMockAccounts(): { id: string; name: string }[] {
  return accounts
    .filter((a) => a.onboardedAt)
    .map(({ id, name }) => ({ id, name }))
}
