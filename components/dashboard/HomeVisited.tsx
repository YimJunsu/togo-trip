import Link from 'next/link'
import { ArrowRightIcon, MapTrifoldIcon } from '@phosphor-icons/react/dist/ssr'
import { actionButtonClass } from '@/components/dashboard/ActionButton'
import { VisitSwatch } from '@/components/dashboard/VisitSwatch'
import { VISIT_LEVELS } from '@/lib/visits/levels'

/**
 * 홈의 다녀온 곳 지도 소개. 비회원에게 «가입하면 이런 것도 된다»를 보여 주는 자리다.
 *
 * 회원·비회원을 가르지 않고 같은 글을 서버에서 낸다 — 홈은 정적이라 로그인 여부를
 * 읽으면 매 요청 렌더로 떨어진다(HomeMine 주석). 갈림은 /visited가 맡는다:
 * 회원이면 자기 지도, 비회원이면 예시 지도와 가입 문.
 *
 * 지도 그림은 넣지 않는다. 홈에는 이미 시군구 지도(HomeMapCard)가 있어 path 250개를
 * 한 번 더 싣는 값이 크고, 같은 그림이 두 번 나오면 둘 다 덜 읽힌다.
 */
export function HomeVisited() {
  return (
    <section className="rounded-card border-line bg-surface shadow-soft border p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <MapTrifoldIcon
          size={24}
          className="text-accent mt-1 shrink-0"
          aria-hidden
        />
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            다녀온 곳을 지도에 칠해 보세요
          </h2>
          <p className="text-muted mt-2 text-sm leading-relaxed">
            여행방에서 여행을 마무리하면 그 시군구가 저절로 칠해져요. 예전에
            다녀온 곳은 직접 칠하면 돼요. 전국 250개 시군구를 네 단계로 나눠
            1000점 만점으로 셉니다. 가입한 회원이면 누구나 무료로 쓸 수 있어요.
          </p>
        </div>
      </div>

      <ul className="border-line mt-5 grid grid-cols-2 gap-x-4 gap-y-2 border-y py-4 text-sm sm:grid-cols-4">
        {VISIT_LEVELS.filter((l) => l.level > 0).map((l) => (
          <li key={l.level} className="flex items-center gap-2">
            <VisitSwatch level={l.level} />
            {l.label}
            <span className="text-muted font-mono text-xs">{l.level}점</span>
          </li>
        ))}
      </ul>

      <Link
        href="/visited"
        className={actionButtonClass({ tone: 'quiet', className: 'mt-5' })}
      >
        내 지도 열기 <ArrowRightIcon size={16} aria-hidden />
      </Link>
    </section>
  )
}
