import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/ssr'
import { PlacesPanel } from '@/components/dashboard/PlacesPanel'
import { placeRepo, tripRepo } from '@/lib/data'
import { requireMemberPage } from '@/lib/auth/session'
import { pageMetadata } from '@/lib/seo/metadata'
import type { PageProps } from '@/lib/types/page'

export async function generateMetadata({
  params,
}: PageProps<{ tripId: string }>) {
  const { tripId } = await params
  // 방 이름을 넣지 않는 이유는 여행방 상세의 generateMetadata 주석과 같다.
  return pageMetadata({
    title: '맛집·착한식당',
    description:
      '여행방에서 함께 갈 맛집과 착한가격 식당을 모아 봅니다. 여행방 멤버만 볼 수 있습니다.',
    path: `/trips/${tripId}/places`,
    noIndex: true,
  })
}

export default async function PlacesPage({
  params,
}: PageProps<{ tripId: string }>) {
  const { tripId } = await params
  await requireMemberPage(tripId)

  const trip = await tripRepo.get(tripId)
  if (!trip) notFound()

  const places = await placeRepo.listByTrip(tripId)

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
          근처 맛집
        </h1>
        <p className="text-muted mt-1 text-sm">
          착한가격업소는 라임색 점입니다. 마음에 들면 찜해 두세요.
        </p>
      </header>

      <PlacesPanel tripId={tripId} initialPlaces={places} />
    </div>
  )
}
