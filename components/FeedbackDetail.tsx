'use client';

import { RefObject, useRef, useState } from 'react';
import Link from 'next/link';
import { FeedbackPost } from '@/lib/types';
import { extractYouTubeId } from '@/lib/utils';
import YouTubePlayer, { YouTubePlayerHandle } from './YouTubePlayer';
import ShortsPlayer from './ShortsPlayer';
import FeedbackPostBody from './FeedbackPostBody';
import FeedbackCommentsSection from './FeedbackCommentsSection';

// 피드백 상세: 본문·댓글의 타임스탬프를 누르면 위 영상이 그 시점으로 이동
export default function FeedbackDetail({ post, stageLabel }: { post: FeedbackPost; stageLabel?: string | null }) {
  const playerRef = useRef<YouTubePlayerHandle>(null);
  const playerBoxRef = useRef<HTMLDivElement>(null);
  // 유튜브 쇼츠도 같은 플레이어로 띄워 타임스탬프 이동이 되게 함 (인스타 등은 기존 ShortsPlayer)
  const youtubeId = post.video
    ? extractYouTubeId(post.video.youtube_url)
    : post.shorts?.platform === 'youtube' ? extractYouTubeId(post.shorts.video_url) : null;
  const mediaTitle = post.video?.title ?? post.shorts?.title ?? '';

  // 댓글을 한참 내려 읽다가 눌러도 영상이 보이도록 플레이어 위치로 스크롤
  function seek(seconds: number) {
    playerRef.current?.seekTo(seconds);
    playerBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const onSeek = youtubeId ? seek : undefined;

  // 영상 아래: 어떤 경기(대회명 · 몇 강)인지, 대회가 아니면 "정규운동" / 참가 선수는 소속을 붙인 태그로
  const v = post.video;
  // 대회에 연결되지 않은 대회 영상(제목에 "회장기", "대회" 등)을 정규운동으로 적지 않도록 제목으로 한 번 더 확인
  const isMatch = !!v && (!!v.competition_id || COMPETITION_TITLE.test(v.title));
  const context = v
    ? v.competition_id
      ? [v.competition?.name || '대회', stageLabel].filter(Boolean).join(' · ')
      : isMatch
        ? '대회 경기'
        : ['정규운동', v.topic].filter(Boolean).join(' · ')
    : null;
  const tags = v ? participantTags(v) : [];

  return (
    <div className="max-w-3xl mx-auto">
      <div ref={playerBoxRef} className="mb-2">
        {youtubeId ? (
          <CoveredYouTubePlayer playerRef={playerRef} videoId={youtubeId} title={mediaTitle} startSeconds={post.timestamp_seconds} />
        ) : post.video ? (
          <div
            className="w-full rounded-lg flex items-center justify-center text-sm"
            style={{ aspectRatio: '16/9', backgroundColor: '#e0e0e0', color: '#B9B9B9' }}
          >
            영상을 불러올 수 없습니다.
          </div>
        ) : post.shorts ? (
          <ShortsPlayer videoUrl={post.shorts.video_url} platform={post.shorts.platform} title={post.shorts.title} />
        ) : null}
      </div>

      {/* 영상 정보 — 제목 / 작성자 / 참가 선수를 작게 */}
      {(post.video || post.shorts) && (
        <div className="mb-4 px-0.5 space-y-0.5">
          {post.video ? (
            <Link href={`/video/${post.video.id}`} className="block text-sm font-medium truncate hover:underline" style={{ color: '#374151' }}>
              {post.video.title} ›
            </Link>
          ) : (
            <p className="text-sm font-medium truncate" style={{ color: '#374151' }}>{post.shorts?.title}</p>
          )}
          {context && (
            <p className="text-xs truncate" style={{ color: '#6B7280' }}>
              {isMatch ? '🏆 ' : '🥋 '}
              {context}
            </p>
          )}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1.5">
              {tags.map((t) => (
                <Link
                  key={t.name}
                  href={`/search?q=${encodeURIComponent(t.name)}`}
                  className="inline-flex items-center gap-1 h-6 pl-2 pr-2.5 rounded-full border text-xs"
                  style={
                    t.ours
                      ? { borderColor: '#b7d9c6', backgroundColor: '#eef7f2', color: '#00462A' }
                      : { borderColor: '#e5e7eb', backgroundColor: '#f9fafb', color: '#374151' }
                  }
                >
                  <span className="font-semibold">{t.name}</span>
                  {t.club && <span style={{ color: t.ours ? '#3f7a5c' : '#9CA3AF' }}>{t.club}</span>}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      <FeedbackPostBody post={post} onSeek={onSeek} />
      <FeedbackCommentsSection postId={post.id} initialComments={post.comments || []} onSeek={onSeek} />
    </div>
  );
}

// 재생 전에는 유튜브 기본 UI(제목·공유·YouTube에서 보기 등)를 썸네일 + 재생 버튼으로 덮음 (홈 히어로와 같은 방식).
// 덮개는 터치를 통과시켜(pointer-events-none) 아래 유튜브 플레이어가 한 번의 탭으로 재생되게 하고, 재생이 시작되면 걷어냄
function CoveredYouTubePlayer({
  playerRef, videoId, title, startSeconds,
}: {
  playerRef: RefObject<YouTubePlayerHandle>;
  videoId: string;
  title: string;
  startSeconds: number;
}) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative w-full rounded-lg overflow-hidden" style={{ aspectRatio: '16/9', backgroundColor: '#000' }}>
      <YouTubePlayer ref={playerRef} videoId={videoId} startSeconds={startSeconds} onPlaying={() => setPlaying(true)} />
      {!playing && (
        <div className="absolute inset-0 pointer-events-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`}
            alt={title}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <svg width="68" height="48" viewBox="0 0 68 48" aria-hidden="true">
              <path
                d="M66.5 7.7c-.8-2.9-2.5-5.4-5.4-6.2C55.8.1 34 0 34 0S12.2.1 6.9 1.6c-3 .8-4.6 3.3-5.4 6.2C.1 13 0 24 0 24s.1 11 1.5 16.3c.8 2.9 2.5 5.4 5.4 6.2C12.2 47.9 34 48 34 48s21.8-.1 27.1-1.6c3-.8 4.6-3.3 5.4-6.2C67.9 35 68 24 68 24s-.1-11-1.5-16.3z"
                fill="#f00"
              />
              <path d="M45 24 27 14v20" fill="#fff" />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}

const COMPETITION_TITLE = /대회|회장기|시장기|협회장|연맹전|선수권|대선기|단별|[0-9]+강|결승|개인전|단체전/;

type ParticipantTag = { name: string; club?: string; ours: boolean };

// 참가 선수 태그 "이름 소속".
// - 개인전 대진표: 선수 이름 + 소속(도장/학교)
// - 단체전 대진표: 선수명 칸이 팀 이름, 소속 칸이 "이은솔·김민지·남서현" 같은 팀원 목록이라
//   참가자 태그(개인)를 팀원 목록에서 찾아 "이은솔 이화여자대학교"처럼 팀 이름을 소속으로 붙임
// - 대진표가 없으면 참가자 태그만 (우리 편인지 알 수 없으므로 강조 색 없이)
function participantTags(v: NonNullable<FeedbackPost['video']>): ParticipantTag[] {
  const bm = v.bracket_match;
  const players = bm
    ? [
        { name: bm.player1_name || '', club: bm.player1_club || '', ours: bm.player1_is_ours },
        { name: bm.player2_name || '', club: bm.player2_club || '', ours: bm.player2_is_ours },
      ].filter((p) => p.name)
    : [];
  const members = (club: string) => club.split(/[·,/]/).map((x) => x.trim()).filter(Boolean);
  const isTeam = players.some((p) => members(p.club).length > 1);

  const out: ParticipantTag[] = [];
  const seen = new Set<string>();
  const used = new Set<string>();
  const push = (t: ParticipantTag) => {
    if (!t.name || seen.has(t.name)) return;
    seen.add(t.name);
    out.push(t);
  };

  for (const name of v.participants?.filter(Boolean) ?? []) {
    const p = players.find((x) => x.name === name || (isTeam && members(x.club).includes(name)));
    if (p) used.add(p.name);
    push({ name, club: p ? (isTeam ? p.name : p.club || undefined) : undefined, ours: p?.ours ?? false });
  }
  // 참가자 태그에 없는 대진표 선수(또는 팀)도 보여줌 — 단체전은 팀 이름만
  for (const p of players) {
    if (used.has(p.name)) continue;
    push({ name: p.name, club: isTeam ? undefined : p.club || undefined, ours: p.ours });
  }
  // 우리 편 먼저
  return out.sort((a, b) => Number(b.ours) - Number(a.ours));
}
