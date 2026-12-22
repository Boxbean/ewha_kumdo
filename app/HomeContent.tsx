'use client';

import { Fragment, useState } from 'react';
import { Shorts, Video } from '@/lib/types';
import type { CompetitionSummary, HomeHeroData } from '@/lib/homeFeed';
import type { StagedVideo } from '@/lib/matchStage';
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
// lib/videoQueries.ts RECENT_UPLOAD_WINDOW_MS와 같게 — 이 안에 올라온 영상 묶음은 날짜와 상관없이 맨 위에 둠
const RECENT_UPLOAD_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

interface Props {
  // 정규운동 영상 첫 페이지는 서버(app/page.tsx)에서 받아오고, 이후 "더 불러오기"만 클라이언트에서 /api/videos?practice=1 호출
  initialVideos: Video[];
  // 맨 위 큰 영상 — 최근 정규운동(전면/후면 탭) 또는 최근 대회(결승 → 준결승 → 8강 … 탭) (lib/homeFeed.ts)
  initialHero: HomeHeroData;
  // 대회는 영상을 페이지에 섞지 않고 대회별 가로 한 줄로, 정규운동 날짜 사이에 날짜순으로 끼움
  competitions: CompetitionSummary[];
  // 첫 화면 대회 줄 몇 개는 서버에서 영상까지 받아옴 — 나머지는 화면에 보일 때 각 줄이 불러옴
  initialRows: Record<string, StagedVideo[]>;
  total: number;
  pageSize: number;
  shorts: Shorts[];
}

export default function HomeContent({
  initialVideos, initialHero, competitions: initialCompetitions, initialRows, total: initialTotal, pageSize, shorts: initialShorts,
}: Props) {
  const [videos, setVideos] = useState<Video[]>(initialVideos);
  const [hero, setHero] = useState<HomeHeroData>(initialHero);
  const [competitions, setCompetitions] = useState<CompetitionSummary[]>(initialCompetitions);
  const [rows, setRows] = useState<Record<string, StagedVideo[]>>(initialRows);
  // 새로고침하면 대회 줄을 다시 그려 각 줄이 영상을 새로 받게 함
  const [refreshTick, setRefreshTick] = useState(0);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [shorts, setShorts] = useState<Shorts[]>(initialShorts);

  // 당겨서 새로고침 — 서버 페이지는 30초 캐시라 방금 올린 영상이 안 보일 수 있으므로 API에서 새로 받음
  async function handleRefresh() {
    const [videosRes, homeRes, shortsRes] = await Promise.all([
      fetch(`/api/videos?practice=1&limit=${pageSize}&offset=0`, { cache: 'no-store' }),
      fetch('/api/videos?home=1', { cache: 'no-store' }),
      fetch(`/api/shorts?limit=${SHORTS_ROW_LIMIT}`, { cache: 'no-store' }),
    ]);
    if (homeRes.ok) {
      const json = await homeRes.json();
      if (json.hero) setHero(json.hero);
      if (json.competitions) setCompetitions(json.competitions);
      setRows({});
      setRefreshTick((t) => t + 1);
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
      const params = new URLSearchParams({ practice: '1', limit: String(pageSize), offset: String(videos.length) });
      const res = await fetch(`/api/videos?${params.toString()}`);
      const json = await res.json();
      setVideos((prev) => {
        // 그 사이 새 영상이 올라와 페이지 경계가 밀리면 같은 영상이 두 번 올 수 있어 걸러냄
        const seen = new Set(prev.map((v) => v.id));
        return [...prev, ...((json.data || []) as Video[]).filter((v) => !seen.has(v.id))];
      });
      setTotal(json.count || 0);
    } finally {
      setLoading(false);
    }
  }

  const hasMore = videos.length < total;
  const heroVideos = hero.videos;
  const heroCompId = hero.kind === 'competition' ? hero.competitionId : null;

  if (videos.length === 0 && heroVideos.length === 0 && competitions.length === 0) {
    return (
      <>
        <PullToRefresh onRefresh={handleRefresh} />
        <VideoGrid videos={[]} />
      </>
    );
  }

  const heroIds = new Set(heroVideos.map((v) => v.id));
  const feed = buildFeed(
    videos.filter((v) => !heroIds.has(v.id)),
    competitions.filter((c) => c.id !== heroCompId),
    hasMore
  );
  let gridIndex = 0;

  return (
    <div>
      <PullToRefresh onRefresh={handleRefresh} />
      {heroVideos.length > 0 &&
        (hero.kind === 'competition' ? (
          <HomeHero
            videos={hero.videos}
            tabLabels={hero.tabs}
            competition={{ id: hero.competitionId, name: hero.videos[0]?.competition?.name || '대회' }}
          />
        ) : (
          <HomeHero videos={hero.videos} />
        ))}
      <HomeShortsRow shorts={shorts} />

      <div className="space-y-6">
        {feed.map((g) =>
          g.kind === 'competition' ? (
            <HomeCompetitionRow
              key={`${g.comp.id}-${refreshTick}`}
              competitionId={g.comp.id}
              name={g.comp.name}
              date={g.comp.date}
              count={g.comp.count}
              videos={rows[g.comp.id]}
            />
          ) : g.videos.length > PRACTICE_DAY_MAX ? (
            // 대회 연결 없이 올라온 대회 영상 등 하루 영상이 많으면 그리드 대신 가로 한 줄로
            <HomeCompetitionRow key={g.key} name={formatDate(g.date)} date={g.date} videos={g.videos} />
          ) : (
            <Fragment key={g.key}>
              <section data-tour="home-videos">
                <div className="mb-2">
                  <SectionTitle sub={g.label || undefined}>{formatDate(g.date)}</SectionTitle>
                </div>
                <VideoGrid videos={g.videos} autoplay priorityCount={gridIndex++ === 0 ? 2 : 0} />
              </section>
            </Fragment>
          )
        )}
      </div>
      <Pagination hasMore={hasMore} onLoadMore={handleLoadMore} loading={loading} />
    </div>
  );
}

