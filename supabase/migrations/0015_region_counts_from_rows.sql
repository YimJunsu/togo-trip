-- 0015 지역 건수를 실제 행으로 다시 센다 (2026-12-18)
--
-- 적재 cron이 regions.*_count를 "이번 TourAPI 응답 건수"로 덮어쓰고 있었다.
-- attractions는 upsert만 하고 지우지 않으므로 화면은 지난 적재분을 그대로 보여 주는데,
-- 2026-11월부터 TourAPI가 areaCode/sigunguCode 조회에 0~2건만 돌려주자 관광지가
-- 멀쩡히 보이는 지역 12곳이 attraction_count = 0으로 기록됐다. 그 값 하나로
-- 지역 페이지가 noindex가 되고 sitemap에서 빠졌다(서치콘솔 «NOINDEX 태그에 의해 제외됨» 7건).
--
-- 코드(lib/tour/ingestDb.ts)는 이제 표의 행을 센다. 이 파일은 이미 틀어진 값을 한 번 바로잡는다.
-- 스키마 변경이 없어 schema.sql은 그대로다. 몇 번 돌려도 결과가 같다.

update public.regions r
   set attraction_count = c.attractions,
       restaurant_count = c.restaurants,
       overview_count   = c.overviews
  from (
    select reg.code,
           count(a.content_id) filter (where a.content_type_id = 12) as attractions,
           count(a.content_id) filter (where a.content_type_id = 39) as restaurants,
           count(a.content_id) filter (where a.has_overview)        as overviews
      from public.regions reg
      left join public.attractions a on a.region_code = reg.code
     group by reg.code
  ) c
 where c.code = r.code
   and (r.attraction_count, r.restaurant_count, r.overview_count)
       is distinct from (c.attractions, c.restaurants, c.overviews);
