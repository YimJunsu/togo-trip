'use client'

import { useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ActionButton } from '@/components/dashboard/ActionButton'
import { useNotify } from '@/components/ui/Notice'
import { finishTripAction, unfinishTripAction } from '@/lib/trips/actions'
import { kstToday, type TripPhase } from '@/lib/trips/finish'
import { formatDate } from '@/lib/utils/format'

/**
 * «여행 다녀왔다» 표시. 정산 확정만으로는 혼자 간 여행·지출을 안 적은 방이 끝날 길이
 * 없어서 따로 둔다. 다녀온 곳 기록이 이 표시를 본다.
 *
 * 출발 전(upcoming)에는 아무것도 그리지 않는다 — 계획 중인 방에 «마무리»가 보이면
 * 누를 이유가 없는 버튼이 하나 늘 뿐이다.
 */
export function TripFinishCard({
  tripId,
  phase,
  finishedAt,
  isHost,
  isSettled,
  hasRegionCode,
}: {
  tripId: string
  phase: TripPhase
  finishedAt: string | null
  isHost: boolean
  isSettled: boolean
  /** false면 어느 시군구인지 몰라 다녀온 곳에 기록되지 않는다. 고치기로 안내한다. */
  hasRegionCode: boolean
}) {
  const router = useRouter()
  const notify = useNotify()
  const [isPending, startTransition] = useTransition()

  if (phase === 'upcoming') return null

  function run(action: typeof finishTripAction, done: string) {
    // 응답을 기다리는 동안 두 번 눌러도 한 번만 간다.
    if (isPending) return
    startTransition(async () => {
      try {
        const result = await action(tripId)
        if (result.message) {
          notify(result.message)
          return
        }
        notify(done)
        router.refresh()
      } catch {
        notify('처리하지 못했습니다. 잠시 후 다시 시도해 주세요.')
      }
    })
  }

  if (phase === 'finished') {
    return (
      <div className="text-muted flex flex-wrap items-center justify-between gap-2 px-1 text-sm">
        <p>
          {finishedAt
            ? `${formatDate(kstToday(new Date(finishedAt)))}에 마무리한 여행입니다.`
            : '마무리한 여행입니다.'}{' '}
          {/* 지역이 없는 방은 칠해지지 않았으므로 지도로 보내지 않는다. */}
          {hasRegionCode ? (
            <Link
              href="/visited"
              className="text-accent underline-offset-4 hover:underline"
            >
              다녀온 곳 지도 보기
            </Link>
          ) : null}
        </p>
        {/* 확정된 방은 확정이 곧 «다녀왔다»의 증거라 마무리만 따로 풀 수 없다. */}
        {isHost && !isSettled ? (
          <button
            type="button"
            onClick={() => run(unfinishTripAction, '마무리를 취소했습니다.')}
            disabled={isPending}
            className="hover:text-ink underline underline-offset-4 transition duration-200 ease-out disabled:opacity-60"
          >
            {isPending ? '취소하는 중…' : '마무리 취소'}
          </button>
        ) : null}
      </div>
    )
  }

  // ongoing — 출발했고 아직 마무리 전.
  if (!isHost) {
    return (
      <p className="text-muted px-1 text-sm">
        여행에서 돌아오면 방장이 마무리합니다. 정산을 확정해도 함께
        마무리됩니다.
      </p>
    )
  }

  return (
    <section
      aria-labelledby="trip-finish-heading"
      className="rounded-card border-line bg-surface shadow-soft flex flex-col gap-4 border p-5"
    >
      <div>
        <h2
          id="trip-finish-heading"
          className="font-display text-lg font-semibold tracking-tight"
        >
          여행 다녀오셨나요?
        </h2>
        <p className="text-muted mt-1 text-sm leading-relaxed">
          마무리하면 다녀온 여행으로 기록됩니다. 혼자 간 여행이나 지출을 적지
          않은 방도 마무리할 수 있고, 정산을 확정하면 자동으로 마무리됩니다.
        </p>
        {hasRegionCode ? null : (
          <p className="mt-2 text-sm leading-relaxed">
            이 방은 시군구가 정해지지 않아 어디를 다녀왔는지 기록되지 않습니다.{' '}
            <Link
              href={`/trips/${tripId}/edit`}
              className="text-accent underline underline-offset-4"
            >
              지역 고르기
            </Link>
          </p>
        )}
      </div>
      <ActionButton
        type="button"
        tone="ink"
        onClick={() => run(finishTripAction, '여행을 마무리했습니다.')}
        disabled={isPending}
        className="self-start"
      >
        {isPending ? '마무리하는 중…' : '여행 마무리'}
      </ActionButton>
    </section>
  )
}
