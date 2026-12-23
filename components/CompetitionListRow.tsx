'use client';

import { useEffect, useRef, useState } from 'react';
import { Video } from '@/lib/types';
import { extractYouTubeId, formatRelativeDate, getYouTubeThumbnail } from '@/lib/utils';
import { cachedCompVideos, loadCompVideos } from '@/lib/listState';
import VideoListRow from './VideoListRow';
import type { CompetitionSummary } from './VideoList';

interface Props {
  comp: CompetitionSummary;
  /** 뒤로 가기로 돌아왔을 때 펼쳐 둔 상태 그대로 */
  initialOpen?: boolean;
  onOpenChange?: (id: string, open: boolean) => void;
}

// 목록 탭의 대회 한 줄 (접힘) — 누르면 그 대회 영상을 아래에 펼침
// 펼치기가 바로 되도록: 줄이 화면에 가까워지면 영상 목록을 미리 받아 두고, 받은 목록은 lib/listState에 보관
export default function CompetitionListRow({ comp, initialOpen = false, onOpenChange }: Props) {
  const [open, setOpen] = useState(initialOpen);
  const [videos, setVideos] = useState<Video[] | null>(() => cachedCompVideos(comp.id));
  const [error, setError] = useState('');
  const rowRef = useRef<HTMLDivElement>(null);
  const videoId = extractYouTubeId(comp.youtubeUrl);

  function load() {
    if (videos) return;
    setError('');
    loadCompVideos(comp.id)
      .then(setVideos)
      .catch((e) => setError(e instanceof Error ? e.message : '불러오기 실패'));
  }

  // 화면에 들어오기 조금 전에 미리 받아 둠 (펼쳐 둔 채 돌아온 경우엔 바로)
  useEffect(() => {
    if (videos) return;
    if (open) { load(); return; }
    const el = rowRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        loadCompVideos(comp.id).then(setVideos).catch(() => {}); // 미리 받기 실패는 펼칠 때 다시 시도
      }
    }, { rootMargin: '300px 0px' });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comp.id]);

  function toggle() {
    const next = !open;
    setOpen(next);
    onOpenChange?.(comp.id, next);
    if (next) load();
  }

  return (
    <div ref={rowRef} className="py-2">
      {/* 일반 영상 줄(VideoListRow)과 같은 구조: [썸네일 44% + 글자] + 오른쪽 ⋮ 자리(w-8 -mr-2) — 썸네일 폭이 같은 기준으로 계산돼 나란히 맞음 */}
      <button type="button" onClick={toggle} onPointerDown={load} aria-expanded={open} className="w-full flex items-start gap-3 text-left">
        <span className="flex flex-1 min-w-0 items-start gap-3">
        <div
          className="relative flex-shrink-0 w-[44%] max-w-[240px] rounded-lg overflow-hidden"
          style={{ aspectRatio: '16/9', backgroundColor: '#e0e0e0' }}
        >
          {videoId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={getYouTubeThumbnail(videoId)} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
          )}
          {/* 유튜브 재생목록 썸네일처럼 오른쪽에 영상 개수 */}
          <div
            className="absolute inset-y-0 right-0 w-[38%] flex flex-col items-center justify-center gap-0.5"
            style={{ backgroundColor: 'rgba(0,0,0,0.72)', color: '#fff' }}
          >
            <span className="text-base font-bold leading-none">{comp.count}</span>
            <span className="text-[11px] leading-none">경기 영상</span>
          </div>
        </div>
        <div className="flex-1 min-w-0 pt-0.5">
          <p className="text-[15px] font-medium leading-snug line-clamp-2" style={{ color: '#111' }}>
            {comp.name}
          </p>
          <p className="text-xs mt-1 truncate" style={{ color: '#6B7280' }}>
            {formatRelativeDate(comp.date)} · 대회 영상 {comp.count}개
          </p>
          <p className="text-xs mt-1.5 font-semibold" style={{ color: '#00462A' }}>
            {open ? '접기' : '펼쳐 보기'}
          </p>
        </div>
        </span>
        <span
          aria-hidden="true"
          className="w-8 h-8 -mr-2 flex-shrink-0 flex items-center justify-center text-sm transition-transform"
          style={{ color: '#6B7280', transform: open ? 'rotate(180deg)' : undefined }}
        >
          ▾
        </span>
      </button>

      {open && (
        // 들여쓰면 펼친 영상 썸네일이 더 좁아지므로, 폭은 그대로 두고 옅은 배경으로만 묶음을 표시
        <div className="mt-2 -mx-2 px-2 py-1 rounded-xl" style={{ backgroundColor: '#f3f8f5' }}>
          {error ? (
            <p className="text-xs py-3 text-red-500">{error}</p>
          ) : videos === null ? (
            <p className="text-xs py-3" style={{ color: '#B9B9B9' }}>불러오는 중...</p>
          ) : (
            videos.map((v) => <VideoListRow key={v.id} video={v} />)
          )}
        </div>
      )}
    </div>
  );
}
