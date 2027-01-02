import Link from 'next/link';
import Image from 'next/image';
import { Video } from '@/lib/types';
import { extractYouTubeId, getYouTubeThumbnail, formatDate, getCompetitionColor } from '@/lib/utils';
import { matchupHeadline } from '@/lib/matchupHeadline';

interface VideoCardProps {
  video: Video;
  priority?: boolean;
  // 상세 페이지 진입 즉시 (음소거) 재생 — 홈에서 재생까지의 탭 수를 줄이기 위함
  autoplay?: boolean;
  /** 좌상단 배지 문구 대체 — 대회 영상 목록에서 대회명 대신 "8강 · 12경기"처럼 몇 강·몇 번째 경기인지 보여줄 때 */
  badge?: string | null;
}

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export default function VideoCard({ video, priority, autoplay, badge }: VideoCardProps) {
  const isNew = Date.now() - new Date(video.created_at).getTime() < THREE_DAYS_MS;
  const videoId = extractYouTubeId(video.youtube_url);
  const thumbnail = videoId ? getYouTubeThumbnail(videoId) : null;

  const competitionName = video.competition?.name;
  // 카드는 대회명·날짜 제목 아래 묶여 보이므로 흰 글씨는 "이은재 vs 박수빈"만 (대회명·도장명 없이)
  const headline = matchupHeadline(video);

  return (
    <Link href={`/video/${video.id}${autoplay ? '?autoplay=1' : ''}`} className="block group h-full">
      <div
        className="rounded-lg overflow-hidden border transition-transform duration-150 group-hover:-translate-y-0.5 h-full flex flex-col"
        style={{
          borderColor: '#e0e0e0',
          backgroundColor: '#ffffff',
          boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
        }}
      >
        {/* 썸네일 (4:3 비율) */}
        <div className="relative w-full" style={{ aspectRatio: '4/3' }}>
          {thumbnail ? (
            <Image
              src={thumbnail}
              alt={video.title}
              fill
              sizes="(max-width: 640px) 50vw, 25vw"
              className="object-cover"
              priority={priority}
            />
          ) : (
            <div className="w-full h-full" style={{ backgroundColor: '#e0e0e0' }} />
          )}

          {/* 하단 텍스트 가독성을 위한 그라데이션 */}
          <div
            className="absolute inset-x-0 bottom-0 pointer-events-none"
            style={{
              height: '75%',
              background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.72) 78%)',
            }}
          />

          {/* 좌상단: 대회명 또는 주제 배지 / 우상단: New 배지 */}
          <div className="absolute top-1.5 left-1.5 right-1.5 flex items-start justify-between gap-1">
            {badge ? (
              <span
                className="text-xs font-semibold px-1.5 py-0.5 rounded truncate"
                style={{ backgroundColor: competitionName ? getCompetitionColor(competitionName) : '#00462A', color: '#ffffff' }}
              >
                {badge}
              </span>
            ) : competitionName ? (
              <span
                className="text-xs font-semibold px-1.5 py-0.5 rounded"
                style={{ backgroundColor: getCompetitionColor(competitionName), color: '#ffffff' }}
              >
                {competitionName}
              </span>
            ) : video.topic ? (
              <span
                className="text-xs font-semibold px-1.5 py-0.5 rounded"
                style={{ backgroundColor: 'rgba(255,255,255,0.9)', color: '#374151' }}
              >
                {video.topic}
              </span>
            ) : (
              <span />
            )}
            {isNew && (
              <span
                className="text-xs font-bold px-1.5 py-0.5 rounded shrink-0"
                style={{ backgroundColor: '#00462A', color: '#ffffff' }}
              >
                New
              </span>
            )}
          </div>

          {/* 하단: "A vs B" */}
          {headline && (
            <div className="absolute left-2 right-2 bottom-2">
              <p className="text-sm font-bold leading-snug line-clamp-2" style={{ color: '#ffffff' }}>
                {headline}
              </p>
            </div>
          )}
        </div>

        {/* 카드 정보 */}
        <div className="p-2.5 flex flex-col flex-grow">
          <p className="text-xs" style={{ color: '#374151' }}>
            {formatDate(video.date)}
          </p>
        </div>
      </div>
    </Link>
  );
}
