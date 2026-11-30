'use client'

import { useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { FilterChip } from '@/components/dashboard/FilterChip'
import { VisitLevelSheet } from '@/components/dashboard/VisitLevelSheet'
import { VisitSwatch } from '@/components/dashboard/VisitSwatch'
import type { VisitLevel } from '@/lib/data/types'
import { setVisitMarkAction } from '@/lib/visits/actions'
import { visitLabel } from '@/lib/visits/levels'
import { fitViewBox, type RegionVisit } from '@/lib/visits/visits'

export type VisitProvince = {
  name: string
  /** 칩에 쓰는 약칭(서울·경기·강원 …). */
  short: string
  regions: { code: string; name: string; anchor: [number, number] }[]
}

/**
 * 다녀온 곳 지도의 조작부. 지도 도형(map)은 서버가 그려 children처럼 받는다 — path
 * 250개가 든 JSON을 클라이언트 번들에 싣지 않기 위해서다. 여기서는 viewBox(확대)와
 * 클릭만 맡는다.
 *
 * 시군구 250곳은 손가락으로 누르기에 작다(서울 25개 구는 한 점이다). 그래서 시도를
 * 고르면 그 시도로 확대하고 아래에 시군구 목록을 펼친다. 키보드·스크린리더의 정식
 * 경로도 이 목록이다 — 지도 자체는 그림이라 aria-hidden이다(DESIGN_SYSTEM §4).
 */
export function VisitMapEditor({
  map,
  frame,
  provinces,
  visits,
}: {
  map: ReactNode
  frame: { width: number; height: number }
  provinces: VisitProvince[]
  visits: Record<string, RegionVisit>
}) {
  const router = useRouter()
  const [provinceName, setProvinceName] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState<string>()
  const [isPending, startTransition] = useTransition()

  const province = provinces.find((p) => p.name === provinceName) ?? null
  const box = fitViewBox(
    province ? province.regions.map((r) => r.anchor) : [],
    frame,
  )

  const names = new Map(
    provinces.flatMap((p) =>
      p.regions.map((r) => [
        r.code,
        r.name.startsWith(p.short) ? r.name : `${p.short} ${r.name}`,
      ]),
    ),
  )

  function open(code: string) {
    setError(undefined)
    setEditing(code)
  }

  function pick(level: VisitLevel) {
    if (!editing || isPending) return
    const code = editing
    startTransition(async () => {
      try {
        const result = await setVisitMarkAction(code, level)
        if (result.message) {
          setError(result.message)
          return
        }
        setEditing(null)
        router.refresh()
      } catch {
        setError('저장하지 못했습니다. 잠시 후 다시 시도해 주세요.')
      }
    })
  }

  return (
    <>
      <div className="flex flex-wrap gap-2 px-5 pb-4">
        <FilterChip
          label="전국"
          isSelected={province === null}
          onToggle={() => setProvinceName(null)}
        />
        {provinces.map((p) => (
          <FilterChip
            key={p.name}
            label={p.short}
            isSelected={p.name === provinceName}
            onToggle={() =>
              setProvinceName(p.name === provinceName ? null : p.name)
            }
          />
        ))}
      </div>

      <div className="from-terrain-sea to-terrain-sea-deep bg-linear-to-b">
        <svg
          viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
          aria-hidden
          className="mx-auto block w-full max-w-md [&_[data-code]]:cursor-pointer [&_[data-code]:hover]:opacity-75"
          onClick={(event) => {
            const target = event.target as Element
            const code = target
              .closest('[data-code]')
              ?.getAttribute('data-code')
            if (code && visits[code]) open(code)
          }}
        >
          {map}
        </svg>
      </div>

      {province ? (
        <ul
          aria-label={`${province.name} 시군구`}
          className="divide-line border-line divide-y border-t px-5"
        >
          {province.regions.map((r) => {
            const visit = visits[r.code]
            if (!visit) return null
            return (
              <li key={r.code}>
                <button
                  type="button"
                  onClick={() => open(r.code)}
                  className="flex min-h-12 w-full items-center gap-3 py-2.5 text-left"
                >
                  <VisitSwatch level={visit.level} />
                  <span className="flex-1 text-sm">{r.name}</span>
                  {visit.trips.length > 0 ? (
                    <span className="text-muted font-mono text-xs">
                      {visit.trips.length}회
                    </span>
                  ) : null}
                  <span className="text-muted w-12 text-right text-sm">
                    {visitLabel(visit.level)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-muted border-line border-t px-5 py-4 text-sm leading-relaxed">
          지도에서 시군구를 누르거나, 시도를 골라 확대한 뒤 목록에서 고르세요.
        </p>
      )}

      <VisitLevelSheet
        label={editing ? (names.get(editing) ?? editing) : null}
        visit={editing ? (visits[editing] ?? null) : null}
        isPending={isPending}
        error={error}
        onPick={pick}
        onClose={() => {
          if (!isPending) setEditing(null)
        }}
      />
    </>
  )
}
