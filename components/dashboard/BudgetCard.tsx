'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ActionButton } from '@/components/dashboard/ActionButton'
import { TextField } from '@/components/dashboard/TextField'
import { summarizeBudget } from '@/lib/budget/budget'
import { setBudgetAction } from '@/lib/trips/actions'
import { formatWon } from '@/lib/utils/format'

/**
 * 여행 예산 — 방 전체 예산에서 쓴 돈을 차감해 보여 준다. 혼자 가는 여행이면 이 카드가
 * 곧 가계부다. 정산과 무관한 값이라 누가 냈는지는 보지 않고 이 여행에 나간 돈만 센다.
 *
 * 남은 돈은 저장하지 않는다. 지출이 바뀔 때마다 서버가 다시 내려 준 지출로 계산한다.
 */
export function BudgetCard({
  tripId,
  budget,
  expenses,
  canEdit,
}: {
  tripId: string
  budget: number | null
  expenses: readonly { amount: number; category: string }[]
  /** 방장이면서 확정 전. 확정된 방은 예산도 할인율과 함께 잠긴다. */
  canEdit: boolean
}) {
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const [error, setError] = useState<string>()
  const [isPending, startTransition] = useTransition()

  if (budget === null && !canEdit) return null

  function save(input: string) {
    if (isPending) return
    startTransition(async () => {
      try {
        const result = await setBudgetAction(tripId, input)
        if (result.message) {
          setError(result.message)
          return
        }
        setError(undefined)
        setIsEditing(false)
        router.refresh()
      } catch {
        setError('예산을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.')
      }
    })
  }

  if (isEditing) {
    return (
      <section className="rounded-card border-line bg-surface shadow-soft border p-5">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            save(String(new FormData(event.currentTarget).get('budget') ?? ''))
          }}
          className="flex flex-col gap-4"
        >
          <TextField
            label="이번 여행 예산"
            name="budget"
            inputMode="numeric"
            autoComplete="off"
            placeholder="1,000,000"
            defaultValue={budget === null ? '' : budget.toLocaleString('ko-KR')}
            hint="방 전체 기준입니다. 비우고 저장하면 예산을 지웁니다."
            error={error}
            autoFocus
          />
          <div className="flex gap-2">
            <ActionButton type="submit" size="sm" disabled={isPending}>
              {isPending ? '저장하는 중…' : '저장'}
            </ActionButton>
            <ActionButton
              type="button"
              tone="quiet"
              size="sm"
              onClick={() => {
                setError(undefined)
                setIsEditing(false)
              }}
              disabled={isPending}
            >
              취소
            </ActionButton>
          </div>
        </form>
      </section>
    )
  }

  if (budget === null) {
    return (
      <section className="rounded-card border-line bg-surface flex flex-wrap items-center justify-between gap-3 border p-5">
        <p className="text-muted text-sm leading-relaxed">
          예산을 정해 두면 쓴 만큼 차감해 얼마 남았는지 보여 드려요.
        </p>
        <ActionButton
          type="button"
          tone="quiet"
          size="sm"
          onClick={() => setIsEditing(true)}
        >
          예산 정하기
        </ActionButton>
      </section>
    )
  }

  const summary = summarizeBudget(budget, expenses)
  const percent = Math.round(summary.ratio * 100)

  return (
    <section
      aria-labelledby="budget-heading"
      className="rounded-card border-line bg-surface shadow-soft border p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="budget-heading" className="text-muted text-sm">
          예산 {formatWon(budget)} 중
        </h2>
        {canEdit ? (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="text-muted hover:text-ink text-sm underline underline-offset-4 transition duration-200 ease-out"
          >
            예산 고치기
          </button>
        ) : null}
      </div>

      {/* 넘었는지는 색만이 아니라 문장으로 알린다 (DESIGN_SYSTEM §4). */}
      <p className="font-display mt-2 text-3xl font-bold tracking-tight break-words tabular-nums">
        {summary.isOver
          ? `${formatWon(-summary.remaining)} 넘었어요`
          : `${formatWon(summary.remaining)} 남았어요`}
      </p>

      <div
        role="progressbar"
        aria-label="예산 사용"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(percent, 100)}
        aria-valuetext={`예산의 ${percent}% 사용`}
        className="bg-paper mt-4 h-2 overflow-hidden rounded-full"
      >
        <div
          className={summary.isOver ? 'bg-danger h-full' : 'bg-accent h-full'}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
      <p className="text-muted mt-2 text-sm tabular-nums">
        {formatWon(summary.spent)} 썼어요 · {percent}%
      </p>

      {summary.byCategory.length > 0 ? (
        <ul
          aria-label="어디에 썼는지"
          className="divide-line border-line mt-5 divide-y border-t"
        >
          {summary.byCategory.map((c) => (
            <li
              key={c.category}
              className="flex items-baseline justify-between gap-3 py-2.5 text-sm"
            >
              <span>{c.category}</span>
              <span className="tabular-nums">
                {formatWon(c.amount)}
                <span className="text-muted ml-2 inline-block w-10 text-right">
                  {Math.round(c.share * 100)}%
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
