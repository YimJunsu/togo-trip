import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/ssr'
import { TripForm } from '@/components/dashboard/TripForm'
import { requireMemberPage } from '@/lib/auth/session'
import { tripRepo } from '@/lib/data'
import { SIGUNGU_OPTIONS, guessSigunguCode } from '@/lib/geo/sigungu'
import { pageMetadata } from '@/lib/seo/metadata'
import type { PageProps } from '@/lib/types/page'

export async function generateMetadata({
  params,
}: PageProps<{ tripId: string }>) {
  const { tripId } = await params
  // 방 이름을 제목에 넣지 않는다. 메타데이터는 멤버 확인 전에 만들어져, 남의 방
  // 주소만 알아도 탭 제목으로 이름이 새어 나간다.
  return pageMetadata({
    title: '여행 정보 고치기',
    description:
      '여행방의 이름·지역·날짜·커버 테마를 고칩니다. 방장만 쓸 수 있는 화면입니다.',
    path: `/trips/${tripId}/edit`,
    noIndex: true,
  })
}

export default async function EditTripPage({
  params,
}: PageProps<{ tripId: string }>) {
  const { tripId } = await params
  const me = await requireMemberPage(tripId)

  const [trip, members] = await Promise.all([
    tripRepo.get(tripId),
    tripRepo.listMembers(tripId),
  ])
  if (!trip) notFound()
  // 방장이 아니면 이 화면이 있다는 것도 알릴 필요가 없다 — 멤버 아님과 같게 404.
  // 저장 액션은 requireHost로 한 번 더 막는다.
  const isHost = members.some((m) => m.userId === me.id && m.role === 'host')
  if (!isHost) notFound()

  return (
    <div className="flex flex-col gap-6">
      <header>
        <Link
          href={`/trips/${tripId}`}
          className="text-muted hover:text-ink inline-flex items-center gap-1 font-mono text-xs tracking-widest"
        >
          <CaretLeftIcon size={12} weight="bold" aria-hidden />
          {trip.name}
        </Link>
        <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
          여행 정보 고치기
        </h1>
        <p className="text-muted mt-1 text-sm">
          바꾼 내용은 친구들의 여행권에도 바로 반영됩니다.
        </p>
      </header>

      {trip.settledAt ? (
        <p className="bg-accent-soft/50 rounded-inner px-4 py-3 text-sm leading-relaxed">
          정산이 확정된 방은 고칠 수 없습니다. 고치려면 정산 화면에서 먼저
          확정을 취소하세요.
        </p>
      ) : (
        <TripForm
          tripId={tripId}
          defaults={{
            name: trip.name,
            // 코드가 생기기 전에 만든 방은 지역 글자로 짐작해 미리 골라 둔다.
            regionCode:
              trip.regionCode ?? guessSigunguCode(trip.region) ?? undefined,
            startDate: trip.startDate,
            endDate: trip.endDate,
            coverTheme: trip.coverTheme,
          }}
          sigunguOptions={SIGUNGU_OPTIONS}
        />
      )}
    </div>
  )
}
