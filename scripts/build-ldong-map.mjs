// @ts-check
/**
 * 통계청 시군구 코드 ↔ TourAPI 법정동 코드 매핑을 만든다.
 *
 * 왜 다시 만드나: 2026-11경부터 TourAPI(KorService2)의 areaBasedList2가 옛 지역코드
 * (areaCode/sigunguCode) 조회에 0건을 준다. 법정동 코드(lDongRegnCd/lDongSignguCd)로만
 * 받을 수 있다. 실측(2026-12-18) 부평구: areaCode=2&sigunguCode=6 → 0건,
 * lDongRegnCd=28&lDongSignguCd=237 → 18건. 옛 매핑(build-tour-area-map.mjs)은 seed의
 * 출처 기록으로만 남는다.
 *
 * 법정동 체계는 통합시를 구 단위로 나눠 준다. 그래서 옛 체계에서 30개 시군구가 12개
 * 지역을 공유하던 문제가 사라지고 구마다 자기 목록을 받는다.
 *
 * 반대로 우리 표(korea-sigungu.json)가 시 하나로 두는데 TourAPI가 구로 쪼갠 곳(부천시·
 * 화성시)이 있다. 상위 시 코드로 물으면 0건이거나 일부만 온다 — 실측: 부천시(190) 0건,
 * 원미구(192) 21건 / 화성시(590) 3건, 만세구(591) 65건. 그래서 하위 구가 있는 시는
 * 구 전부를 매핑하고, 적재가 구마다 받아 합친다.
 *
 * 실행: node --env-file=.env.local scripts/build-ldong-map.mjs
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import korea from '../lib/geo/korea-sigungu.json' with { type: 'json' }

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = 'https://apis.data.go.kr/B551011/KorService2'
const KEY = process.env.TOUR_API_KEY

if (!KEY) {
  console.error('TOUR_API_KEY가 없다. --env-file=.env.local 을 붙였는지 확인한다.')
  process.exit(1)
}

/** korea-sigungu.json의 province → TourAPI 법정동 시도명. */
const PROVINCE_ALIAS = {
  서울특별시: '서울특별시',
  부산광역시: '부산광역시',
  대구광역시: '대구광역시',
  인천광역시: '인천광역시',
  // TourAPI는 광주광역시와 전라남도를 «전남광주통합특별시»(12) 하나로 준다.
  // 광주의 구(동구·서구…)와 전남의 시군 이름이 겹치지 않아 이름으로 가를 수 있다.
  광주광역시: '전남광주통합특별시',
  전라남도: '전남광주통합특별시',
  대전광역시: '대전광역시',
  울산광역시: '울산광역시',
  경기도: '경기도',
  강원특별자치도: '강원특별자치도',
  충청북도: '충청북도',
  충청남도: '충청남도',
  전북특별자치도: '전북특별자치도',
  경상북도: '경상북도',
  경상남도: '경상남도',
  제주특별자치도: '제주특별자치도',
}

/**
 * 이름 대조가 안 되는 건. 값은 [시도명, 시군구명들] — 코드를 손으로 적지 않고 이름으로
 * 적어 두면 TourAPI가 코드를 바꿔도 스크립트를 다시 돌리면 따라간다.
 *
 * 우리 표(korea-sigungu.json)는 개편 전 행정구역이다. 개편으로 쪼개지거나 합쳐진 곳은
 * 옛 구역에 걸친 새 구를 전부 적는다. 같은 새 구를 두 옛 구가 함께 가지면(제물포구)
 * 두 페이지에 같은 목록이 뜬다 — 복합키라 서로 덮어쓰지는 않는다.
 */
const MANUAL_NAMES = {
  '23030': ['인천광역시', ['미추홀구']], // 인천 남구 — 2018년 미추홀구로 개칭
  // 인천 2026-07 개편: 중구 내륙+동구 → 제물포구, 중구 영종 → 영종구, 서구 → 서해구·검단구.
  '23010': ['인천광역시', ['제물포구', '영종구']], // 인천 중구
  '23020': ['인천광역시', ['제물포구']], // 인천 동구
  '23080': ['인천광역시', ['서해구', '검단구']], // 인천 서구
  '37310': ['대구광역시', ['군위군']], // 군위군 — 2023년 대구 편입. 우리 표는 아직 경북
}

