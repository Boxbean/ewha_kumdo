'use client';

import { useState } from 'react';
import { Video } from '@/lib/types';
import { extractYouTubeId, formatRelativeDate, getYouTubeThumbnail } from '@/lib/utils';
import VideoListRow from './VideoListRow';
import type { CompetitionSummary } from './VideoList';

// 목록 탭의 대회 한 줄 (접힘) — 누르면 그 대회 영상을 불러와 아래에 펼침
export default function CompetitionListRow({ comp }: { comp: CompetitionSummary }) {
  const [open, setOpen] = useState(false);
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [error, setError] = useState('');
  const videoId = extractYouTubeId(comp.youtubeUrl);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next || videos) return;
    setError('');
    try {
      // 대회 하루 영상은 많아야 수십 개라 한 번에 불러옴 (경기일 → 등록순)
      const params = new URLSearchParams({ order: 'date', competition_id: comp.id, limit: '200', offset: '0' });
      const res = await fetch(`/api/videos?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || '불러오기 실패');
      setVideos(json.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '불러오기 실패');
    }
  }

  return (
    <div className="py-2">
      {/* 일반 영상 줄(VideoListRow)과 같은 구조: [썸네일 44% + 글자] + 오른쪽 ⋮ 자리(w-8 -mr-2) — 썸네일 폭이 같은 기준으로 계산돼 나란히 맞음 */}
      <button type="button" onClick={toggle} aria-expanded={open} className="w-full flex items-start gap-3 text-left">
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
