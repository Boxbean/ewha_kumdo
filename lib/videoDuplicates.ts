import { SupabaseClient } from '@supabase/supabase-js';
import { extractYouTubeId } from './utils';

export interface ExistingVideo {
  id: string;
  title: string;
  date: string;
}

// 같은 유튜브 영상이 이미 등록돼 있는지 확인 — 주소 형식(youtu.be / watch?v= / ?si= 공유 파라미터 등)이 달라도
// 영상 ID가 같으면 같은 영상으로 봄. 목록에서 방금 올린 영상을 못 찾아 한 번 더 등록하는 일을 막기 위함
export async function findVideosByYouTubeIds(
  supabase: SupabaseClient,
  urls: string[],
  excludeId?: string
): Promise<Map<string, ExistingVideo>> {
  const ids = [...new Set(urls.map(extractYouTubeId).filter((x): x is string => !!x))];
  const found = new Map<string, ExistingVideo>();
  if (ids.length === 0) return found;

  // 유튜브 ID는 영문·숫자·_·- 11자라 or() 필터 구문을 깨뜨리는 문자가 없음
  let q = supabase
    .from('videos')
    .select('id,title,date,youtube_url')
    .or(ids.map((id) => `youtube_url.ilike.%${id}%`).join(','));
  if (excludeId) q = q.neq('id', excludeId);
  const { data, error } = await q;
  if (error) throw error;

  for (const v of data || []) {
    const ytId = extractYouTubeId(v.youtube_url);
    if (ytId && ids.includes(ytId) && !found.has(ytId)) found.set(ytId, { id: v.id, title: v.title, date: v.date });
  }
  return found;
}

export function duplicateMessage(v: ExistingVideo): string {
  return `이미 등록된 영상입니다 — "${v.title}" (${v.date})`;
}
