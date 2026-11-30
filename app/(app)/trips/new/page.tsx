import { TripForm } from '@/components/dashboard/TripForm'
import { requireUser } from '@/lib/auth/session'
import type { DestinationTheme } from '@/lib/data/types'
import { pageMetadata } from '@/lib/seo/metadata'
import { THEME_ORDER } from '@/lib/utils/labels'

export const metadata = pageMetadata({
  title: '여행방 만들기',
  description:
    '친구들과 함께 쓸 여행방을 만들고 초대코드를 받습니다. 로그인한 회원만 쓸 수 있는 화면입니다.',
  path: '/trips/new',
  noIndex: true,
})

/** 쿼리는 누구나 고쳐 보낼 수 있다. 문자열만, 길이를 잘라서 받는다. */
function pick(value: string | string[] | undefined, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : undefined
}

export default async function NewTripPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requireUser()

  // 여행지 뽑기 결과의 «이 여행지로 여행방 만들기»가 지역·이름·테마를 실어 보낸다.
  // 뽑은 곳을 다시 손으로 옮겨 적게 하면 뽑기와 여행방이 이어지지 않는다.
  const params = await searchParams
  const theme = pick(params.theme, 20)
  const defaults = {
    name: pick(params.name, 40),
    region: pick(params.region, 40),
    coverTheme: (THEME_ORDER as readonly string[]).includes(theme ?? '')
      ? (theme as DestinationTheme)
      : undefined,
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          여행방 만들기
        </h1>
        <p className="text-muted mt-1 text-sm">
          만들면 초대코드가 바로 나옵니다. 이름·지역·날짜는 만든 뒤엔 바꿀 수
          없으니 한 번 더 확인하세요.
        </p>
      </header>

      <TripForm defaults={defaults} />
    </div>
  )
}
