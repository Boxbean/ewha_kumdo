'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Video } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import type { StagedVideo } from '@/lib/matchStage';
import SectionTitle from './SectionTitle';
import VideoCard from './VideoCard';

// lib/homeFeed.ts HOME_ROW_LIMIT과 같게 (서버 전용 모듈을 클라이언트에서 가져오지 않으려고 따로 둠)
const ROW_LIMIT = 20;

interface Props {
  /** 없으면(대회 연결 없이 올라온 영상 묶음) "전체보기" 링크를 숨기고 videos를 그대로 보여줌 */
  competitionId?: string;
  name: string;
  date: string;
  /** 대회 전체 영상 수 — 줄 끝 "전체보기" 카드에 표시 */
  count?: number;
  /** 서버에서 미리 받아온 영상. 대회인데 없으면 화면에 보일 때 /api/videos?competition_staged=로 불러옴 */
  videos?: (Video | StagedVideo)[];
}

// 홈: 대회 하나(또는 영상이 많은 하루)의 경기 영상들을 가로 스크롤 한 줄로 — 대회는 하루에 영상이 수십 개라
// 히어로(큰 영상 하나 + 앵글 탭)나 2열 그리드로 두면 한 영상만 크게 보이거나 홈이 대회 영상으로 꽉 참.
// 대회 영상은 결승 → 준결승 → 8강 … 순이고, 좌상단 배지에 대회명 대신 "8강 · 12경기"를 보여줌
export default function HomeCompetitionRow({ competitionId, name, date, count, videos: initial }: Props) {
  const [videos, setVideos] = useState<(Video | StagedVideo)[] | null>(initial ?? null);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (initial) setVideos(initial);
  }, [initial]);

  useEffect(() => {
    if (videos || !competitionId || !ref.current) return;
    const el = ref.current;
    let cancelled = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        fetch(`/api/videos?competition_staged=${competitionId}&limit=${ROW_LIMIT}`)
          .then((r) => (r.ok ? r.json() : { data: [] }))
          .then((json) => {
            if (!cancelled) setVideos(json.data || []);
          })
          .catch(() => {
            if (!cancelled) setVideos([]);
          });
      },
      { rootMargin: '400px 0px' }
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [videos, competitionId]);

  const more = competitionId && count && videos ? count - videos.length : 0;

  return (
    <section ref={ref} data-tour="home-videos">
      <div className="flex items-baseline justify-between mb-2">
        <SectionTitle sub={competitionId ? `${formatDate(date)}${count ? ` · 영상 ${count}개` : ''}` : undefined}>{name}</SectionTitle>
        {competitionId && (
          <Link href={`/competition/${competitionId}`} className="text-xs py-2 -my-2 pl-3 flex-shrink-0" style={{ color: '#6B7280' }}>
            전체보기 ›
          </Link>
        )}
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-4 px-4 md:-mx-6 md:px-6 snap-x scroll-px-4 md:scroll-px-6">
        {videos === null
          ? // 불러오는 동안 자리만 잡아 둠 (스크롤 위치가 튀지 않게)
            Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex-shrink-0 w-40 sm:w-52">
                <div className="rounded-lg animate-pulse" style={{ aspectRatio: '4/3', backgroundColor: '#eef0f2' }} />
              </div>
            ))
          : videos.map((v) => (
              <div key={v.id} className="flex-shrink-0 w-40 sm:w-52 snap-start">
                <VideoCard video={v} autoplay badge={'stage_label' in v ? v.stage_label : undefined} />
              </div>
            ))}
        {more > 0 && (
          <Link
            href={`/competition/${competitionId}`}
            className="flex-shrink-0 w-28 sm:w-36 snap-start rounded-lg border flex flex-col items-center justify-center text-xs font-semibold"
            style={{ borderColor: '#e0e0e0', color: '#00462A', backgroundColor: '#f7faf8' }}
          >
            <span className="text-lg leading-none mb-1">›</span>
            {more}개 더 보기
          </Link>
        )}
      </div>
    </section>
  );
}