type FeedItem =
  | { kind: 'date'; key: string; date: string; label: string; videos: Video[] }
  | { kind: 'competition'; comp: CompetitionSummary };

// 정규운동 영상은 날짜별로 묶고, 대회 줄은 날짜 자리에 끼움.
// API는 "최근 3일 안에 등록된 영상 → 나머지 날짜순"으로 내려주므로, 최근 등록 묶음은 날짜와 상관없이 맨 위에 둠
// (예전 날짜 운동 영상을 올렸을 때 홈에서 바로 보이게). 아직 안 불러온 날짜보다 오래된 대회는 더 불러올 때 나타남
function buildFeed(videos: Video[], competitions: CompetitionSummary[], hasMore: boolean): FeedItem[] {
  const map = new Map<string, Video[]>();
  for (const v of videos) {
    const list = map.get(v.date);
    if (list) list.push(v);
    else map.set(v.date, [v]);
  }
  const now = Date.now();
  const pending = [...competitions];
  const out: FeedItem[] = [];
  for (const [date, list] of map) {
    const isRecentUpload = list.some((v) => now - new Date(v.created_at).getTime() < RECENT_UPLOAD_WINDOW_MS);
    if (!isRecentUpload) {
      while (pending.length > 0 && pending[0].date >= date) out.push({ kind: 'competition', comp: pending.shift()! });
    }
    // 그룹 제목 옆 설명: 주제 (중복 제거)
    const labels = [...new Set(list.map((v) => v.topic).filter(Boolean))];
    out.push({ kind: 'date', key: `date:${date}`, date, label: labels.join(' · '), videos: list });
  }
  if (!hasMore) for (const c of pending) out.push({ kind: 'competition', comp: c });
  return out;
}
