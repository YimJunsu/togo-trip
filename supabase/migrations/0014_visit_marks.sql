-- 다녀온 곳 지도 — 회원이 직접 칠한 시군구 단계. (2026-11-30)
--
-- 이 파일은 schema.sql을 이미 실행한 DB에 이 변경만 얹는 델타다.
-- 새 DB는 schema.sql 전체, 이미 붙인 DB는 이 파일을 SQL Editor에 붙여 실행한다.
-- (schema.sql에도 같은 내용이 반영돼 있다. 두 파일이 어긋나면 schema.sql이 원본이다.)
--
-- 여기에는 «손으로 칠한 것»만 담는다. 마무리한 여행에서 오는 자동 단계는 저장하지
-- 않고 화면이 trips(region_code·finished_at)에서 매번 계산한다 (lib/visits/visits.ts).
-- 저장하면 마무리 취소·정산 취소·지역 수정 때마다 이 표를 같이 고쳐야 하고, 한 곳만
-- 빠져도 안 간 곳이 칠해진 채 남는다. 표시 단계 = max(손으로 칠한 단계, 자동 단계).
--
-- 단계 1 지나감 · 2 들름 · 3 여행 · 4 숙박. 0(미방문)은 행이 없는 것으로 쓴다.

create table if not exists public.visit_marks (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  -- korea-sigungu.json의 5자리. 250곳 중 하나인지는 앱(lib/visits/actions.ts)이 본다.
  region_code text not null check (region_code ~ '^[0-9]{5}$'),
  level       smallint not null check (level between 1 and 4),
  updated_at  timestamptz not null default now(),
  primary key (user_id, region_code)
);

alter table public.visit_marks enable row level security;

-- 본인 것만. 남의 지도를 보는 기능(공유)은 아직 없다 — 생기면 그때 정책을 연다.
drop   policy if exists "본인 지도만 읽기" on public.visit_marks;
create policy "본인 지도만 읽기" on public.visit_marks
  for select using (user_id = auth.uid());

drop   policy if exists "본인 지도만 칠하기" on public.visit_marks;
create policy "본인 지도만 칠하기" on public.visit_marks
  for insert with check (user_id = auth.uid() and public.is_onboarded());

drop   policy if exists "본인 지도만 고치기" on public.visit_marks;
create policy "본인 지도만 고치기" on public.visit_marks
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_onboarded());

drop   policy if exists "본인 지도만 지우기" on public.visit_marks;
create policy "본인 지도만 지우기" on public.visit_marks
  for delete using (user_id = auth.uid());
