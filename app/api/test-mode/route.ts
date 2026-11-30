import { NextResponse } from 'next/server'
import { createSession } from '@/lib/auth/session'
import { listMockAccounts } from '@/lib/data/mock/authRepo'
import { resetMockStore } from '@/lib/data/mock/store'
import { isTestMode } from '@/lib/testMode'

/**
 * 테스트 모드 전용 엔드포인트 (lib/testMode.ts).
 * 꺼져 있으면 404 — 이런 경로가 있다는 것 자체를 알리지 않는다.
 *
 * mock 전용 헬퍼를 lib/data/index.ts를 거치지 않고 직접 import한다. 이 라우트는
 * 데이터 소스가 mock일 때만 의미가 있고, Supabase 구현에는 대응물이 없어야 한다.
 */
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function GET() {
  if (!isTestMode) return new NextResponse(null, { status: 404 })
  return NextResponse.json(listMockAccounts(), { headers: NO_STORE })
}

export async function POST(request: Request) {
  if (!isTestMode) return new NextResponse(null, { status: 404 })

  const body = (await request.json().catch(() => null)) as {
    action?: string
    userId?: string
  } | null

  if (body?.action === 'switch' && typeof body.userId === 'string') {
    const exists = listMockAccounts().some((a) => a.id === body.userId)
    if (!exists) return NextResponse.json({ ok: false }, { status: 400 })
    await createSession(body.userId)
    return NextResponse.json({ ok: true }, { headers: NO_STORE })
  }

  if (body?.action === 'reset') {
    resetMockStore()
    return NextResponse.json({ ok: true }, { headers: NO_STORE })
  }

  return NextResponse.json({ ok: false }, { status: 400 })
}
