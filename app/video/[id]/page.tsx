export const revalidate = 30;

import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AppLayout from '@/components/AppLayout';
import AngleBadge from '@/components/AngleBadge';
import EditButton from '@/components/EditButton';
import VideoCard from '@/components/VideoCard';
import VideoPlayerSection from '@/components/VideoPlayerSection';
import { getSupabase } from '@/lib/supabase';
import { Video } from '@/lib/types';
import { extractYouTubeId, formatDate } from '@/lib/utils';
import { VIDEO_SELECT } from '@/lib/videoQueries';
import { attachStages, fetchStageMap } from '@/lib/matchStage';

interface Props {
  params: Promise<{ id: string }>;
}

// 기존 영상 상세를 빌드 시 미리 생성해 캐시(ISR)로 즉시 서빙 — 새로 등록된 영상은 첫 요청 때 생성 후 캐시됨
export async function generateStaticParams() {
  const { data } = await getSupabase().from('videos').select('id');
  return (data || []).map((v: { id: string }) => ({ id: v.id }));
}

export default async function VideoDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('videos')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) notFound();

  const video = data as Video;
  const videoId = extractYouTubeId(video.youtube_url);
  const angleTabs = video.bracket_match_id ? await getMatchAngleTabs(video.bracket_match_id, video.id) : [];

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto">
        {/* YouTube 플레이어 + 구간 버튼 */}
        {videoId ? (
          <VideoPlayerSection videoId={videoId} chapters={video.chapters || []} angleTabs={angleTabs} />
        ) : (
          <div
            className="w-full rounded-lg flex items-center justify-center text-sm mb-4"
            style={{ aspectRatio: '16/9', backgroundColor: '#e0e0e0', color: '#B9B9B9' }}
          >
            영상을 불러올 수 없습니다.
          </div>
        )}

        {/* 메타정보 */}
        <div
          className="rounded-lg p-4 mb-4"
          style={{ backgroundColor: '#ffffff', border: '1px solid #e0e0e0' }}
        >
          <div className="flex items-start justify-between gap-2 mb-1">
            <h1 className="text-lg font-bold leading-snug" style={{ color: '#111111' }}>
              {video.title}
            </h1>
            <EditButton videoId={video.id} />
          </div>

          <div className="flex items-center gap-2 mb-2">
            <AngleBadge angle={video.angle} />
            <p className="text-sm" style={{ color: '#6B7280' }}>
              {formatDate(video.date)}
            </p>
          </div>

          {video.participants.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {video.participants.map((p) => (
                <span
                  key={p}
                  className="text-sm px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'rgba(0,70,42,0.08)', color: '#00462A' }}
                >
                  #{p}
                </span>
              ))}
            </div>
          )}

          {video.topic && (
            <p className="text-sm" style={{ color: '#374151' }}>
              주제: <span className="font-medium">{video.topic}</span>
            </p>
          )}
          {/* 등록자는 영상 정보의 일부라 피드백 버튼 위에 둠 (버튼 아래에 있으면 떨어져 보임) */}
          {video.uploader && (
            <p className="text-sm mt-1" style={{ color: '#6B7280' }}>
              등록: {video.uploader}
            </p>
          )}
          {/* 대진표·대회·목록 어디서 들어와도 영상은 이 화면에서 보므로, 여기서 바로 피드백 요청 (영상 자동 선택) */}
          <Link
            href={`/feedback/new?video=${video.id}`}
            className="mt-3 flex items-center justify-center gap-1.5 h-10 text-sm font-semibold rounded-lg border"
            style={{ borderColor: '#00462A', color: '#00462A' }}
          >
            🙋 이 영상 피드백 요청하기
          </Link>
        </div>

        {/* 페어 영상 — 메인 영상/메타는 먼저 보내고 이 쿼리는 뒤따라 스트리밍 */}
        <Suspense fallback={null}>
          <PairVideos date={video.date} excludeId={video.id} competitionId={video.competition_id ?? null} />
        </Suspense>
      </div>
    </AppLayout>
  );
}

// 같은 대진표 경기에 연결된 영상들(먼저 등록된 순) → 앵글 탭. 같은 앵글이 여러 개면 번호를 붙여 탭 이름이 겹치지 않게 함
async function getMatchAngleTabs(matchId: string, currentId: string) {
  const { data } = await getSupabase()
    .from('videos')
    .select('id, angle, created_at')
    .eq('bracket_match_id', matchId)
    .order('created_at', { ascending: true });

  const siblings = (data as Pick<Video, 'id' | 'angle' | 'created_at'>[]) || [];
  return siblings.map((v) => {
    const same = siblings.filter((x) => x.angle === v.angle);
    const label = same.length > 1 ? `${v.angle} ${same.indexOf(v) + 1}` : v.angle;
    return { id: v.id, label, active: v.id === currentId };
  });
}

// 같은 날짜의 다른 영상 — 대회 영상은 썸네일만으로는 구분이 어려워, 좌상단 배지에 대회명 대신 "8강 · 12경기"처럼
// 몇 강·몇 번째 경기(대진표 번호)인지 보여주고 결승 → 준결승 → 8강 … 순으로 정렬 (lib/matchStage.ts)
const PAIR_LIMIT = 12;

async function PairVideos({ date, excludeId, competitionId }: { date: string; excludeId: string; competitionId: string | null }) {
  const supabase = getSupabase();
  const { data } = await supabase.from('videos').select(VIDEO_SELECT).eq('date', date).neq('id', excludeId).limit(200);
  const list: Video[] = (data as Video[]) || [];
  if (list.length === 0) return null;

  const compIds = [...new Set(list.map((v) => v.competition_id).filter((id): id is string => !!id))];
  const staged = attachStages(list, await fetchStageMap(supabase, compIds));
  // 지금 보는 영상과 같은 대회 영상을 먼저
  const ordered = competitionId
    ? [...staged.filter((v) => v.competition_id === competitionId), ...staged.filter((v) => v.competition_id !== competitionId)]
    : staged;
  const shown = ordered.slice(0, PAIR_LIMIT);
  const more = ordered.length - shown.length;

  return (
    <div>
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="text-base font-bold" style={{ color: '#374151' }}>
          같은 날짜의 다른 영상
        </h2>
        {more > 0 && competitionId && (
          <Link href={`/competition/${competitionId}`} className="text-xs py-2 -my-2 pl-3" style={{ color: '#6B7280' }}>
            {more}개 더 보기 ›
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {shown.map((v) => (
          <VideoCard key={v.id} video={v} badge={v.stage_label} />
        ))}
      </div>
    </div>
  );
}
