'use client';

import { useState } from 'react';
import { Shorts, Video } from '@/lib/types';
import VideoGrid from '@/components/VideoGrid';
import Pagination from '@/components/Pagination';
import HomeHero from '@/components/HomeHero';
import HomeShortsRow from '@/components/HomeShortsRow';
import HomeCompetitionRow from '@/components/HomeCompetitionRow';
import PullToRefresh from '@/components/PullToRefresh';
import SectionTitle from '@/components/SectionTitle';
import { formatDate } from '@/lib/utils';
import { PRACTICE_DAY_MAX } from '@/lib/videoQueries';

// app/page.tsx의 홈 쇼츠 줄 후보 수와 같게
const SHORTS_ROW_LIMIT = 50;

interface Props {
  // 첫 페이지는 서버(app/page.tsx)에서 받아오고, 이후 "더 불러오기"만 클라이언트에서 /api/videos 호출
  initialVideos: Video[];
  // 상단 히어로(최근 정규운동) — 피드와 따로 조회 (lib/videoQueries.ts fetchHeroVideos)
  initialHero: Video[];
  total: number;
  pageSize: number;
  shorts: Shorts[];
}

export default function HomeContent({ initialVideos, initialHero, total: initialTotal, pageSize, shorts: initialShorts }: Props) {
  const [videos, setVideos] = useState<Video[]>(initialVideos);
  const [heroVideos, setHeroVideos] = useState<Video[]>(initialHero);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [shorts, setShorts] = useState<Shorts[]>(initialShorts);

  // 당겨서 새로고침 — 서버 페이지는 30초 캐시라 방금 올린 영상이 안 보일 수 있으므로 API에서 첫 페이지를 새로 받음
  async function handleRefresh() {
    const [videosRes, heroRes, shortsRes] = await Promise.all([
      fetch(`/api/videos?limit=${pageSize}&offset=0`, { cache: 'no-store' }),
      fetch('/api/videos?hero=1', { cache: 'no-store' }),
      fetch(`/api/shorts?limit=${SHORTS_ROW_LIMIT}`, { cache: 'no-store' }),
    ]);
    if (heroRes.ok) {
      const json = await heroRes.json();
      setHeroVideos(json.data || []);
    }
    if (videosRes.ok) {
      const json = await videosRes.json();
      setVideos(json.data || []);
      setTotal(json.count || 0);
    }
    if (shortsRes.ok) {
      const json = await shortsRes.json();
      setShorts(json.data || []);
    }
  }

  async function handleLoadMore() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: String(pageSize), offset: String(videos.length) });
      const res = await fetch(`/api/videos?${params.toString()}`);
      const json = await res.json();
      setVideos((prev) => [...prev, ...(json.data || [])]);
      setTotal(json.count || 0);
    } finally {
      setLoading(false);
    }
  }

  const hasMore = videos.length < total;

  if (videos.length === 0 && heroVideos.length === 0) {
    return (
      <>
        <PullToRefresh onRefresh={handleRefresh} />
        <VideoGrid videos={[]} />
      </>
    );
  }

  // 가장 최근 정규운동은 상단 히어로로 — 히어로는 전면/후면 몇 개를 탭으로 바꿔 보는 구조라, 하루 수십 개인 대회 영상이
  // 들어가면 큰 영상 하나 + "전면 1…전면 40" 탭이 되어 목록이 안 보이므로 대회 영상은 제외(서버에서 정규운동만 조회).
  // 나머지는 정규운동은 날짜별, 대회 영상은 대회별 가로 한 줄로 묶어서 표시 (히어로에 나온 영상은 중복 제외)
  const heroIds = new Set(heroVideos.map((v) => v.id));
  const groups = groupFeed(videos.filter((v) => !heroIds.has(v.id)));
  let gridIndex = 0;

  return (
    <div>
      <PullToRefresh onRefresh={handleRefresh} />
      {heroVideos.length > 0 && <HomeHero videos={heroVideos} />}
      <HomeShortsRow shorts={shorts} />

      <div className="space-y-6">
        {groups.map((g) =>
          g.kind === 'competition' ? (
            <HomeCompetitionRow key={g.key} competitionId={g.competitionId} name={g.label} date={g.date} videos={g.videos} />
          ) : g.videos.length > PRACTICE_DAY_MAX ? (
            // 대회 연결 없이 올라온 대회 영상 등 하루 영상이 많으면 그리드 대신 가로 한 줄로
            <HomeCompetitionRow key={g.key} name={formatDate(g.date)} date={g.date} videos={g.videos} />
          ) : (
            <section key={g.key} data-tour="home-videos">
              <div className="mb-2">
                <SectionTitle sub={g.label || undefined}>{formatDate(g.date)}</SectionTitle>
              </div>
              <VideoGrid videos={g.videos} autoplay priorityCount={gridIndex++ === 0 ? 2 : 0} />
            </section>
          )
        )}
      </div>
      <Pagination hasMore={hasMore} onLoadMore={handleLoadMore} loading={loading} />
    </div>
  );
}

type FeedGroup =
  | { kind: 'date'; key: string; date: string; label: string; videos: Video[] }
  | { kind: 'competition'; key: string; competitionId: string; date: string; label: string; videos: Video[] };

// API는 "최근 등록 영상 → 나머지 날짜순"으로 내려주므로 같은 묶음이 떨어져 있을 수 있어,
// 처음 등장한 순서를 유지하면서 정규운동은 날짜별, 대회 영상은 대회별로 합침
function groupFeed(videos: Video[]): FeedGroup[] {
  const map = new Map<string, Video[]>();
  for (const v of videos) {
    const key = v.competition_id ? `comp:${v.competition_id}` : `date:${v.date}`;
    const list = map.get(key);
    if (list) list.push(v);
    else map.set(key, [v]);
  }
  return [...map.entries()].map(([key, list]): FeedGroup => {
    const first = list[0];
    if (first.competition_id) {
      // 대회가 여러 날이면 가장 최근 날짜를 부제로
      const date = list.reduce((d, v) => (v.date > d ? v.date : d), first.date);
      return { kind: 'competition', key, competitionId: first.competition_id, date, label: first.competition?.name || '대회', videos: list };
    }
    // 그룹 제목 옆 설명: 주제 (중복 제거)
    const labels = [...new Set(list.map((v) => v.topic).filter(Boolean))];
    return { kind: 'date', key, date: first.date, label: labels.join(' · '), videos: list };
  });
}