async function fetchLdongList() {
  const url = new URL(`${BASE}/ldongCode2`)
  for (const [k, v] of Object.entries({
    serviceKey: KEY,
    MobileOS: 'ETC',
    MobileApp: 'togo-trip',
    _type: 'json',
    numOfRows: '1000',
    pageNo: '1',
    lDongListYn: 'Y',
  })) {
    url.searchParams.set(k, v)
  }
  const text = await (await fetch(url)).text()
  if (text.trimStart().startsWith('<')) {
    throw new Error(`XML 응답 — 키가 잘못됐거나 한도를 넘었다:\n${text.slice(0, 400)}`)
  }
  const body = JSON.parse(text)?.response?.body
  const items = body?.items?.item
  if (!items) throw new Error('ldongCode2 응답이 비었다')
  return Array.isArray(items) ? items : [items]
}

/** "수원시 장안구"와 "수원시장안구"를 같은 것으로 본다. */
const normalize = (name) => name.replace(/\s+/g, '')

const list = await fetchLdongList()
console.log(`법정동 시군구 ${list.length}건`)

/** 시도명 → 그 시도의 법정동 시군구 행 */
const byProvince = new Map()
for (const row of list) {
  const rows = byProvince.get(row.lDongRegnNm) ?? []
  rows.push(row)
  byProvince.set(row.lDongRegnNm, rows)
}

const map = {}
const failed = []

for (const region of korea.regions) {
  // 세종은 시도 자체가 하나의 법정동 코드(36110)이고 하위 시군구가 없다.
  if (region.province === '세종특별자치시') {
    const sejong = list.find((r) => r.lDongRegnNm === '세종특별자치시')
    if (!sejong) {
      failed.push(`${region.code} 세종 — 목록에 없음`)
      continue
    }
    map[region.code] = [{ regn: String(sejong.lDongRegnCd), signgu: null }]
    continue
  }

  const manual = MANUAL_NAMES[region.code]
  const provinceName = manual ? manual[0] : PROVINCE_ALIAS[region.province]
  const names = manual ? manual[1] : [region.name]
  const rows = byProvince.get(provinceName)
  if (!rows) {
    failed.push(`${region.province} ${region.name} (${region.code}) — 시도 없음: ${provinceName}`)
    continue
  }

  const targets = []
  for (const name of names) {
    const key = normalize(name)
    const exact = rows.filter((r) => normalize(r.lDongSignguNm) === key)
    if (exact.length !== 1) {
      failed.push(`${region.province} ${region.name} (${region.code}) — «${name}» 정확 일치 ${exact.length}건`)
      continue
    }
    // 하위 구가 있으면 구 전부를 쓴다 — 상위 시 코드는 0건이거나 일부만 준다(머리말).
    const prefix = `${exact[0].lDongSignguNm} `
    const children = rows.filter((r) => r.lDongSignguNm.startsWith(prefix))
    targets.push(...(children.length > 0 ? children : exact))
  }
  if (targets.length === 0) continue

  map[region.code] = targets.map((r) => ({
    regn: String(r.lDongRegnCd),
    signgu: String(r.lDongSignguCd),
  }))
}

// 실패가 하나라도 있으면 쓰지 않는다. 부분 결과가 검증된 매핑을 덮어쓰면 안 된다.
if (failed.length > 0) {
  console.error(`\n대조 실패 ${failed.length}건 — MANUAL_NAMES에 채운 뒤 다시 돌린다:`)
  for (const f of failed) console.error(`  ${f}`)
  process.exit(1)
}

const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(join(ROOT, 'lib/geo/ldong-map.json'), JSON.stringify(sorted, null, 2) + '\n', 'utf8')
const multi = Object.entries(sorted).filter(([, v]) => v.length > 1)
console.log(`\nlib/geo/ldong-map.json 에 ${Object.keys(sorted).length}건 기록.`)
console.log(`구를 합치는 시: ${multi.map(([k, v]) => `${k}(${v.length})`).join(', ') || '없음'}`)
