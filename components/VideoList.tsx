'use client';

import { useState } from 'react';
import { Video } from '@/lib/types';
import Pagination from './Pagination';
import VideoListRow from './VideoListRow';
import CompetitionListRow from './CompetitionListRow';

export interface CompetitionSummary {
  id: string;
  name: string;
  /** 이 대회 영상 중 가장 최근 경기일 — 목록에서 이 날짜 자리에 끼워 넣음 */
  date: string;
  count: number;
  youtubeUrl: string;
}

interface Props {
  initialVideos: Video[];
  practiceTotal: number;
  competitions: CompetitionSummary[];
  pageSize: number;
}

type Row = { kind: 'video'; video: Video } | { kind: 'competition'; comp: CompetitionSummary };

// 목록 탭: 정규운동 영상은 첫 10개를 서버에서 받아 바로 그리고 이후는 버튼으로 10개씩 추가 로딩 (운동 날짜 최신순).
// 대회 영상은 대회별로 접힌 한 줄을 날짜 자리에 끼워 넣음 — 누르면 펼쳐서 경기 영상 목록을 보여줌
export default function VideoList({ initialVideos, practiceTotal, competitions, pageSize }: Props) {
  const [videos, setVideos] = useState(initialVideos);
  const [loading, setLoading] = useState(false);
  const hasMore = videos.length < practiceTotal;

  async function loadMore() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ order: 'date', practice: '1', limit: String(pageSize), offset: String(videos.length) });
      const res = await fetch(`/api/videos?${params.toString()}`);
      const json = await res.json();
      const next: Video[] = json.data || [];
      // 그 사이 새 영상이 등록돼 구간이 밀려도 중복으로 보이지 않도록 id 기준으로 걸러냄
      setVideos((prev) => [...prev, ...next.filter((v) => !prev.some((p) => p.id === v.id))]);
    } finally {
      setLoading(false);
    }
  }

  // 날짜순 병합: 대회 날짜가 같으면 대회 줄을 먼저. 아직 안 불러온 구간(마지막 영상보다 이전 날짜)의 대회는 더 불러올 때 나타남
  const oldestLoaded = videos[videos.length - 1]?.date;
  const visibleComps = competitions.filter((c) => !hasMore || !oldestLoaded || c.date >= oldestLoaded);
  const rows: Row[] = [];
  let ci = 0;
  for (const v of videos) {
    while (ci < visibleComps.length && visibleComps[ci].date >= v.date) rows.push({ kind: 'competition', comp: visibleComps[ci++] });
    rows.push({ kind: 'video', video: v });
  }
  while (ci < visibleComps.length) rows.push({ kind: 'competition', comp: visibleComps[ci++] });

  if (rows.length === 0) {
    return (
      <p className="text-center py-16" style={{ color: '#B9B9B9' }}>
        등록된 영상이 없습니다.
      </p>
    );
  }

  return (
    <div>
      {rows.map((r) =>
        r.kind === 'video' ? <VideoListRow key={r.video.id} video={r.video} /> : <CompetitionListRow key={`c-${r.comp.id}`} comp={r.comp} />
      )}
      <Pagination hasMore={hasMore} onLoadMore={loadMore} loading={loading} pageSize={pageSize} />
    </div>
  );
}
