-- 중구대회(2026-10-24)를 대회 목록에 추가하고, 그날 영상 6개를 이 대회에 연결
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 두 번 실행해도 대회가 두 개 생기지 않음.
-- 대상 영상: 날짜 2026-10-24, 제목에 "중구대회", 아직 어떤 대회에도 연결되지 않은 영상

begin;

insert into competitions (name, year, date_start, date_end)
select '중구청장기 및 회장기 검도대회', 2026, '2026-10-24', '2026-10-24'
where not exists (
  select 1 from competitions where date_start = '2026-10-24' and name like '중구%'
);

update videos
set competition_id = (
  select id from competitions
  where date_start = '2026-10-24' and name like '중구%'
  order by created_at
  limit 1
)
where date = '2026-10-24'
  and title like '%중구대회%'
  and competition_id is null;

commit;

-- 확인: 대회 1줄, 연결된 영상 6개가 나와야 함
select c.id, c.name, c.date_start, count(v.id) as videos
from competitions c
left join videos v on v.competition_id = c.id
where c.date_start = '2026-10-24' and c.name like '중구%'
group by c.id, c.name, c.date_start;
