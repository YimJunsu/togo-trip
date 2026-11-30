import { KoreaMapLayer } from '@/components/dashboard/KoreaMapLayer'
import { VisitedPromo } from '@/components/dashboard/VisitedPromo'
import { VisitLegend } from '@/components/dashboard/VisitLegend'
import {
  VisitMapEditor,
  type VisitProvince,
} from '@/components/dashboard/VisitMapEditor'
import { getUser } from '@/lib/auth/session'
import { tripRepo, visitRepo } from '@/lib/data'
import { koreaMap } from '@/lib/geo/koreaMap'
import { pageMetadata } from '@/lib/seo/metadata'
import { PROVINCE_TO_REGION } from '@/lib/utils/labels'
import { VISIT_FILL } from '@/lib/visits/levels'
import { buildVisitMap } from '@/lib/visits/visits'
import { cn } from '@/lib/utils/cn'

// 개인 기록이라 색인하지 않는다. robots.ts에서도 막는다 (docs/SEO.md §4).
// 비회원에게는 홍보만 보이는데, 같은 내용이 홈에 서버 렌더로 있어 여기를 색인할 이유가 없다.
export const metadata = pageMetadata({
  title: '다녀온 곳 지도',
  description:
    '다녀온 시군구를 지도에 칠합니다. 마무리한 여행은 자동으로, 예전 여행은 직접 칠해 1000점 만점을 채워 보세요.',
  path: '/visited',
  noIndex: true,
})

const CODES = koreaMap.regions.map((r) => r.code)
// 다트 대기 바다(dock)는 이 지도에서 쓰지 않는다. HomeMapCard와 같은 이유로 잘라 낸다.
const FRAME = { width: koreaMap.width, height: koreaMap.height - koreaMap.dock }

/** 시도별로 묶는다. 순서는 지도 JSON(행정구역 코드 순)을 따른다. */
const PROVINCES: VisitProvince[] = (() => {
  const byName = new Map<string, VisitProvince>()
  for (const r of koreaMap.regions) {
    let group = byName.get(r.province)
    if (!group) {
      group = {
        name: r.province,
        short: PROVINCE_TO_REGION[r.province] ?? r.province,
        regions: [],
      }
      byName.set(r.province, group)
    }
    group.regions.push({ code: r.code, name: r.name, anchor: r.anchor })
  }
  return [...byName.values()]
})()

export default async function VisitedPage() {
  const me = await getUser()
  if (!me) return <VisitedPromo />

  const [marks, trips] = await Promise.all([
    visitRepo.listMine(me.id),
    tripRepo.list(me.id),
  ])
  const visitMap = buildVisitMap(CODES, marks, trips)
  const visitedCount = CODES.length - visitMap.counts[0]

  return (
    <div className="flex flex-col gap-6">
      <header className="rounded-card border-line bg-surface shadow-soft border p-6">
        <h1 className="text-muted text-sm">다녀온 곳 지도</h1>
        <p className="font-display mt-2 text-4xl font-bold tracking-tight tabular-nums">
          {visitMap.score}
          <span className="text-muted ml-1 text-lg font-medium">
            / {visitMap.maxScore}점
          </span>
        </p>
        <p className="text-muted mt-2 text-sm">
          전국 {CODES.length}개 시군구 중 {visitedCount}곳을 다녀왔어요.
        </p>
      </header>

      <section className="rounded-card border-line bg-surface shadow-soft overflow-hidden border pt-5">
        <VisitMapEditor
          frame={FRAME}
          provinces={PROVINCES}
          visits={visitMap.regions}
          map={
            <KoreaMapLayer
              seaHeight={FRAME.height}
              regionFill={(code) =>
                cn(
                  VISIT_FILL[visitMap.regions[code]?.level ?? 0],
                  'stroke-ink/15',
                )
              }
            />
          }
        />
      </section>

      <VisitLegend counts={visitMap.counts} />

      <section className="text-muted flex flex-col gap-2 px-1 text-sm leading-relaxed">
        <h2 className="text-ink font-semibold">어떻게 칠해지나요</h2>
        <p>
          여행방에서 지역(시군구)을 고르고 «여행 마무리»를 누르거나 정산을
          확정하면 그곳이 자동으로 칠해져요. 하루짜리 여행은 «여행», 이틀
          이상이면 «숙박»이에요. 같은 곳을 여러 번 다녀오면 횟수가 쌓여요.
        </p>
        <p>
          서비스를 쓰기 전에 다녀온 곳은 직접 칠하세요. 잠깐 들른 곳은 «들름»,
          차나 기차로 지나만 간 곳은 «지나감»이에요. 마무리를 취소하면 그
          여행에서 온 칠도 같이 빠져요.
        </p>
      </section>
    </div>
  )
}
