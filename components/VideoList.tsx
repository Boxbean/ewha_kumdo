'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Video } from '@/lib/types';
import { ensureSnapshotKey, readSnapshot, saveSnapshot } from '@/lib/listState';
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
  // 영상을 보고 뒤로 돌아왔으면 직전 화면(더 불러온 영상·펼친 대회·스크롤)을 그대로 — lib/listState
  // 방문 기록(history.state)에 심어 둔 키로 찾음 — 탭으로 새로 들어오면 키가 없어 맨 위부터
  const [{ key: restoredKey, snapshot: restored }] = useState(() => readSnapshot());
  const keyRef = useRef<string | null>(restoredKey);
  const save = (patch: Parameters<typeof saveSnapshot>[1]) => { if (keyRef.current) saveSnapshot(keyRef.current, patch); };
  const [videos, setVideos] = useState(() =>
    restored && restored.videos.length > initialVideos.length ? restored.videos : initialVideos
  );
  const openComps = useRef(new Set(restored?.openComps ?? []));
  const [loading, setLoading] = useState(false);
  const hasMore = videos.length < practiceTotal;

  useEffect(() => { save({ videos }); }, [videos]); // eslint-disable-line react-hooks/exhaustive-deps

  // 스크롤 위치를 계속 기록하고, 돌아왔을 때는 화면이 그려진 직후 그 위치로
  useLayoutEffect(() => {
    keyRef.current = ensureSnapshotKey();
    if (restored?.scrollY) {
      const y = restored.scrollY;
      window.scrollTo(0, y);
      // 브라우저의 자체 스크롤 복원이 늦게 덮어쓰는 경우 한 번 더
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
    save({ videos, openComps: [...openComps.current], scrollY: restored?.scrollY ?? 0 });
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => save({ scrollY: window.scrollY }));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onOpenChange(id: string, open: boolean) {
    if (open) openComps.current.add(id);
    else openComps.current.delete(id);
    save({ openComps: [...openComps.current] });
  }

  async function loadMore() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ order: 'date', practice: '1', limit: String(pageSize), offset: String(videos.length) });
      const res = await fetch(`/api/videos?${params.toString()}`);
      const json = await res.json();
      const next: Video[] = json.data || [];
      // 그 사이 새 영상이 등록돼 구간이 밀려도 중복으로 보이지 않도록 id 기준으로 걸러냄
      setVideos((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...next.filter((v) => !seen.has(v.id))];
      });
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
        r.kind === 'video' ? <VideoListRow key={r.video.id} video={r.video} /> : (
          <CompetitionListRow
            key={`c-${r.comp.id}`}
            comp={r.comp}
            initialOpen={openComps.current.has(r.comp.id)}
            onOpenChange={onOpenChange}
          />
        )
      )}
      <Pagination hasMore={hasMore} onLoadMore={loadMore} loading={loading} pageSize={pageSize} />
    </div>
  );
}
