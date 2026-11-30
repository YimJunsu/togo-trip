import type { Trip, VisitLevel, VisitMark } from '@/lib/data/types'
import { MAX_VISIT_LEVEL } from './levels.ts'

/**
 * 마무리한 여행 하나가 그 시군구에 주는 단계. 하루짜리면 3 여행, 이틀 이상이면
 * 4 숙박이다. 날짜만으로 판단한다 — 숙소 기록이 따로 없어서다.
 */
export function autoLevelForTrip(
  trip: Pick<Trip, 'startDate' | 'endDate'>,
): 3 | 4 {
  return trip.endDate > trip.startDate ? 4 : 3
}

export type VisitTrip = Pick<
  Trip,
  'id' | 'name' | 'startDate' | 'endDate' | 'regionCode' | 'finishedAt'
>

export type RegionVisit = {
  /** 지도에 칠하는 값 = max(manual, auto). */
  level: VisitLevel
  manualLevel: VisitLevel
  autoLevel: VisitLevel
  /** 이 시군구로 다녀온(마무리한) 여행방. 최근 출발 순. 방문 횟수는 이 길이다. */
  trips: Pick<Trip, 'id' | 'name' | 'startDate' | 'endDate'>[]
}

export type VisitMap = {
  regions: Record<string, RegionVisit>
  /** 단계 합. 250곳 × 4 = 1000점 만점. */
  score: number
  maxScore: number
  /** 단계별 시군구 수. 0은 미방문. */
  counts: Record<VisitLevel, number>
}

/**
 * 손으로 칠한 단계와 마무리한 여행을 합쳐 지도 한 장을 만든다.
 *
 * 자동 단계를 저장하지 않고 여기서 매번 계산하는 이유: 마무리 취소·정산 취소·지역
 * 수정이 일어나면 저장해 둔 값을 같이 고쳐야 하고, 한 곳만 빠져도 안 간 곳이 칠해진
 * 채 남는다. 여행방이 원본이면 그런 어긋남이 생길 자리가 없다.
 *
 * 큰 쪽을 쓰므로 자동 반영은 손으로 칠한 단계를 낮추지 않는다. 반대로 손으로는 자동
 * 단계 아래로 내릴 수 없다 — 그 여행방을 마무리했다는 사실이 남아 있는 한 다녀온 곳이다.
 *
 * regionCodes 밖의 코드(지도에 없는 값)는 버린다.
 */
export function buildVisitMap(
  regionCodes: readonly string[],
  marks: readonly Pick<VisitMark, 'regionCode' | 'level'>[],
  trips: readonly VisitTrip[],
): VisitMap {
  const regions: Record<string, RegionVisit> = {}
  for (const code of regionCodes) {
    regions[code] = { level: 0, manualLevel: 0, autoLevel: 0, trips: [] }
  }

  for (const mark of marks) {
    const region = regions[mark.regionCode]
    if (region) region.manualLevel = mark.level
  }

  const finished = trips
    .filter((t) => t.finishedAt && t.regionCode && regions[t.regionCode])
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
  for (const trip of finished) {
    const region = regions[trip.regionCode!]!
    region.autoLevel = Math.max(
      region.autoLevel,
      autoLevelForTrip(trip),
    ) as VisitLevel
    region.trips.push({
      id: trip.id,
      name: trip.name,
      startDate: trip.startDate,
      endDate: trip.endDate,
    })
  }

  const counts: Record<VisitLevel, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 }
  let score = 0
  for (const region of Object.values(regions)) {
    region.level = Math.max(region.manualLevel, region.autoLevel) as VisitLevel
    counts[region.level] += 1
    score += region.level
  }

  return {
    regions,
    score,
    maxScore: regionCodes.length * MAX_VISIT_LEVEL,
    counts,
  }
}

export type ViewBox = { x: number; y: number; w: number; h: number }

/**
 * 시도 하나를 확대할 viewBox. 시군구 대표점(anchor)을 감싸고 pad만큼 넓힌 뒤,
 * 지도 전체와 같은 가로세로 비율로 맞춘다 — 비율이 바뀌면 svg 높이가 바뀌어 확대할
 * 때마다 아래 목록이 위아래로 튄다.
 *
 * 대표점은 도형 안쪽 한 점이라 경계가 pad 밖으로 조금 나갈 수 있다. path를 풀어 정확한
 * 경계를 재는 대신 pad를 넉넉히 둔다.
 */
export function fitViewBox(
  points: readonly (readonly [number, number])[],
  frame: { width: number; height: number },
  pad = 60,
  minSize = 160,
): ViewBox {
  const full = { x: 0, y: 0, w: frame.width, h: frame.height }
  if (points.length === 0) return full

  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const minX = Math.min(...xs) - pad
  const maxX = Math.max(...xs) + pad
  const minY = Math.min(...ys) - pad
  const maxY = Math.max(...ys) + pad

  let w = Math.max(maxX - minX, minSize)
  let h = Math.max(maxY - minY, minSize)
  const aspect = frame.width / frame.height
  if (w / h < aspect) w = h * aspect
  else h = w / aspect

  if (w >= frame.width || h >= frame.height) return full

  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const x = Math.min(Math.max(cx - w / 2, 0), frame.width - w)
  const y = Math.min(Math.max(cy - h / 2, 0), frame.height - h)
  return { x, y, w, h }
}
