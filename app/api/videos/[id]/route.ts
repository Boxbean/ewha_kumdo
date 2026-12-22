import { NextRequest, NextResponse } from 'next/server';
import { revalidatesSite } from '@/lib/revalidate';
import { supabase } from '@/lib/supabase';
import { requireAdmin } from '@/lib/adminAuth';
import { normalizeChapters } from '@/lib/utils';
import { duplicateMessage, findVideosByYouTubeIds } from '@/lib/videoDuplicates';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data, error } = await supabase
    .from('videos')
    .select('*')
    .eq('id', id)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 404 });
  return NextResponse.json({ data });
}

export const PATCH = revalidatesSite(async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authError = requireAdmin(req);
  if (authError) return authError;

  const { id } = await params;
  const body = await req.json();

  // 요청 본문에 실제로 포함된 필드만 업데이트 — 대진표 매치 연결처럼 일부 필드만 보내는
  // 호출이 competition_id 등 나머지 값을 의도치 않게 지우지 않도록 함
  const update: Record<string, unknown> = {};
  for (const key of ['youtube_url', 'title', 'date', 'angle', 'participants', 'topic', 'uploader'] as const) {
    if (key in body) update[key] = body[key];
  }
  if ('competition_id' in body) update.competition_id = body.competition_id ?? null;
  if ('bracket_match_id' in body) update.bracket_match_id = body.bracket_match_id ?? null;
  if ('chapters' in body) update.chapters = normalizeChapters(body.chapters);

  // 수정으로 주소를 바꿀 때도 다른 영상과 겹치지 않게 (자기 자신은 제외)
  if (typeof update.youtube_url === 'string') {
    const existing = (await findVideosByYouTubeIds(supabase, [update.youtube_url], id)).values().next().value;
    if (existing) {
      return NextResponse.json({ error: duplicateMessage(existing), existing }, { status: 409 });
    }
  }

  const { data, error } = await supabase
    .from('videos')
    .update(update)
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
});

export const DELETE = revalidatesSite(async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authError = requireAdmin(req);
  if (authError) return authError;

  const { id } = await params;
  const { error } = await supabase.from('videos').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
});
