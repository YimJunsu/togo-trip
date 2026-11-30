'use client'

import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

/** 이만큼 끌어내리면 놓았을 때 닫힌다. 시트 높이의 비율과 둘 중 작은 쪽. */
const CLOSE_DISTANCE = 96
const CLOSE_RATIO = 0.25
/** 짧게 휙 내리는 손짓(px/ms). 거리가 모자라도 이 속도면 닫는다. */
const CLOSE_VELOCITY = 0.6
/** 놓은 뒤 밀려 내려가거나 되돌아오는 시간. DESIGN_SYSTEM §5의 상호작용 전이와 같다. */
const SETTLE_MS = 200

type Drag = { startY: number; startAt: number; pointerId: number }

/**
 * 아래에서 올라오는 시트.
 *
 * 네이티브 <dialog>의 showModal()을 쓴다 — 포커스 트랩, Esc로 닫기, 백드롭,
 * 최상위 레이어를 브라우저가 이미 갖고 있다. 이 프로젝트의 첫 오버레이인데,
 * 그것들을 직접 만들면 포털·포커스 관리 코드가 통째로 따라온다.
 *
 * 위쪽 손잡이를 잡고 끌어내리면 닫힌다. 모바일에서 바텀시트를 닫는 가장 익숙한
 * 손짓인데, 손잡이가 없던 때는 백드롭을 정확히 눌러야만 닫혀 «갇힌 화면»처럼 보였다.
 * 끌기는 손잡이 줄에서만 시작한다 — 시트 안에는 날짜 휠처럼 스스로 세로로 스크롤하는
 * 내용이 있어, 시트 전체를 끌게 하면 그 스크롤과 손짓이 부딪힌다.
 *
 * 끄는 동안의 이동은 transform이 아니라 `translate` 속성으로 준다. 등장 애니메이션
 * (animate-rise)이 fill-mode both라 끝난 뒤에도 transform: none을 붙들고 있어,
 * transform을 인라인으로 줘도 덮이지 않는다. translate는 별개 속성이라 함께 산다.
 *
 * 안에 무엇이 들어오는지는 모른다. 껍데기만 맡는다.
 */
export function Sheet({
  isOpen,
  onClose,
  label,
  children,
}: {
  isOpen: boolean
  /** Esc·백드롭 클릭·끌어내리기로도 불린다. 호출부가 isOpen을 내려야 실제로 닫힌다. */
  onClose: () => void
  /** 스크린리더가 읽을 시트 이름. */
  label: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const drag = useRef<Drag | null>(null)
  const [offset, setOffset] = useState(0)
  const [isSettling, setIsSettling] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (isOpen && !el.open) {
      // 지난번에 끌어내려 닫았으면 그 자리에서 다시 떠오르지 않게 되돌린다.
      setOffset(0)
      setIsSettling(false)
      el.showModal()
    }
    if (!isOpen && el.open) el.close()
  }, [isOpen])

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || isSettling) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      startY: event.clientY,
      startAt: event.timeStamp,
      pointerId: event.pointerId,
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== event.pointerId) return
    // 위로는 따라가지 않는다. 시트는 이미 가장 높이 떠 있다.
    setOffset(Math.max(0, event.clientY - d.startY))
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== event.pointerId) return
    drag.current = null

    const distance = Math.max(0, event.clientY - d.startY)
    const elapsed = Math.max(1, event.timeStamp - d.startAt)
    const height = ref.current?.offsetHeight ?? 0
    const shouldClose =
      event.type === 'pointerup' &&
      (distance > Math.min(CLOSE_DISTANCE, height * CLOSE_RATIO) ||
        (distance > 16 && distance / elapsed > CLOSE_VELOCITY))

    setIsSettling(true)
    if (shouldClose) {
      // 끝까지 밀어 내린 뒤 닫는다. 그 자리에서 사라지면 손을 놓는 순간 툭 끊겨 보인다.
      setOffset(height)
      window.setTimeout(onClose, SETTLE_MS)
    } else {
      setOffset(0)
      window.setTimeout(() => setIsSettling(false), SETTLE_MS)
    }
  }

  return (
    <dialog
      ref={ref}
      aria-label={label}
      // Esc는 cancel 다음 close를 부른다. close 하나만 들으면 둘 다 잡힌다.
      onClose={onClose}
      // ::backdrop 클릭은 dialog 자신을 target으로 온다. 내용은 자식이라 걸리지 않는다.
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      style={{ translate: offset ? `0 ${offset}px` : undefined }}
      className={cn(
        'rounded-t-card border-line bg-surface shadow-lift animate-rise backdrop:bg-ink/40 mx-auto mt-auto mb-0 w-full max-w-lg border p-0',
        // 화면보다 길어지면 시트가 위로 넘쳐 손잡이가 화면 밖으로 나간다. 높이를 묶고 안을
        // 스크롤한다. 닫힌 dialog는 display:none이어야 하므로 flex는 열렸을 때만 준다.
        'max-h-[85dvh] flex-col open:flex',
        isSettling && 'transition-[translate] duration-200 ease-out',
      )}
    >
      {/*
        손잡이. 끄는 손짓만 받는 그림이라 스크린리더에서는 숨긴다 — 같은 일을 Esc와
        각 시트의 닫기 버튼이 한다. 손가락이 닿을 높이(h-7)를 확보하고 막대는 가운데 작게.
        touch-none: 끄는 동안 브라우저가 페이지 스크롤로 가로채지 않게 한다.
      */}
      <div
        aria-hidden
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className="flex h-7 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
      >
        <span className="bg-line h-1.5 w-10 rounded-full" />
      </div>

      {/*
        열려 있을 때만 그린다. 닫힌 dialog 안은 display:none이라 자식이 크기를
        잴 수 없고, 스크롤 위치를 맞춰야 하는 휠이 0에서 시작해 버린다.
      */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        {isOpen ? children : null}
      </div>
    </dialog>
  )
}
