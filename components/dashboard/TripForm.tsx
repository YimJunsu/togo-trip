'use client'

import { useActionState, useState } from 'react'
import { ActionButton } from '@/components/dashboard/ActionButton'
import { FilterChip } from '@/components/dashboard/FilterChip'
import { RegionPicker } from '@/components/dashboard/RegionPicker'
import { TextField } from '@/components/dashboard/TextField'
import type { DestinationTheme } from '@/lib/data/types'
import type { SigunguOption } from '@/lib/geo/sigungu'
import {
  createTripAction,
  updateTripAction,
  type TripFormState,
} from '@/lib/trips/actions'
import { TRIP_TEXT_MAX } from '@/lib/trips/validate'
import { THEME_LABEL, THEME_ORDER } from '@/lib/utils/labels'

const EMPTY: TripFormState = {}

/** 폼에 미리 채워 둘 값. 만들기는 여행지 뽑기 결과에서, 고치기는 지금 방에서 온다. */
export type TripFormDefaults = {
  name?: string
  regionCode?: string
  startDate?: string
  endDate?: string
  coverTheme?: DestinationTheme
}

/**
 * 여행방 만들기·고치기 폼. 둘은 입력칸도 검증(lib/trips/validate.ts)도 같고,
 * 어느 액션을 부르는지와 버튼 문구만 다르다. 폼을 둘로 두면 칸 하나 늘릴 때 한쪽을 잊는다.
 */
export function TripForm({
  tripId,
  defaults = {},
  sigunguOptions,
}: {
  /** 있으면 고치기, 없으면 만들기. */
  tripId?: string
  defaults?: TripFormDefaults
  sigunguOptions: readonly SigunguOption[]
}) {
  const action = tripId ? updateTripAction.bind(null, tripId) : createTripAction
  const [state, formAction, isPending] = useActionState(action, EMPTY)
  const [coverTheme, setCoverTheme] = useState<DestinationTheme>(
    defaults.coverTheme ?? 'sea',
  )
  const errors = state.errors ?? {}
  // React 19는 액션이 끝나면 폼을 defaultValue로 리셋한다. 검증에 걸려 돌아온 값을
  // defaultValue로 다시 꽂아 두어야 그 리셋이 입력을 지우지 않는다.
  const values = state.values ?? {}
  const isEdit = Boolean(tripId)

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      <TextField
        label="여행방 이름"
        name="name"
        defaultValue={values.name ?? defaults.name}
        placeholder="강릉 여름바다"
        maxLength={TRIP_TEXT_MAX}
        error={errors.name}
      />
      <RegionPicker
        options={sigunguOptions}
        defaultCode={values.regionCode || defaults.regionCode}
        error={errors.regionCode}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField
          label="출발"
          name="startDate"
          defaultValue={values.startDate ?? defaults.startDate}
          type="date"
          error={errors.startDate}
        />
        <TextField
          label="도착"
          name="endDate"
          defaultValue={values.endDate ?? defaults.endDate}
          type="date"
          error={errors.endDate}
        />
      </div>

      <fieldset>
        <legend className="text-muted mb-2 text-sm font-medium">
          커버 테마
        </legend>
        <div className="flex flex-wrap gap-2">
          {THEME_ORDER.map((theme) => (
            <FilterChip
              key={theme}
              label={THEME_LABEL[theme]}
              isSelected={coverTheme === theme}
              onToggle={() => setCoverTheme(theme)}
            />
          ))}
        </div>
      </fieldset>
      {/* FilterChip은 버튼이라 폼 값이 되지 않는다. 선택값만 따로 실어 보낸다. */}
      <input type="hidden" name="coverTheme" value={coverTheme} />

      {state.message ? (
        <p role="alert" className="text-danger text-sm">
          {state.message}
        </p>
      ) : null}

      <ActionButton type="submit" tone="ink" size="lg" disabled={isPending}>
        {isPending
          ? isEdit
            ? '저장하는 중…'
            : '만드는 중…'
          : isEdit
            ? '저장하기'
            : '여행방 만들기'}
      </ActionButton>
      <p className="text-muted text-xs">
        {isEdit
          ? '초대코드는 그대로입니다. 친구들은 다시 참여하지 않아도 됩니다.'
          : '만들면 초대코드가 발급됩니다. 친구에게 코드만 알려주면 됩니다.'}
      </p>
    </form>
  )
}
