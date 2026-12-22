// 30초 단위로 캐시된 페이지를 즉시 서빙하고 백그라운드에서 갱신 — 탭 이동마다 Supabase 왕복이 발생하던 것을 제거
export const revalidate = 30;

import AppLayout from '@/components/AppLayout';
import VideoList, { CompetitionSummary } from '@/components/VideoList';
import { getSupabase } from '@/lib/supabase';
import { Video } from '@/lib/types';
import { VIDEO_SELECT } from '@/lib/videoQueries';

const LIST_PAGE_SIZE = 10;

export default async function ListPage() {
  const supabase = getSupabase();
  // 정규운동 영상은 첫 페이지만 서버에서 가져오고 나머지는 "더 불러오기"로 — /api/videos?order=date&practice=1 과 같은 정렬·조인.
  // 대회 영상은 하루 수십 개라 날짜순 목록에 섞으면 다른 영상이 몇 페이지 뒤로 밀려 "등록이 안 된 것 같아" 다시 올리게 되므로,
  // 대회별로 묶은 요약만 가져와 목록에 한 줄씩 끼워 넣음
  const [practiceRes, compVideosRes, allCountRes] = await Promise.all([
    supabase
      .from('videos')
      .select(VIDEO_SELECT, { count: 'exact' })
      .is('competition_id', null)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(0, LIST_PAGE_SIZE - 1),
    supabase
      .from('videos')
      .select('competition_id, date, youtube_url, created_at, competition:competitions(name)')
      .not('competition_id', 'is', null)
      .order('created_at', { ascending: true }),
    supabase.from('videos').select('id', { count: 'exact', head: true }),
  ]);
  if (practiceRes.error) throw practiceRes.error;
  if (compVideosRes.error) throw compVideosRes.error;

  const videos: Video[] = (practiceRes.data as Video[]) || [];
  const practiceTotal = practiceRes.count ?? videos.length;

  const byComp = new Map<string, CompetitionSummary>();
  for (const v of (compVideosRes.data || []) as unknown as {
    competition_id: string;
    date: string;
    youtube_url: string;
    competition: { name: string } | null;
  }[]) {
    const s = byComp.get(v.competition_id);
    if (s) {
      s.count++;
      if (v.date > s.date) s.date = v.date;
    } else {
      byComp.set(v.competition_id, {
        id: v.competition_id,
        name: v.competition?.name || '대회',
        date: v.date,
        count: 1,
        // 먼저 등록된 영상의 썸네일을 대표로
        youtubeUrl: v.youtube_url,
      });
    }
  }
  const competitions = [...byComp.values()].sort((a, b) => b.date.localeCompare(a.date));
  const total = allCountRes.count ?? practiceTotal;

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto">
        <div className="flex items-baseline justify-between mb-3">
          <h1 className="text-xl font-bold" style={{ color: '#00462A' }}>
            전체 목록
          </h1>
          <span className="text-sm" style={{ color: '#B9B9B9' }}>
            {total}개
          </span>
        </div>
        <VideoList initialVideos={videos} practiceTotal={practiceTotal} competitions={competitions} pageSize={LIST_PAGE_SIZE} />
      </div>
    </AppLayout>
  );
}
