-- 여행방 예산. 방 전체 예산을 정해 두고 지출 합계만큼 차감해 보여 준다. (2026-11-30)
--
-- 이 파일은 schema.sql을 이미 실행한 DB에 이 변경만 얹는 델타다.
-- 새 DB는 schema.sql 전체, 이미 붙인 DB는 이 파일을 SQL Editor에 붙여 실행한다.
-- (schema.sql에도 같은 내용이 반영돼 있다. 두 파일이 어긋나면 schema.sql이 원본이다.)
--
-- 왜: 지출을 적어도 «얼마 남았나»를 볼 길이 없었다. 혼자 가는 여행이면 이 방이 곧
-- 가계부인데, 정산 화면은 나눠 낼 사람이 있어야만 의미가 있다.
--
-- 예산은 정산 계산의 입력이 아니다. 남은 돈은 저장하지 않고 화면이 지출 합계로 매번
-- 계산한다 — 저장하면 지출을 넣고 지울 때마다 두 값을 같이 고쳐야 하고, 한쪽이
-- 빠지면 조용히 어긋난다.

alter table public.trips
  add column if not exists budget integer;

-- 상한은 lib/budget/budget.ts의 MAX_BUDGET과 같다. 0원 예산은 «안 정함»과 구분이
-- 안 돼 null로 쓴다.
alter table public.trips drop constraint if exists trips_budget_range;
alter table public.trips
  add constraint trips_budget_range
  check (budget is null or (budget > 0 and budget <= 1000000000));

-- 방장이 직접 PATCH로 고친다. «방장만 여행방 수정» 정책이 확정된 방을 막으므로
-- 정산이 확정되면 예산도 같이 잠긴다.
revoke update on public.trips from authenticated, anon;
grant  update (name, region, region_code, start_date, end_date, cover_theme, driver_discount_rate, budget)
  on public.trips to authenticated;
