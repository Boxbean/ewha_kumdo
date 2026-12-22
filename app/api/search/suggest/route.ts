import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// 검색 화면의 추천 목록(참가자 이름 · 대회) — 검색창을 열 때 한 번 받아와 입력하는 동안은 브라우저에서 바로 거름.
// 영상 수가 수백 개 규모라 참가자 배열 전체를 읽어 세어도 가벼움
export const revalidate = 300;

// 제목에서 자동으로 쪼개진 참가자 태그에 섞인 찌꺼기("vs", "남서현vs경희대", "이화여대", 숫자 등)는 추천에서 뺌
function isLikelyName(p: string): boolean {
  if (!p || p.length < 2 || p.length > 10) return false;
  if (/vs/i.test(p)) return false;
  if (/^[0-9]/.test(p)) return false;
  if (/(대|대학|대학교)[A-Z]?$/.test(p)) return false;
  return true;
}

export async function GET() {
  const [videosRes, compsRes] = await Promise.all([
    supabase.from('videos').select('participants'),
    supabase.from('competitions').select('id, name, year, date_start').order('date_start', { ascending: false }),
  ]);
  if (videosRes.error) return NextResponse.json({ error: videosRes.error.message }, { status: 500 });
  if (compsRes.error) return NextResponse.json({ error: compsRes.error.message }, { status: 500 });

  const counts = new Map<string, number>();
  for (const v of (videosRes.data || []) as { participants: string[] | null }[]) {
    for (const p of v.participants || []) {
      const name = p.trim();
      if (isLikelyName(name)) counts.set(name, (counts.get(name) || 0) + 1);
    }
  }
  const participants = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
    .map(([name, count]) => ({ name, count }));

  return NextResponse.json(
    { participants, competitions: compsRes.data || [] },
    { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } }
  );
}
