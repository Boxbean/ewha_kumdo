import { SupabaseClient } from '@supabase/supabase-js';
import { BracketMatch, Video } from './types';
import { assignMatchNumbers, buildSideStructure, groupByDivision, groupBySide } from './bracket';
import { VIDEO_SELECT } from './videoQueries';

// 대회 영상의 "몇 강 · 몇 번째 경기" 정보 — 홈 상단(대회일 때 탭 정렬·이름), 홈 대회 줄 카드, 영상 상세의 같은 날짜 영상 카드에서 사용.
// 대진표에 연결된 영상은 대진표 위치로 계산하고, 연결이 없으면 제목("결승", "준결승", "8강", "4단부" 등)에서 읽음

export interface StageInfo {
  /** "결승" · "준결승" · "8강" · "3·4위전" — 모르면 null */
  stage: string | null;
  /** 정렬용: 결승 1 → 3·4위전 1.5 → 준결승 2 → 8강 3 → 16강 4 … → 모름 99 */
  rank: number;
  /** 대진표의 경기 번호 (대진표 화면의 번호 원과 같은 번호) */
  number: number | null;
  /** 같은 대회에 개인전/단체전 등 여러 대진표가 있을 때 구분용 짧은 이름 */
  division: string | null;
}

export type StagedVideo = Video & {
  /** 카드 배지: "8강 · 12경기" */
  stage_label: string | null;
  /** 탭 이름용: "개인전 결승" (경기번호 없이) */
  stage_name: string | null;
  stage_rank: number;
};

const UNKNOWN_RANK = 99;

function rankForN(n: number): number {
  // 2강(결승)=1, 4강=2, 8강=3, 16강=4 …
  return Math.max(1, Math.round(Math.log2(n)));
}

function labelForN(n: number): string {
  if (n <= 2) return '결승';
  if (n === 4) return '준결승';
  return `${n}강`;
}

export function stageFromTitle(title: string): { stage: string; rank: number } | null {
  const t = title.replace(/\s+/g, ' ');
  if (/3\s*[·.,]?\s*4\s*위/.test(t)) return { stage: '3·4위전', rank: 1.5 };
  if (/준\s*결승|4강/.test(t)) return { stage: '준결승', rank: 2 };
  if (/결승/.test(t)) return { stage: '결승', rank: 1 };
  const m = t.match(/(\d{1,3})\s*강/);
  if (m) {
    const n = Number(m[1]);
    if (n >= 2 && (n & (n - 1)) === 0) return { stage: labelForN(n), rank: rankForN(n) };
  }
  return null;
}

/** 제목의 부문: "4단부", "개인전", "단체전" */
export function divisionFromTitle(title: string): string | null {
  const m = title.match(/(\d단부|개인전|단체전)/);
  return m ? m[1] : null;
}

/** 대진표 매치들 → 매치 id별 강·경기번호. 결승 매치가 없는(입력이 덜 된) 대진표는 강을 계산하지 않음 */
export function buildBracketStageMap(matches: BracketMatch[]): Map<string, StageInfo> {
  const out = new Map<string, StageInfo>();
  const groups = groupByDivision(matches);
  // 대진표마다 종목이 다르면(개인전·단체전) 종목으로, 같은 종목이 여럿이면(단별대회 2~6단부) 부문 이름으로 구분
  const eventTypesDistinct = new Set(groups.map((g) => g.event_type)).size === groups.length;
  for (const g of groups) {
    const bySide = groupBySide(g.matches);
    const final = bySide.final[0] || null;
    const structA = buildSideStructure(bySide.A);
    const structB = buildSideStructure(bySide.B);
    const numbers = final ? assignMatchNumbers(structA, structB, final) : new Map<string, number>();
    const division = groups.length > 1 ? (eventTypesDistinct && g.event_type) || g.division : null;
    for (const m of g.matches) {
      if (m.is_bye) continue;
      let stage: string | null = null;
      let rank = UNKNOWN_RANK;
      if (m.third_place_match) {
        stage = '3·4위전';
        rank = 1.5;
      } else if (m.side === 'final') {
        stage = '결승';
        rank = 1;
      } else if (final) {
        const struct = m.side === 'A' ? structA : structB;
        if (struct) {
          const n = Math.pow(2, struct.maxRound - m.round + 2);
          stage = labelForN(n);
          rank = rankForN(n);
        }
      }
      out.set(m.id, { stage, rank, number: numbers.get(m.id) ?? null, division });
    }
  }
  return out;
}

