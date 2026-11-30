import Link from 'next/link'
import { actionButtonClass } from '@/components/dashboard/ActionButton'
import { KoreaMapLayer } from '@/components/dashboard/KoreaMapLayer'
import { VisitLegend } from '@/components/dashboard/VisitLegend'
import type { VisitLevel } from '@/lib/data/types'
import { koreaMap } from '@/lib/geo/koreaMap'
import { VISIT_FILL } from '@/lib/visits/levels'
import { cn } from '@/lib/utils/cn'

/**
 * 비회원이 /visited를 열면 보는 홍보. 지도는 예시다 — 실제 기록처럼 보이지 않게
 * 제목과 캡션에 «예시»를 적는다.
 *
 * 예시 칠은 한 사람이 몇 년간 다녔을 법한 곳을 손으로 고른 것이다. 무작위로 칠하면
 * 섬 하나·산골 하나씩 흩어져 «어디를 다녀왔다»는 이야기가 안 읽힌다.
 */
const SAMPLE: Record<string, VisitLevel> = {
  '32030': 4, // 강릉
  '32060': 4, // 속초
  '32410': 3, // 양양
  '32010': 2, // 춘천
  '31370': 1, // 가평
  '37020': 4, // 경주
  '37040': 3, // 안동
  '21090': 4, // 해운대
  '38050': 3, // 통영
  '38350': 2, // 남해
  '36020': 4, // 여수
  '36030': 2, // 순천
  '34020': 3, // 공주
  '34380': 1, // 태안
  '39010': 4, // 제주시
  '39020': 4, // 서귀포
}

const SAMPLE_SCORE = Object.values(SAMPLE).reduce<number>((a, b) => a + b, 0)

export function VisitedPromo() {
  const height = koreaMap.height - koreaMap.dock

  return (
    <div className="flex flex-col gap-6">
      <header className="rounded-card border-line bg-surface shadow-soft border p-6">
        <p className="text-accent mb-2 text-xs font-semibold">회원 전용</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          가입하면 다녀온 곳을 지도에 칠할 수 있어요
        </h1>
        <p className="text-muted mt-2 text-sm leading-relaxed">
          여행방에서 여행을 마무리하면 그 시군구가 자동으로 칠해지고, 예전에
          다녀온 곳은 직접 칠해요. 전국 250개 시군구를 숙박·여행·들름·지나감 네
          단계로 나눠 1000점 만점으로 셉니다.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Link href="/signup" className={actionButtonClass({ tone: 'ink' })}>
            무료로 가입하기
          </Link>
          <Link href="/login" className={actionButtonClass({ tone: 'quiet' })}>
            로그인
          </Link>
        </div>
      </header>

      <figure className="rounded-card border-line bg-surface shadow-soft overflow-hidden border">
        <div className="from-terrain-sea to-terrain-sea-deep bg-linear-to-b">
          <svg
            viewBox={`0 0 ${koreaMap.width} ${height}`}
            className="mx-auto block w-full max-w-md"
            role="img"
            aria-label={`예시 지도. 강릉·경주·여수·제주 등 ${Object.keys(SAMPLE).length}곳이 칠해져 있습니다.`}
          >
            <KoreaMapLayer
              seaHeight={height}
              regionFill={(code) =>
                cn(VISIT_FILL[SAMPLE[code] ?? 0], 'stroke-ink/15')
              }
            />
          </svg>
        </div>
        <figcaption className="text-muted px-5 py-4 text-sm">
          예시 · {SAMPLE_SCORE} / 1000점
        </figcaption>
      </figure>

      <VisitLegend />
    </div>
  )
}
