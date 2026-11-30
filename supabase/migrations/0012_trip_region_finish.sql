-- 여행방에 시군구 코드와 «여행 마무리»를 붙인다. (2026-11-30)
--
-- 이 파일은 schema.sql을 이미 실행한 DB에 이 변경만 얹는 델타다.
-- 새 DB는 schema.sql 전체, 이미 붙인 DB는 이 파일을 SQL Editor에 붙여 실행한다.
-- (schema.sql에도 같은 내용이 반영돼 있다. 두 파일이 어긋나면 schema.sql이 원본이다.)
--
-- 왜:
-- 1) trips.region이 자유 입력이라("강원 강릉", "부산 해운대") 어느 시군구인지 기계가
--    알 수 없었다. 다녀온 곳을 지도에 칠하려면 korea-sigungu.json의 5자리 코드가 있어야
--    한다. 표시용 region 글자는 그대로 두고 코드를 옆에 붙인다.
-- 2) «여행을 다녀왔다»를 나타낼 값이 settled_at뿐이었다. 혼자 간 여행이나 지출을 안 적은
--    방은 정산을 확정할 수 없어(송금할 상대·지출이 없다) 영원히 «진행 중»으로 남았다.
--    finished_at을 따로 두고, 방장이 직접 마무리하거나 정산을 확정하면 찍힌다.

alter table public.trips
  add column if not exists region_code text,
  add column if not exists finished_at timestamptz;

alter table public.trips drop constraint if exists trips_region_code_format;
alter table public.trips
  add constraint trips_region_code_format
  check (region_code is null or region_code ~ '^[0-9]{5}$');

-- 방장이 직접 PATCH로 고칠 수 있는 컬럼에 region_code를 더한다.
-- finished_at은 넣지 않는다 — 마무리는 finish_trip/unfinish_trip RPC로만 바뀐다.
revoke update on public.trips from authenticated, anon;
grant  update (name, region, region_code, start_date, end_date, cover_theme, driver_discount_rate)
  on public.trips to authenticated;

-- 기존 방의 코드를 지역 글자에서 추정해 채운다. 시군구 이름에서 시·군·구를 뗀
-- 두 글자 이상이 region 안에 들어 있고, 그런 시군구가 정확히 하나일 때만 채운다.
-- «고성»(강원·경남)처럼 둘 이상이 걸리거나 «서울 성수동»처럼 하나도 안 걸리면 비워
-- 둔다 — 틀린 곳을 칠하는 것보다 방장이 «여행 정보 고치기»에서 고르게 하는 게 낫다.
-- 앱 쪽 같은 규칙: lib/geo/sigungu.ts의 guessSigunguCode.
update public.trips t
   set region_code = m.code
  from (
    select t2.id, min(r.code) as code
      from public.trips t2
      join public.regions r
        on char_length(regexp_replace(r.name, '(시|군|구)$', '')) >= 2
       and t2.region like '%' || regexp_replace(r.name, '(시|군|구)$', '') || '%'
     where t2.region_code is null
     group by t2.id
    having count(*) = 1
  ) m
 where t.id = m.id;

-- 정산이 확정된 방은 이미 다녀온 여행이다.
update public.trips
   set finished_at = settled_at
 where settled_at is not null and finished_at is null;

-- create_trip에 region_code 인자가 늘었다. 인자 목록이 다르면 create or replace가
-- 기존 함수를 고치지 않고 오버로드를 하나 더 만든다 — 옛 7인자 버전을 먼저 지운다.
drop function if exists public.create_trip(text, text, date, date, text, text, text);