export function stageInfoFor(video: Video, bracketMap?: Map<string, StageInfo>): StageInfo {
  const fromBracket = video.bracket_match_id ? bracketMap?.get(video.bracket_match_id) : undefined;
  if (fromBracket?.stage) return fromBracket;
  const t = stageFromTitle(video.title);
  return {
    stage: t?.stage ?? null,
    rank: t?.rank ?? UNKNOWN_RANK,
    number: fromBracket?.number ?? null,
    division: fromBracket?.division ?? divisionFromTitle(video.title),
  };
}

/** 카드 배지용: "8강 · 12경기", "결승", 강을 모르면 "12경기" */
export function stageBadge(info: StageInfo): string | null {
  const parts = [info.division, info.stage, info.number ? `${info.number}경기` : null].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

/** 결승 → 준결승 → 8강 … 순, 같은 강 안에서는 부문 → 경기번호 → 등록순 */
export function sortByStage<T extends Video>(videos: T[], infos: Map<string, StageInfo>): T[] {
  return [...videos].sort((a, b) => {
    const ia = infos.get(a.id)!;
    const ib = infos.get(b.id)!;
    if (ia.rank !== ib.rank) return ia.rank - ib.rank;
    const da = ia.division || '';
    const db = ib.division || '';
    if (da !== db) return da.localeCompare(db, 'ko');
    if ((ia.number ?? 1e9) !== (ib.number ?? 1e9)) return (ia.number ?? 1e9) - (ib.number ?? 1e9);
    return a.created_at.localeCompare(b.created_at);
  });
}

/**
 * 홈 상단 탭 이름 — 강을 아는 영상은 "결승", "준결승", "8강 2"처럼(같은 이름이 여러 개면 번호),
 * 강을 모르는 영상은 "경기 1", "경기 2"… (정렬된 순서 기준)
 */
export function stageTabLabels(videos: Pick<StagedVideo, 'stage_name'>[]): string[] {
  const total = new Map<string, number>();
  for (const v of videos) if (v.stage_name) total.set(v.stage_name, (total.get(v.stage_name) || 0) + 1);
  const seen = new Map<string, number>();
  let unknown = 0;
  return videos.map(({ stage_name: b }) => {
    if (!b) return `경기 ${++unknown}`;
    const n = (seen.get(b) || 0) + 1;
    seen.set(b, n);
    return (total.get(b) || 0) > 1 ? `${b} ${n}` : b;
  });
}

/** 한 대회(또는 여러 대회)의 대진표를 읽어 매치별 강·경기번호 계산 */
export async function fetchStageMap(supabase: SupabaseClient, competitionIds: string[]): Promise<Map<string, StageInfo>> {
  if (competitionIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from('bracket_matches')
    .select('id, competition_id, division, event_type, side, round, match_no, is_bye, third_place_match')
    .in('competition_id', competitionIds);
  if (error) return new Map(); // 대진표 정보가 없어도 영상 목록은 보여야 하므로 조용히 생략
  const byComp = new Map<string, BracketMatch[]>();
  for (const m of (data || []) as BracketMatch[]) {
    const list = byComp.get(m.competition_id) || [];
    list.push(m);
    byComp.set(m.competition_id, list);
  }
  const out = new Map<string, StageInfo>();
  for (const list of byComp.values()) for (const [k, v] of buildBracketStageMap(list)) out.set(k, v);
  return out;
}

/** 영상들에 강 정보를 붙이고 결승부터 정렬 */
export function attachStages(videos: Video[], bracketMap: Map<string, StageInfo>): StagedVideo[] {
  const infos = new Map(videos.map((v) => [v.id, stageInfoFor(v, bracketMap)]));
  return sortByStage(videos, infos).map((v) => {
    const info = infos.get(v.id)!;
    return {
      ...v,
      stage_label: stageBadge(info),
      stage_name: info.stage ? [info.division, info.stage].filter(Boolean).join(' ') : null,
      stage_rank: info.rank,
    };
  });
}

/** 한 대회의 영상 전체(최대 limit개)를 결승부터 정렬해 강 배지와 함께 */
export async function fetchCompetitionVideosStaged(
  supabase: SupabaseClient,
  competitionId: string,
  limit = 200
): Promise<StagedVideo[]> {
  const [{ data, error }, bracketMap] = await Promise.all([
    supabase.from('videos').select(VIDEO_SELECT).eq('competition_id', competitionId).order('created_at', { ascending: true }).limit(limit),
    fetchStageMap(supabase, [competitionId]),
  ]);
  if (error) throw error;
  return attachStages((data as Video[]) || [], bracketMap);
}
