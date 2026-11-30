'use client'

import Link from 'next/link'
import { XIcon } from '@phosphor-icons/react'
import { Sheet } from '@/components/ui/Sheet'
import { VisitSwatch } from '@/components/dashboard/VisitSwatch'
import type { VisitLevel } from '@/lib/data/types'
import { VISIT_LEVELS, visitLabel } from '@/lib/visits/levels'
import type { RegionVisit } from '@/lib/visits/visits'
import { formatDateRange } from '@/lib/utils/format'
import { cn } from '@/lib/utils/cn'

/**
 * 시군구 하나의 단계를 고르는 시트. 고르는 즉시 저장한다 — 저장 버튼을 따로 두면
 * 250곳을 칠하는 동안 같은 확인을 수백 번 누르게 된다.
 *
 * 마무리한 여행에서 온 단계 아래는 고를 수 없다. 지도는 큰 쪽을 칠하므로 골라도
 * 아무것도 바뀌지 않아, 눌러지는 것처럼 두면 고장으로 보인다.
 */
export function VisitLevelSheet({
  label,
  visit,
  isPending,
  error,
  onPick,
  onClose,
}: {
  /** null이면 닫혀 있다. */
  label: string | null
  visit: RegionVisit | null
  isPending: boolean
  error?: string
  onPick: (level: VisitLevel) => void
  onClose: () => void
}) {
  return (
    <Sheet
      isOpen={label !== null && visit !== null}
      onClose={onClose}
      label={`${label ?? ''} 다녀온 단계`}
    >
      {label && visit ? (
        <div className="flex flex-col gap-5 px-6 pt-1 pb-6">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                {label}
              </h2>
              <p className="text-muted mt-1 text-sm">
                지금 {visitLabel(visit.level)} · {visit.level}점
              </p>
            </div>
            {/* 손잡이 끌기·Esc·백드롭은 알아채기 어렵다. 눈에 보이는 닫기를 하나 둔다. */}
            <button
              type="button"
              aria-label="닫기"
              onClick={onClose}
              className="text-muted hover:text-ink hover:bg-paper -mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full transition duration-200 ease-out"
            >
              <XIcon size={18} weight="bold" aria-hidden />
            </button>
          </header>

          {visit.trips.length > 0 ? (
            <div className="bg-paper rounded-inner p-4 text-sm">
              <p className="font-medium">
                여행방 {visit.trips.length}곳에서 다녀왔어요
              </p>
              <ul className="mt-2 flex flex-col gap-1">
                {visit.trips.map((trip) => (
                  <li key={trip.id}>
                    <Link
                      href={`/trips/${trip.id}`}
                      className="text-accent underline-offset-4 hover:underline"
                    >
                      {trip.name}
                    </Link>
                    <span className="text-muted ml-2 font-mono text-xs">
                      {formatDateRange(trip.startDate, trip.endDate)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-muted mt-2 text-xs leading-relaxed">
                마무리한 여행이 있어 {visitLabel(visit.autoLevel)} 아래로는 내릴
                수 없어요.
              </p>
            </div>
          ) : null}

          <ul className="flex flex-col gap-2" aria-label="단계 고르기">
            {VISIT_LEVELS.map((option) => {
              const isCurrent = option.level === visit.level
              const isBelowTrip = option.level < visit.autoLevel
              return (
                <li key={option.level}>
                  <button
                    type="button"
                    aria-pressed={isCurrent}
                    disabled={isPending || isBelowTrip}
                    onClick={() => onPick(option.level)}
                    className={cn(
                      'rounded-inner flex min-h-12 w-full items-center gap-3 border px-4 py-2.5 text-left',
                      'transition duration-200 ease-out active:scale-[0.98]',
                      isCurrent
                        ? 'border-ink bg-ink/5'
                        : 'border-line hover:border-ink/25',
                      'disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100',
                    )}
                  >
                    <VisitSwatch level={option.level} />
                    <span className="flex-1">
                      <span
                        className={cn(
                          'block text-sm',
                          isCurrent ? 'font-semibold' : 'font-medium',
                        )}
                      >
                        {option.label}
                        <span className="text-muted ml-1.5 font-mono text-xs">
                          {option.level}
                        </span>
                      </span>
                      <span className="text-muted block text-xs">
                        {option.hint}
                      </span>
                    </span>
                    {isCurrent ? (
                      <span className="text-xs font-semibold">지금</span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>

          {error ? (
            <p role="alert" className="text-danger text-sm">
              {error}
            </p>
          ) : null}
          {isPending ? (
            <p role="status" aria-live="polite" className="text-muted text-sm">
              저장하는 중…
            </p>
          ) : null}
        </div>
      ) : null}
    </Sheet>
  )
}
