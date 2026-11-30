'use client'

import { useState } from 'react'
import Link from 'next/link'
import { XIcon } from '@phosphor-icons/react'
import { ActionButton } from '@/components/dashboard/ActionButton'
import { PrivacySummary } from '@/components/legal/PrivacySummary'
import { Sheet } from '@/components/ui/Sheet'

type Props = {
  errors: { agreeTerms?: string; agreePrivacy?: string }
  /** 오류로 돌아왔을 때 이미 체크했던 항목. 폼 리셋이 동의를 지우지 않게 한다. */
  defaultChecked?: { agreeTerms?: boolean; agreePrivacy?: boolean }
}

/**
 * 가입 동의 항목.
 *
 * 필수 동의를 하나로 묶지 않고 약관·개인정보로 나눈다. 개인정보 보호법은 필수 동의를
 * 항목별로 구분해 받도록 하고, 묶어 받으면 동의 자체가 무효가 될 수 있다.
 *
 * 개인정보 항목은 링크만 걸지 않고 그 자리에서 내용을 띄운다 — 무엇을 왜 얼마나
 * 가져가는지가 동의 버튼 옆에 있어야 실질적인 동의가 된다.
 */
export function ConsentFields({ errors, defaultChecked = {} }: Props) {
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false)

  return (
    <>
      <div className="bg-surface rounded-card border-line divide-line shadow-soft divide-y border">
        <ConsentRow
          name="agreeTerms"
          label="이용약관 동의"
          defaultChecked={defaultChecked.agreeTerms}
          error={errors.agreeTerms}
          aside={
            <Link
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted hover:text-ink shrink-0 text-xs underline underline-offset-2"
            >
              전문 보기
            </Link>
          }
        />

        <ConsentRow
          name="agreePrivacy"
          label="개인정보 수집·이용 동의"
          defaultChecked={defaultChecked.agreePrivacy}
          error={errors.agreePrivacy}
          aside={
            <button
              type="button"
              onClick={() => setIsPrivacyOpen(true)}
              className="text-muted hover:text-ink shrink-0 text-xs underline underline-offset-2"
            >
              내용 보기
            </button>
          }
        />
      </div>

      <PrivacySheet
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
      />
    </>
  )
}

/**
 * 개인정보 수집·이용 안내. 예전에는 가운데 뜨는 모달이었는데, 이 서비스의 오버레이는
 * 아래에서 올라오는 시트 하나뿐이다(DESIGN_SYSTEM §2) — 모양이 둘이면 닫는 법도 둘이 된다.
 * 손잡이로 끌어내리기·Esc·백드롭은 Sheet가 맡는다.
 *
 * 이 시트는 가입 <form> 안에 있다. 안쪽 버튼은 type="button"이어야 한다 —
 * ActionButton(Button)은 기본값이 button이고, 날것의 <button>에는 직접 붙인다.
 */
function PrivacySheet({
  isOpen,
  onClose,
}: {
  isOpen: boolean
  onClose: () => void
}) {
  return (
    <Sheet isOpen={isOpen} onClose={onClose} label="개인정보 수집·이용 안내">
      <header className="border-line flex items-center justify-between gap-3 border-b px-5 pb-3">
        <h2 className="font-display text-base font-semibold tracking-tight">
          개인정보 수집·이용 안내
        </h2>
        <button
          type="button"
          aria-label="닫기"
          onClick={onClose}
          className="text-muted hover:text-ink hover:bg-paper -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full transition duration-200"
        >
          <XIcon size={18} weight="bold" aria-hidden />
        </button>
      </header>

      <div className="px-5 py-4">
        <PrivacySummary />
        <Link
          href="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted hover:text-ink mt-3 inline-block text-xs underline underline-offset-2"
        >
          개인정보처리방침 전문 보기
        </Link>
      </div>

      <footer className="border-line border-t px-5 py-4">
        <ActionButton tone="ink" className="w-full" onClick={onClose}>
          확인
        </ActionButton>
      </footer>
    </Sheet>
  )
}

function ConsentRow({
  name,
  label,
  error,
  aside,
  defaultChecked,
}: {
  name: string
  label: string
  error?: string
  aside?: React.ReactNode
  defaultChecked?: boolean
}) {
  const errorId = error ? `${name}-error` : undefined

  return (
    <div className="px-5 py-3.5">
      <div className="flex items-center gap-3">
        <label className="flex min-w-0 flex-1 items-center gap-2.5">
          <input
            type="checkbox"
            name={name}
            defaultChecked={defaultChecked}
            aria-describedby={errorId}
            aria-invalid={error ? true : undefined}
            className="accent-ink size-4 shrink-0"
          />
          <span className="text-sm font-medium">
            {label}
            <span className="text-danger ml-1">(필수)</span>
          </span>
        </label>
        {aside}
      </div>

      {error && (
        <p id={errorId} className="text-danger mt-1.5 text-xs">
          {error}
        </p>
      )}
    </div>
  )
}
