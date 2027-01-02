// 영상 카드 썸네일 안 흰 글씨 — "이은재 vs 박수빈" 형태.
// 카드는 대회명·날짜 같은 상위 제목 아래 묶여 보이므로, 대회명 없이 누가 붙었는지만 보여줌

type MatchupSource = {
  id?: string;
  title: string;
  participants: string[];
  bracket_match?: {
    player1_name?: string;
    player2_name?: string;
    player1_is_ours: boolean;
    player2_is_ours: boolean;
  } | null;
};

// 이름 뒤에 붙는 것: (v1)·앵글1 같은 버전, 단체전 포지션, 강·경기 구분, 홍/백 표시, 닫는 괄호·물음표
const TRAILING = [
  /\s*\((?:v\d+|\d+)\)$/i,
  /\)\s*\d+$/,
  /\s*앵글\s*\d*$/,
  /\s*(?:주장전|대표전|중견전|부장전|차봉전|선봉전|선봉|연장전?)$/,
  /\s*(?:개인전|단체전|준결승?|결승전?|\d+강|\d+회전)$/,
  /\s*\((?:홍|백|청)[^()]*\)$/,
  /[\s,]+(?:홍|백|청|벡)$/,
  /[?)\]\s,]+$/,
];

function stripTrailing(s: string): string {
  let prev: string;
  do {
    prev = s;
    for (const re of TRAILING) s = s.replace(re, '');
  } while (s !== prev);
  return s;
}

// 한쪽 문자열에서 이름(또는 팀명) 하나 — 맨 끝 낱말. "송무관(이승은)"처럼 괄호 안이 이름이면 괄호 안
function lastName(side: string): string | null {
  const s = stripTrailing(side.trim());
  const paren = s.match(/\(\s*([^()]+?)\s*\)$/);
  if (paren && !/^(?:홍|백|청)/.test(paren[1])) return paren[1];
  const tokens = s.split(/[\s_(\[]+/).filter(Boolean);
  if (tokens.length === 0) return null;
  const last = tokens[tokens.length - 1];
  // "고려대 B", "one 도장"처럼 띄어 쓴 팀 이름은 앞 낱말과 붙임
  if ((/^[A-Za-z0-9]$/.test(last) || last === '도장') && tokens.length > 1) return tokens[tokens.length - 2] + last;
  return last;
}

// 제목에서 줄인 이름("수연", "히라노")이나 붙여 쓴 이름("이화여대A김민지")을 참가자 태그의 전체 이름으로
function matchParticipant(name: string, participants: string[]): string {
  const hits = participants.filter((p) => p === name || p.includes(name) || name.includes(p));
  return hits.length === 1 ? hits[0] : name;
}

// 같은 사람(팀)인지 — 띄어쓰기 차이("고려대A" / "고려대 A")와 줄인 이름("다인" / "최다인")은 같은 것으로
function samePerson(a: string, b: string): boolean {
  const x = a.replace(/\s/g, '');
  const y = b.replace(/\s/g, '');
  return x === y || x.includes(y) || y.includes(x);
}

/** 제목의 "A vs B"에서 양쪽 이름. 못 찾거나 한 제목에 경기가 여럿이면 null */
export function matchupFromTitle(title: string, participants: string[] = []): [string, string] | null {
  const t = title.replace(/\s+/g, ' ');
  if ((t.match(/vs/gi) || []).length !== 1) return null;
  const m = t.match(/^(.*?)\s*vs\.?\s*(.*)$/i);
  if (!m) return null;
  // "이은솔 김민지 남서현 vs 김민채 최다인 이수연" 같은 단체 모의시합 — 양쪽 다 여러 명이면 한 사람씩 고를 수 없음
  const countIn = (s: string) => participants.filter((p) => s.includes(p)).length;
  if (countIn(m[1]) > 1 && countIn(m[2]) > 1) return null;
  const a = lastName(m[1]);
  const b = lastName(m[2]);
  if (!a || !b) return null;
  return [matchParticipant(a, participants), matchParticipant(b, participants)];
}

// 참가자 3명 이상이면 한 명만 보여주는데, 늘 첫 태그만 나오지 않도록 영상 id로 고름 (영상마다 고정)
function featuredIndex(key: string, mod: number): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash % mod;
}

/**
 * 썸네일 흰 글씨. 순서:
 * 1) 제목의 "A vs B" — 대진표 선수와 같은 사람이면 대진표 이름(정확한 표기, 우리 쪽 먼저)으로.
 *    단체전 영상은 대진표에 팀 이름만 있으므로 제목의 개인 이름을 그대로 씀
 * 2) 대진표 두 선수  3) 참가자 2명 → "A vs B"  4) 1명 / "OOO 외 N명"  5) 제목
 */
export function matchupHeadline(video: MatchupSource): string {
  const bm = video.bracket_match;
  const bracketPair: [string, string] | null =
    bm?.player1_name && bm?.player2_name
      ? bm.player2_is_ours && !bm.player1_is_ours
        ? [bm.player2_name, bm.player1_name]
        : [bm.player1_name, bm.player2_name]
      : null;
  const fromTitle = matchupFromTitle(video.title, video.participants);
  if (fromTitle) {
    const sameMatch = bracketPair && fromTitle.some((n) => bracketPair.some((b) => samePerson(n, b)));
    const [a, b] = sameMatch ? bracketPair : fromTitle;
    return `${a} vs ${b}`;
  }
  if (bracketPair) return `${bracketPair[0]} vs ${bracketPair[1]}`;
  const p = video.participants;
  if (p.length === 2) return `${p[0]} vs ${p[1]}`;
  if (p.length === 1) return p[0];
  if (p.length > 2) return `${p[featuredIndex(video.id || video.title, p.length)]} 외 ${p.length - 1}명`;
  return video.title;
}
