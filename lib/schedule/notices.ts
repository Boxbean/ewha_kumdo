// 서울시검도회·경기도검도회 게시판 새 공지 (scripts/schedule/check_notices.py가 월·금에 notices.json 갱신)
// 예상일정 화면(ScheduleView)과 홈 "대회 소식"(highlights.ts)이 함께 씀 — 서버·클라이언트 어디서나 쓰는 순수 모듈

// name·date·end·place는 본문이나 첨부 공문에서 읽은 값 — 못 읽으면 null
export interface NoticeItem {
  src?: 'seoul' | 'gyeonggi'; id: number; title: string; posted: string | null; files: string[]; found: string; seed: boolean;
  name?: string | null; date?: string | null; end?: string | null; place?: string | null;
}
export interface Notices { checked: string | null; items: NoticeItem[] }

// 출처 게시판 (src가 없는 예전 항목은 서울)
export const BOARDS = {
  seoul: { label: '서울', url: 'http://www.seoulkumdo.org/bbs/board.php?bo_table=seoulkumdo' },
  gyeonggi: { label: '경기', url: 'http://www.kyungkum.org/bbs/board.php?bo_table=kyungkum' },
} as const;
export const boardOf = (i: NoticeItem) => BOARDS[i.src ?? 'seoul'];
export const noticeUrl = (i: NoticeItem) => `${boardOf(i).url}&wr_id=${i.id}`;

// 같은 대회 공지가 두 게시판에 다 올라오면(예: 대선기) 하나만 보여줌 — 날짜와 이름(공백 제외)이 같으면 같은 대회.
// 이름이 조금 다르게 올라오면 둘 다 보일 수 있음
const sameKey = (i: NoticeItem) => `${i.date ?? ''}|${(i.name || i.title).replace(/\s+/g, '')}`;
export function dedupe(items: NoticeItem[]) {
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = sameKey(i);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
