import type { VisitLevel } from '@/lib/data/types'

/**
 * 다녀온 곳 단계의 원본. 일본 앱 全国版経県値의 단계 구분을 빌렸고, 거기 있는 «거주»는
 * 뺐다 — 사는 곳은 여행이 아니고, 넣으면 한 곳만 5점이 돼 점수가 여행 기록이 아니라
 * 주소를 재게 된다 (2026-11-30 합의).
 *
 * 높은 단계부터 적는다. 범례와 단계 고르기 시트가 이 순서로 그린다.
 */
export const VISIT_LEVELS: readonly {
  level: VisitLevel
  label: string
  hint: string
}[] = [
  { level: 4, label: '숙박', hint: '하룻밤 이상 자고 왔어요' },
  { level: 3, label: '여행', hint: '당일로 둘러보고 왔어요' },
  { level: 2, label: '들름', hint: '잠깐 내려서 밥 먹고 걸었어요' },
  { level: 1, label: '지나감', hint: '차나 기차로 지나만 갔어요' },
  { level: 0, label: '미방문', hint: '아직 가 보지 않았어요' },
]

export function visitLabel(level: VisitLevel): string {
  return VISIT_LEVELS.find((l) => l.level === level)?.label ?? '미방문'
}

/**
 * 단계별 칠. 초록 한 색상의 진하기다(globals.css의 visit-*, DESIGN_SYSTEM §6).
 * 지도 svg 안과 범례 견본(svg)에서만 쓴다. 미방문은 칠하지 않는다.
 */
export const VISIT_FILL: Record<VisitLevel, string> = {
  0: 'fill-surface',
  1: 'fill-visit-1',
  2: 'fill-visit-2',
  3: 'fill-visit-3',
  4: 'fill-visit-4',
}

export const MAX_VISIT_LEVEL = 4

export function isVisitLevel(value: unknown): value is VisitLevel {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_VISIT_LEVEL
  )
}
