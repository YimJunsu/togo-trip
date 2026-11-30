'use client'

import { useMemo, useState } from 'react'
import { Field } from '@/components/ui/Field'
import type { SigunguOption } from '@/lib/geo/sigungu'
import { cn } from '@/lib/utils/cn'

const SELECT =
  'rounded-inner bg-surface w-full border px-4 py-3 transition duration-200 ease-out outline-none focus:border-ink'

/**
 * 여행지 시군구 고르기. 시도 → 시군구 두 단계 네이티브 select다.
 *
 * 글자로 받지 않는 이유: 다녀온 곳 지도가 이 방의 지역을 칠하려면 어느 시군구인지
 * 기계가 알아야 한다. «강원 강릉»·«강릉»·«강릉시»를 같은 곳으로 맞추는 일을 나중에
 * 하느니 처음부터 코드로 받는다. 250개를 한 목록에 펼치면 고르기 어려워 시도로 먼저 좁힌다.
 *
 * 폼 값은 시군구 select의 `regionCode` 하나다. 표시 글자는 서버가 코드에서 만든다.
 */
export function RegionPicker({
  options,
  defaultCode,
  error,
}: {
  /** 서버 컴포넌트가 lib/geo/sigungu.ts에서 꺼내 넘긴다 — 지도 JSON을 번들에 싣지 않으려고. */
  options: readonly SigunguOption[]
  defaultCode?: string
  error?: string
}) {
  const provinces = useMemo(
    () => [...new Set(options.map((o) => o.province))],
    [options],
  )
  const initial = options.find((o) => o.code === defaultCode)
  const [province, setProvince] = useState(initial?.province ?? '')
  const [code, setCode] = useState(initial?.code ?? '')

  const inProvince = options.filter((o) => o.province === province)

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field
        label="시도"
        labelClassName="font-display font-medium"
        errorClassName="text-danger font-normal"
      >
        {(props) => (
          <select
            {...props}
            value={province}
            onChange={(event) => {
              setProvince(event.target.value)
              // 다른 시도의 시군구가 남아 있으면 «경기도 / 강릉시» 같은 조합이 제출된다.
              setCode('')
            }}
            className={cn(SELECT, 'border-line')}
          >
            <option value="">시도 선택</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        label="시군구"
        hint="여행을 마무리하면 이 시군구를 다녀온 곳으로 기록합니다."
        error={error}
        labelClassName="font-display font-medium"
        hintClassName="text-muted opacity-100"
        errorClassName="text-danger font-normal"
      >
        {(props) => (
          <select
            {...props}
            name="regionCode"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            disabled={!province}
            className={cn(
              SELECT,
              error ? 'border-danger' : 'border-line',
              'disabled:text-muted disabled:opacity-60',
            )}
          >
            <option value="">
              {province ? '시군구 선택' : '시도부터 고르세요'}
            </option>
            {inProvince.map((o) => (
              <option key={o.code} value={o.code}>
                {o.name}
              </option>
            ))}
          </select>
        )}
      </Field>
    </div>
  )
}
