'use client'

import { useEffect, useState } from 'react'
import { useSession } from '@/components/auth/SessionProvider'

type MockAccount = { id: string; name: string }

/**
 * 테스트 모드 바 (lib/testMode.ts). seed 계정을 바로 갈아타고 mock 데이터를 초기화한다.
 *
 * 어느 갈래에도 속하지 않는 개발 도구라 일부러 `ink` 면 하나로만 칠했다. 화면의
 * 코발트·산호와 겹치면 어떤 것이 앱이고 어떤 것이 도구인지 헷갈린다.
 * 전환 뒤에는 전체 새로고침한다 — 서버 컴포넌트가 이전 사용자로 렌더된 채 남는다.
 */
export function TestModeBar() {
  const { name } = useSession()
  const [accounts, setAccounts] = useState<MockAccount[]>([])
  const [isBusy, setIsBusy] = useState(false)

  useEffect(() => {
    fetch('/api/test-mode')
      .then((res) => (res.ok ? res.json() : []))
      .then(setAccounts)
      .catch(() => setAccounts([]))
  }, [])

  async function post(body: object) {
    setIsBusy(true)
    try {
      await fetch('/api/test-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      window.location.reload()
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <details className="bg-ink text-paper rounded-inner shadow-lift fixed top-16 right-3 z-40 text-xs">
      <summary className="cursor-pointer px-3 py-2 font-mono tracking-widest select-none">
        TEST · {name ?? '비로그인'}
      </summary>
      <div className="flex flex-col gap-2 px-3 pb-3">
        <label className="flex flex-col gap-1">
          <span className="text-paper/70">계정 전환</span>
          <select
            className="bg-paper text-ink rounded-inner min-h-10 px-2"
            value=""
            disabled={isBusy}
            onChange={(e) => post({ action: 'switch', userId: e.target.value })}
          >
            <option value="" disabled>
              고르기
            </option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.id})
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => {
            if (confirm('여행방·지출·정산을 seed로 되돌릴까요?')) {
              post({ action: 'reset' })
            }
          }}
          className="border-paper/40 rounded-inner min-h-10 border px-2"
        >
          데이터 초기화
        </button>
      </div>
    </details>
  )
}
