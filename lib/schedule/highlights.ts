// 홈 "대회 소식" 카드에 넣을 내용 — 서버(app/page.tsx)에서 계산해 작은 값만 내려보냄
// (일정 데이터·예측 계산을 홈 JS에 싣지 않으려고)
import { SERIES, SCHEDULE_YEAR } from './data';
import { buildEvents, parseDate, fmt, WD } from './predict';
import notices from './notices.json';
import { Notices, NoticeItem, boardOf, noticeUrl, dedupe } from './notices';

export interface HomeHighlight {
  key: string;
  name: string;
  when: string | null;
  place: string | null;
  href: string;
  external: boolean;
  /** 이름 앞 작은 꼬리표: 공고 출처(서울/경기) 또는 일정 종류(확정/예상) */
  tag: string;
}
export interface HomeHighlights {
  /** 2주 안에 올라온 공고 (최신순) */
  notices: HomeHighlight[];
  /** 오늘 이후 가장 가까운 대회 하나 (기간 제한 없음) */
  next: HomeHighlight | null;
}

const FRESH_DAYS = 14;
const DAY = 864e5;
const EVENTS = buildEvents(SERIES, SCHEDULE_YEAR);

// 한국 날짜 기준 오늘 (서버는 UTC로 돎)
export const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

function when(d: string | null | undefined, e?: string | null) {
  if (!d) return null;
  const f = (s: string) => {
    const x = parseDate(s);
    return `${x.getUTCMonth() + 1}/${x.getUTCDate()}(${WD[x.getUTCDay()]})`;
  };
  const head = `${d.slice(0, 4)}. ${f(d)}`;
  return e && e !== d ? `${head} ~ ${f(e)}` : head;
}

const fromNotice = (i: NoticeItem): HomeHighlight => ({
  key: `n${i.src ?? 'seoul'}${i.id}`,
  name: i.name || i.title,
  when: when(i.date, i.end),
  place: i.place ?? null,
  href: noticeUrl(i),
  external: true,
  tag: boardOf(i).label,
});

export function getHomeHighlights(today = kstToday()): HomeHighlights {
  const t = parseDate(today).getTime();
  const items = dedupe((notices as Notices).items);

  // 게시판에 올라온 날(못 읽었으면 처음 찾은 날)이 2주 안인 공고
  const fresh = items
    .filter((i) => {
      const d = i.posted || i.found;
      return !!d && (t - parseDate(d).getTime()) / DAY <= FRESH_DAYS;
    })
    .map(fromNotice);

  // 가장 가까운 대회: 예상일정의 대회(확정·예상)와 날짜를 읽어 둔 공고 중 아직 끝나지 않은 것
  const ev = EVENTS.find((e) => fmt(e.end) >= today);
  let next: HomeHighlight | null = ev
    ? {
        key: `e${ev.s.id}`,
        name: ev.s.name,
        when: when(fmt(ev.start), fmt(ev.end)),
        place: ev.s.place ?? null,
        href: '/schedule',
        external: false,
        tag: ev.kind,
      }
    : null;
  const evStart = ev ? fmt(ev.start) : '9999';
  const nearNotice = items
    .filter((i) => i.date && (i.end || i.date) >= today && i.date < evStart)
    .sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
  if (nearNotice) next = fromNotice(nearNotice);

  return { notices: fresh, next };
}
