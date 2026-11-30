import type { VisitLevel } from '@/lib/data/types'
import { VISIT_FILL } from '@/lib/visits/levels'
import { cn } from '@/lib/utils/cn'

/**
 * 단계 견본. 지도 팔레트(§6)는 지도 svg 안에서만 쓰므로 견본도 svg로 그린다 —
 * 범례는 지도 그림의 일부다. 단계는 옆의 숫자·라벨이 알린다(§4).
 */
export function VisitSwatch({
  level,
  className,
}: {
  level: VisitLevel
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className={cn('size-4 shrink-0', className)}
    >
      <rect
        x={0.5}
        y={0.5}
        width={15}
        height={15}
        rx={4}
        className={cn(VISIT_FILL[level], 'stroke-ink/20')}
      />
    </svg>
  )
}
