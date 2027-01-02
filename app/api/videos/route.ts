import { NextRequest, NextResponse, after } from 'next/server';
import { revalidatesSite } from '@/lib/revalidate';
import { supabase } from '@/lib/supabase';
import { Video } from '@/lib/types';
import { requireAdmin } from '@/lib/adminAuth';
import { sendPushToAllSubscribers } from '@/lib/push';
import { normalizeChapters } from '@/lib/utils';
import { applyFilters, fetchHeroVideos, fetchVideosPage, parseFilters, VIDEO_SELECT } from '@/lib/videoQueries';
import { duplicateMessage, findVideosByYouTubeIds } from '@/lib/videoDuplicates';
import { fetchCompetitionSummaries, fetchHomeHero } from '@/lib/homeFeed';
import { fetchCompetitionVideosStaged } from '@/lib/matchStage';

// 같은 날짜 영상(전면/후면 등)이 이 기간 안에 이미 등록됐다면 알림을 이미 보낸 것으로 보고 생략
const PUSH_DEDUPE_WINDOW_MS = 24 * 60 * 60 * 1000;

async function notifyNewVideo(video: Video) {
  const since = new Date(Date.now() - PUSH_DEDUPE_WINDOW_MS).toISOString();
  const { count } = await supabase
    .from('videos')
    .select('id', { count: 'exact', head: true })
    .eq('date', video.date)
    .neq('id', video.id)
    .gte('created_at', since);
  if (count) return;

  const [, monthStr, dayStr] = video.date.split('-');
  const dayLabel = `${Number(monthStr)}월 ${Number(dayStr)}일`;
  let title = `${dayLabel} ${video.topic || '운동'} 영상이 업로드되었어요!`;
  if (video.competition_id) {
    const { data: comp } = await supabase.from('competitions').select('name').eq('id', video.competition_id).single();
    if (comp?.name) title = `${comp.name} 영상이 업로드되었어요!`;
  }

  // 알림을 누르면 상세 페이지에서 운동 시작점부터 바로(음소거) 재생
  await sendPushToAllSubscribers({ title, body: '', url: `/video/${video.id}?autoplay=1` });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const filters = parseFilters(searchParams);
  const limit = Number(searchParams.get('limit') || '10');
  const offset = Number(searchParams.get('offset') || '0');

  // 홈 맨 위 큰 영상 + 대회 목록 — 당겨서 새로고침용 (lib/homeFeed.ts)
  if (searchParams.get('home') === '1') {
    try {
      const [competitions, practice] = await Promise.all([fetchCompetitionSummaries(supabase), fetchHeroVideos(supabase)]);
      return NextResponse.json({ hero: await fetchHomeHero(supabase, competitions, practice), competitions });
    } catch (err) {
      return NextResponse.json({ error: (err as Error).message }, { status: 500 });
    }
  }

  // 대회 한 곳의 영상을 결승 → 준결승 → 8강 … 순으로, 배지("8강 · 12경기")와 함께 — 홈 대회 줄용
  const stagedComp = searchParams.get('competition_staged');
  if (stagedComp) {
    try {
      const data = await fetchCompetitionVideosStaged(supabase, stagedComp);
      // 공개 데이터라 Vercel CDN에 30초 캐시 — 홈 방문자마다 대회 줄당 쿼리 2개씩 나가던 것을 줄임 (홈 ISR 30초와 같은 주기)
      return NextResponse.json({ data: data.slice(0, limit) }, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=300' } });
    } catch (err) {
      return NextResponse.json({ error: (err as Error).message }, { status: 500 });
    }
  }

  // 홈 히어로(최근 정규운동) — 예전 클라이언트 호환용
  if (searchParams.get('hero') === '1') {
    try {
      return NextResponse.json({ data: await fetchHeroVideos(supabase) });
    } catch (err) {
      return NextResponse.json({ error: (err as Error).message }, { status: 500 });
    }
  }

  // 목록 탭: 최근 업로드 우선 노출 없이 운동 날짜 최신순 그대로
  if (searchParams.get('order') === 'date') {
    // practice=1이면 정규운동만 (목록 탭은 대회 영상을 대회별 한 줄로 따로 접어 보여줌) — applyFilters에서 처리
    // 목록 탭에서 대회 한 곳을 펼칠 때(competition_id)는 전체 개수가 필요 없어 count 쿼리를 생략하고,
    // 공개 데이터라 Vercel CDN에 잠깐 캐시해 두어 펼치기가 바로 되게 함 (페이지 ISR revalidate=30과 같은 주기)
    const compOnly = !!filters.competition_id;
    const { data, count, error } = await applyFilters(
      supabase.from('videos').select(VIDEO_SELECT, compOnly ? undefined : { count: 'exact' }),
      filters
    )
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data: (data as Video[]) || [], count: count ?? (data?.length ?? 0) }, {
      headers: { 'Cache-Control': compOnly ? 'public, s-maxage=30, stale-while-revalidate=300' : 'private, max-age=30' },
    });
  }

  try {
    const result = await fetchVideosPage(supabase, filters, limit, offset);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, max-age=30' },
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export const POST = revalidatesSite(async function POST(req: NextRequest) {
  const authError = requireAdmin(req);
  if (authError) return authError;

  const body = await req.json();
  const { youtube_url, title, date, angle, participants, topic, uploader, competition_id, chapters } = body;

  if (!youtube_url || !title || !date || !angle) {
    return NextResponse.json({ error: '필수 항목 누락' }, { status: 400 });
  }

  const existing = (await findVideosByYouTubeIds(supabase, [youtube_url])).values().next().value;
  if (existing) {
    return NextResponse.json({ error: duplicateMessage(existing), existing }, { status: 409 });
  }

  const { data, error } = await supabase
    .from('videos')
    .insert({ youtube_url, title, date, angle, participants: participants || [], topic, uploader, competition_id: competition_id || null, chapters: normalizeChapters(chapters) })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  after(() => notifyNewVideo(data as Video));

  return NextResponse.json({ data }, { status: 201 });
});