create or replace function public.create_trip(
  check_name         text,
  check_region       text,
  check_region_code  text,
  check_start_date   date,
  check_end_date     date,
  check_cover_theme  text,
  check_invite_code  text,
  check_display_name text
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_trip_id uuid;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if not public.is_onboarded() then
    raise exception 'NOT_ONBOARDED';
  end if;

  insert into public.trips (
    name, region, region_code, start_date, end_date, cover_theme, invite_code, created_by
  )
  values (
    check_name, check_region, check_region_code, check_start_date, check_end_date,
    check_cover_theme, check_invite_code, auth.uid()
  )
  returning id into new_trip_id;

  insert into public.trip_members (trip_id, user_id, display_name, role, is_driver)
  values (new_trip_id, auth.uid(), check_display_name, 'host', false);

  return new_trip_id;
end;
$$;

revoke execute on function public.create_trip(text, text, text, date, date, text, text, text) from anon;
grant  execute on function public.create_trip(text, text, text, date, date, text, text, text)
  to authenticated;

-- 정산 확정이 마무리도 함께 찍는다. 이미 마무리한 방이면 그 시각을 지킨다.
create or replace function public.settle_trip(
  check_trip_id uuid,
  transfers     jsonb
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  item              jsonb;
  locked_settled_at timestamptz;
begin
  if not public.is_trip_host(check_trip_id) then
    raise exception 'NOT_TRIP_HOST';
  end if;

  select settled_at into locked_settled_at
    from public.trips where id = check_trip_id for update;
  if not found then
    raise exception 'TRIP_NOT_FOUND';
  end if;
  if locked_settled_at is not null then
    raise exception 'TRIP_ALREADY_SETTLED';
  end if;

  if jsonb_typeof(transfers) <> 'array' then
    raise exception 'INVALID_TRANSFERS';
  end if;

  for item in select * from jsonb_array_elements(transfers) loop
    if not exists (
      select 1 from public.trip_members
       where trip_id = check_trip_id and user_id = (item->>'from')::uuid
    ) or not exists (
      select 1 from public.trip_members
       where trip_id = check_trip_id and user_id = (item->>'to')::uuid
    ) then
      raise exception 'NOT_TRIP_MEMBER';
    end if;

    insert into public.settlements (trip_id, from_user_id, to_user_id, amount)
    values (
      check_trip_id,
      (item->>'from')::uuid,
      (item->>'to')::uuid,
      (item->>'amount')::int
    );
  end loop;

  update public.trips
     set settled_at  = now(),
         finished_at = coalesce(finished_at, now())
   where id = check_trip_id;

  update public.profiles set completed_trip_count = completed_trip_count + 1
   where id in (
     select user_id from public.trip_members where trip_id = check_trip_id
   );
end;
$$;

-- 여행 마무리. 방장만, 출발일(KST)이 지난 방만. 이미 마무리했으면 아무것도 하지 않는다 —
-- 두 번 눌러도 처음 시각이 남는다.
create or replace function public.finish_trip(check_trip_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  locked_start_date date;
begin
  if not public.is_trip_host(check_trip_id) then
    raise exception 'NOT_TRIP_HOST';
  end if;

  select start_date into locked_start_date
    from public.trips where id = check_trip_id for update;
  if not found then
    raise exception 'TRIP_NOT_FOUND';
  end if;

  -- 서버 시계는 UTC다. 한국 자정~09시 사이에 출발한 여행을 «아직 안 떠남»으로 보지
  -- 않도록 날짜를 Asia/Seoul에서 자른다 (lib/trips/finish.ts와 같은 기준).
  if (now() at time zone 'Asia/Seoul')::date < locked_start_date then
    raise exception 'TRIP_NOT_STARTED';
  end if;

  update public.trips
     set finished_at = coalesce(finished_at, now())
   where id = check_trip_id;
end;
$$;

-- 마무리 취소. 정산이 확정된 방은 취소할 수 없다 — 확정이 곧 «다녀왔다»의 증거라서다.
-- 확정부터 풀어야 한다.
create or replace function public.unfinish_trip(check_trip_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  locked_settled_at timestamptz;
begin
  if not public.is_trip_host(check_trip_id) then
    raise exception 'NOT_TRIP_HOST';
  end if;

  select settled_at into locked_settled_at
    from public.trips where id = check_trip_id for update;
  if not found then
    raise exception 'TRIP_NOT_FOUND';
  end if;
  if locked_settled_at is not null then
    raise exception 'TRIP_ALREADY_SETTLED';
  end if;

  update public.trips set finished_at = null where id = check_trip_id;
end;
$$;

revoke execute on function public.finish_trip(uuid)   from anon;
revoke execute on function public.unfinish_trip(uuid) from anon;
grant  execute on function public.finish_trip(uuid)   to authenticated;
grant  execute on function public.unfinish_trip(uuid) to authenticated;
