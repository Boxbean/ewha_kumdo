export interface CompetitionSeries {
  key: string;
  label: string;
  names: string[];
}

export const COMPETITION_SERIES: CompetitionSeries[] = [
  { key: 'adult', label: '사회인대회', names: ['사회인대회'] },
  { key: 'seoul-cup', label: '서울컵대회', names: ['서울컵대회'] },
  { key: 'seoul-chairman', label: '서울시 회장기대회', names: ['서울시 회장기대회'] },
  { key: 'univ-league', label: '춘·추계 서울시 대학연맹전', names: ['서울시 춘계 대학연맹전', '서울시 추계 대학연맹전'] },
  { key: 'geumcheon', label: '금천구청장기 대회', names: ['금천구청장기 대회'] },
  { key: 'daeseon', label: '대선기대회', names: ['대선기대회'] },
  { key: 'dobong', label: '도봉구청장기 대회', names: ['도봉구청장기 대회'] },
];

// 관리자에서 프리셋 외 이름으로 등록된 대회(직접 입력)를 위한 시리즈 키.
// 대회명을 UTF-8 → base64url로 바꿔 영문·숫자만 쓰는 키로 만듦 — 예전 키("custom__" + 한글 퍼센트 인코딩)는
// Vercel의 페이지 캐시(ISR)에서 시리즈 페이지·영상목록이 모두 500 에러가 났음 (로컬에서는 재현되지 않음)
const CUSTOM_KEY_PREFIX = 'c-';
const LEGACY_CUSTOM_KEY_PREFIX = 'custom__';

function toBase64Url(text: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string | null {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

export function makeCustomSeriesKey(name: string): string {
  return CUSTOM_KEY_PREFIX + toBase64Url(name);
}

function customSeriesFromKey(key: string): CompetitionSeries | undefined {
  let name: string | null = null;
  if (key.startsWith(CUSTOM_KEY_PREFIX)) {
    name = fromBase64Url(key.slice(CUSTOM_KEY_PREFIX.length));
  } else if (key.startsWith(LEGACY_CUSTOM_KEY_PREFIX)) {
    // 예전에 공유된 링크도 열리도록 (가능한 환경에서)
    try {
      name = decodeURIComponent(key.slice(LEGACY_CUSTOM_KEY_PREFIX.length));
    } catch {
      name = null;
    }
  }
  if (!name) return undefined;
  return { key: makeCustomSeriesKey(name), label: name, names: [name] };
}

export function getSeriesByKey(key: string): CompetitionSeries | undefined {
  return COMPETITION_SERIES.find((s) => s.key === key) || customSeriesFromKey(key);
}

export function getSeriesByName(name: string): CompetitionSeries | undefined {
  return (
    COMPETITION_SERIES.find((s) => s.names.includes(name)) ||
    (name ? { key: makeCustomSeriesKey(name), label: name, names: [name] } : undefined)
  );
}

/**
 * 프리셋 시리즈 + DB에 존재하지만 프리셋에 없는 대회명(관리자 "직접 입력")을 개별 시리즈로 합친 합집합 목록.
 * 관리자 대회 목록과 대회 탭 카드 목록이 항상 같은 대회 집합을 반영하도록 한다.
 */
export function buildSeriesUnion(existingNames: string[]): CompetitionSeries[] {
  const presetNames = new Set(COMPETITION_SERIES.flatMap((s) => s.names));
  const extraNames = Array.from(new Set(existingNames.filter((n) => n && !presetNames.has(n))));
  const extraSeries: CompetitionSeries[] = extraNames.map((name) => ({
    key: makeCustomSeriesKey(name),
    label: name,
    names: [name],
  }));
  return [...COMPETITION_SERIES, ...extraSeries];
}
