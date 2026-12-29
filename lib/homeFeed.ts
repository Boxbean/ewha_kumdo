import { SupabaseClient } from '@supabase/supabase-js';
import { Video } from './types';
import { fetchHeroVideos } from './videoQueries';
import { fetchCompetitionVideosStaged, stageTabLabels, StagedVideo } from './matchStage';

// 홈 화면 데이터 — 정규운동 영상은 10개씩 페이지로 넘기고, 대회는 대회별 가로 한 줄(각자 영상을 따로 불러옴)로 날짜 자리에 끼움.
// 예전엔 대회 영상도 10개씩 페이지에 섞여 와서, 대회 하나가 수십 개면 "10개 더 불러오기"가 같은 가로 줄 오른쪽 끝에만 붙어
// 눌러도 아무것도 안 나오는 것처럼 보였음

// 홈 대회 줄에 처음 보여줄 영상 수 (결승부터) — 나머지는 "전체보기"
export const HOME_ROW_LIMIT = 20;

export interface CompetitionSummary {
  id: string;
  name: string;
  /** 이 대회 영상 중 가장 최근 경기일 */
  date: string;
  count: number;
}

export type HomeHeroData =
  | { kind: 'practice'; videos: Video[] }
  | { kind: 'competition'; competitionId: string; videos: StagedVideo[]; tabs: string[] };

export async function fetchCompetitionSummaries(supabase: SupabaseClient): Promise<CompetitionSummary[]> {
  const { data, error } = await supabase
    .from('videos')
    .select('competition_id, date, competition:competitions(name)')
    .not('competition_id', 'is', null);
  if (error) throw error;
  const byComp = new Map<string, CompetitionSummary>();
  for (const v of (data || []) as unknown as { competition_id: string; date: string; competition: { name: string } | null }[]) {
    const s = byComp.get(v.competition_id);
    if (s) {
      s.count++;
      if (v.date > s.date) s.date = v.date;
    } else {
      byComp.set(v.competition_id, { id: v.competition_id, name: v.competition?.name || '대회', date: v.date, count: 1 });
    }
  }
  return [...byComp.values()].sort((a, b) => b.date.localeCompare(a.date));
}

// 맨 위 큰 영상: 가장 최근 정규운동 날과 가장 최근 대회 중 더 최근 것.
// 정규운동이면 전면/후면 탭, 대회면 결승 → 준결승 → 8강 … 순 탭 (강을 모르면 "경기 1, 2, 3…")
// practice: fetchHeroVideos 결과를 이미 받아 두었으면 넘김 — 대회 목록과 같이 병렬로 받아 왕복을 줄이려고
export async function fetchHomeHero(
  supabase: SupabaseClient, competitions: CompetitionSummary[], practice?: Video[]
): Promise<HomeHeroData> {
  const p = practice ?? (await fetchHeroVideos(supabase));
  const comp = heroCompetition(competitions, p);
  return heroFrom(comp, comp ? await fetchCompetitionVideosStaged(supabase, comp.id) : [], p);
}

/** 맨 위에 올릴 대회 후보 — 가장 최근 대회가 최근 정규운동 날보다 같거나 최근이면 그 대회 */
export function heroCompetition(competitions: CompetitionSummary[], practice: Video[]): CompetitionSummary | null {
  const latest = competitions[0];
  return latest && latest.date >= (practice[0]?.date || '') ? latest : null;
}

/** 후보 대회의 영상이 있으면 대회 히어로, 없으면 정규운동 히어로 */
export function heroFrom(comp: CompetitionSummary | null, staged: StagedVideo[], practice: Video[]): HomeHeroData {
  if (comp && staged.length > 0) return { kind: 'competition', competitionId: comp.id, videos: staged, tabs: stageTabLabels(staged) };
  return { kind: 'practice', videos: practice };
}
