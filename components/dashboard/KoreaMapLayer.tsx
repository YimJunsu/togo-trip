import { koreaMap } from '@/lib/geo/koreaMap'
import { terrainGrade, type TerrainGrade } from '@/lib/geo/terrain'
import { cn } from '@/lib/utils/cn'

/**
 * 시군구 지도 레이어. DartGame의 svg 안에서 쓴다.
 *
 * 지형이 읽히도록 지도 전용 팔레트로 칠한다 — 바다·평야·구릉·산지.
 * 이 팔레트는 지도 svg 안으로 범위가 한정된 예외다. (DESIGN_SYSTEM §6)
 * 명중 지역만 라임이라 자연색 위에서 오히려 더 튄다.
 */
const GRADE_FILL: Record<TerrainGrade, string> = {
  low: 'fill-terrain-low',
  mid: 'fill-terrain-mid',
  high: 'fill-terrain-high',
}

export function KoreaMapLayer({
  highlightCode,
  linkRegions = false,
  seaHeight = koreaMap.height,
  regionFill,
}: {
  highlightCode?: string | null
  /**
   * 바다를 칠할 높이. 홈 지도처럼 아래 다트 대기 공간(dock)을 잘라 내는 자리는
   * 보이는 높이만 넘긴다 — 전체 높이로 칠하면 그라데이션이 잘린 채 끝나, 바깥에
   * 깐 같은 그라데이션과 아래쪽 색이 어긋난다.
   */
  seaHeight?: number
  /**
   * 각 지역을 `/region/{code}`로 걸어 준다. 홈의 지도 카드가 쓴다 —
   * 거기서는 지도가 그림이 아니라 250개 시군구로 들어가는 목차다.
   *
   * next/link가 아니라 평범한 `<a>`인 것은 의도다. Link는 화면에 들어온 링크를
   * 미리 받아 두는데, 여기서는 그게 홈을 열자마자 라우트 250개를 프리페치하는
   * 뜻이 된다. 지도는 눌러 보는 사람이 소수라 그 값이 전부 낭비다.
   */
  linkRegions?: boolean
  /**
   * 지형색 대신 지역마다 칠할 클래스(fill·stroke). 다녀온 곳 지도가 단계별 진하기로
   * 칠할 때 쓴다. 주면 각 path에 data-code가 붙는다 — 지도를 감싼 클라이언트 쪽이
   * 클릭 한 번을 위로 받아 어느 시군구인지 읽는다(path 250개에 핸들러를 달지 않는다).
   */
  regionFill?: (code: string) => string
}) {
  return (
    <g>
      {/* 바다. 아래로 갈수록 깊어져 다트가 대기하는 독이 먼바다로 읽힌다. */}
      <defs>
        <linearGradient id="terrain-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className="[stop-color:var(--color-terrain-sea)]" />
          <stop
            offset="100%"
            className="[stop-color:var(--color-terrain-sea-deep)]"
          />
        </linearGradient>
      </defs>
      <rect
        x={0}
        y={0}
        width={koreaMap.width}
        height={seaHeight}
        fill="url(#terrain-sea)"
      />

      {koreaMap.regions.map((region) => {
        if (regionFill) {
          return (
            <path
              key={region.code}
              d={region.path}
              data-code={region.code}
              className={cn(
                'transition-[fill] duration-300',
                regionFill(region.code),
              )}
              strokeWidth={1}
            />
          )
        }

        const isHit = region.code === highlightCode
        const shapeClass = cn(
          'stroke-surface transition-[fill] duration-300',
          isHit
            ? 'fill-map-hit'
            : GRADE_FILL[terrainGrade(region.province, region.name)],
          // 누를 수 있을 때만 손끝을 따라 색이 바뀐다. (DESIGN_SYSTEM §2)
          linkRegions &&
            'group-hover:fill-accent-soft group-focus-visible:fill-accent-soft',
        )

        if (!linkRegions) {
          return (
            <path
              key={region.code}
              d={region.path}
              className={shapeClass}
              strokeWidth={1}
            />
          )
        }

        return (
          // 이름은 aria-label로 준다. 도형만 있는 링크는 스크린리더에 이름 없는
          // 링크로 읽힌다. svg <title>을 쓰면 안 된다 — React 19가 <title>을 문서
          // 메타데이터로 보고 끌어올려서, svg 안에 빈 <title>만 250개 남는다.
          <a
            key={region.code}
            href={`/region/${region.code}`}
            aria-label={`${region.name} 가볼만한 곳`}
            className="group outline-none"
          >
            <path d={region.path} className={shapeClass} strokeWidth={1} />
          </a>
        )
      })}

      {/* 울릉도·독도 인셋. 본토에서 떨어져 있어 박스로 옮겨 그린다. */}
      {koreaMap.insets.map((inset) => (
        <g key={inset.label}>
          <rect
            x={inset.x}
            y={inset.y}
            width={inset.w}
            height={inset.h}
            rx={10}
            strokeDasharray="4 4"
            // line 토큰은 바다색과 명도가 거의 같아 안 보인다. 먹색을 옅게 쓴다.
            className="stroke-ink/25 fill-none"
          />
          <text
            x={inset.x + inset.w / 2}
            y={inset.y + inset.h + 26}
            textAnchor="middle"
            // svg 좌표계 글자라 화면에서는 지도 폭 비율만큼 줄어든다. 11이던 때는 홈
            // 지도(폭 384px)에서 5px도 안 돼 «▒▒▒»로 보였다. 모노는 한글 글리프가 없어
            // 폴백이 걸리므로 본문 서체로 쓴다.
            className="fill-ink/60 font-body text-[24px] font-semibold"
          >
            {inset.label}
          </text>
        </g>
      ))}
    </g>
  )
}
