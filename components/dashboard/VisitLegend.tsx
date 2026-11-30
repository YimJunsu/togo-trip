import { VisitSwatch } from '@/components/dashboard/VisitSwatch'
import type { VisitLevel } from '@/lib/data/types'
import { VISIT_LEVELS } from '@/lib/visits/levels'

/**
 * 범례. 진하기만으로는 단계를 읽을 수 없으므로 점수·라벨·설명을 함께 둔다(§4).
 * counts를 주면 단계마다 몇 곳인지도 붙인다 — 비회원 홍보에서는 뺀다.
 */
export function VisitLegend({
  counts,
}: {
  counts?: Record<VisitLevel, number>
}) {
  return (
    <section
      aria-label="단계 범례"
      className="rounded-card border-line bg-surface border p-5"
    >
      <ul className="divide-line divide-y">
        {VISIT_LEVELS.map((l) => (
          <li
            key={l.level}
            className="flex items-center gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
          >
            <VisitSwatch level={l.level} />
            <span className="w-14 font-medium">{l.label}</span>
            <span className="text-muted flex-1 text-xs">{l.hint}</span>
            <span className="text-muted font-mono text-xs tabular-nums">
              {l.level}점{counts ? ` · ${counts[l.level]}곳` : ''}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
