// 첫 페이지 영상을 서버에서 미리 그려 30초 단위로 캐시 — 예전에는 빈 화면(로딩)만 내려보낸 뒤
// JS 로딩 → /api/videos 호출 → 렌더링 순으로 기다려야 해서 첫 화면이 늦게 떴음.
// 영상/쇼츠 등록·수정·삭제 API에서 revalidatePath('/')로 즉시 갱신
export const revalidate = 30;

import AppLayout from '@/components/AppLayout';
import { getSupabase } from '@/lib/supabase';
import { EMPTY_FILTERS, fetchHeroVideos, fetchVideosPage } from '@/lib/videoQueries';
import { fetchCompetitionSummaries, heroCompetition, heroFrom, HOME_ROW_LIMIT } from '@/lib/homeFeed';
import { fetchCompetitionVideosStaged, StagedVideo } from '@/lib/matchStage';
import { getHomeHighlights } from '@/lib/schedule/highlights';
import HomeContent from './HomeContent';

const PAGE_SIZE = 10;
// 첫 화면에 보이는 대회 줄 몇 개는 서버에서 영상까지 그려 보냄 (나머지는 화면에 나올 때 불러옴)
const PRERENDER_ROWS = 2;

export default async function HomePage() {
  const supabase = getSupabase();
  // 실패 시 예외를 그대로 던져야 캐시 갱신이 실패로 처리되어 직전 정상 화면이 유지됨 (빈 홈이 30초간 캐시되는 것 방지)
  // 왕복을 줄이려고 서로 기다릴 필요 없는 쿼리는 한 번에: ① 영상 첫 페이지·대회 목록·최근 정규운동 → ② 히어로 대회 + 첫 대회 줄들
  const [videos, competitions, practice] = await Promise.all([
    fetchVideosPage(supabase, { ...EMPTY_FILTERS, practice: true }, PAGE_SIZE, 0),
    fetchCompetitionSummaries(supabase),
    fetchHeroVideos(supabase),
  ]);
  const heroComp = heroCompetition(competitions, practice);

  const oldestLoaded = videos.data[videos.data.length - 1]?.date || '';
  const firstRows = competitions
    .filter((c) => c.id !== heroComp?.id && c.date >= oldestLoaded)
    .slice(0, PRERENDER_ROWS);
  const [heroStaged, ...rowVideos] = await Promise.all([
    heroComp ? fetchCompetitionVideosStaged(supabase, heroComp.id) : Promise.resolve([] as StagedVideo[]),
    ...firstRows.map((c) => fetchCompetitionVideosStaged(supabase, c.id)),
  ]);
  const hero = heroFrom(heroComp, heroStaged, practice);
  const initialRows: Record<string, StagedVideo[]> = Object.fromEntries(
    firstRows.map((c, i) => [c.id, rowVideos[i].slice(0, HOME_ROW_LIMIT)])
  );

  return (
    <AppLayout>
      <HomeContent
        initialVideos={videos.data}
        initialHero={hero}
        competitions={competitions}
        initialRows={initialRows}
        total={videos.count}
        pageSize={PAGE_SIZE}
        highlights={getHomeHighlights()}
      />
    </AppLayout>
  );
}
