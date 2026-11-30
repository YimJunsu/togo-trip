import Link from 'next/link'
import Image from 'next/image'
import { HeaderAuth } from '@/components/auth/HeaderAuth'
import { SessionProvider } from '@/components/auth/SessionProvider'
import { InstallPrompt } from '@/components/layout/InstallPrompt'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteNav } from '@/components/layout/SiteNav'
import { NoticeProvider } from '@/components/ui/Notice'
import { TestModeBar } from '@/components/dev/TestModeBar'
import { isTestMode } from '@/lib/testMode'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    // 세션은 여기서 한 번만 조회해 헤더와 홈 인사말이 나눠 쓴다.
    // children은 서버에서 렌더된 그대로 통과하므로 본문은 계속 정적이다.
    <SessionProvider>
      <NoticeProvider>
        <a
          href="#main-content"
          className="bg-ink text-paper rounded-btn fixed top-2 left-4 z-50 -translate-y-24 px-4 py-3 focus:translate-y-0"
        >
          본문으로 건너뛰기
        </a>
        <header className="border-line bg-paper/80 sticky top-0 z-30 border-b backdrop-blur-md">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
            <Link
              href="/"
              className="font-display flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight"
            >
              <Image
                src="/icons/icon-192.png"
                alt=""
                width={28}
                height={28}
                className="rounded-inner"
              />
              투고트립
            </Link>
            {/* 데스크톱용 한 줄. 모바일에서는 display:none이고 아래 탭 바가 대신 선다. */}
            <SiteNav variant="inline" />
            <HeaderAuth />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mobile-nav-space mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-16 sm:pt-8"
        >
          {children}
        </main>

        <SiteFooter />

        {/*
          모바일 탭 바. 헤더 밖에 두는 것이 핵심이다 — 헤더의 backdrop-blur가
          position:fixed의 기준 상자를 만들어, 안에 두면 화면 아래가 아니라
          헤더 아래쪽에 박힌다. (components/layout/SiteNav.tsx 주석)
        */}
        <SiteNav variant="bar" />

        {/*
          홈 화면 추가 안내. 화면 아래에 떠 있는 배너라 본문 흐름 밖이고, 조건이
          맞지 않으면(데스크톱·이미 추가함·닫은 적 있음) 아무것도 그리지 않는다.
        */}
        <InstallPrompt />

        {/* 로컬 mock 전용. 운영 빌드에서는 조건이 상수 false라 번들에서 빠진다. */}
        {isTestMode && <TestModeBar />}
      </NoticeProvider>
    </SessionProvider>
  )
}
