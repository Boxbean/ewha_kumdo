'use client';

import { useEffect, useMemo, useState } from 'react';
import { SERIES, HOLIDAYS, SCHEDULE_YEAR, Region } from '@/lib/schedule/data';
import { ScheduleEvent, buildEvents, warnings, patternLabel, parseDate, fmt, addDays, WD } from '@/lib/schedule/predict';

// 서울시검도회·경기도검도회 게시판 새 공지 (scripts/schedule/check_notices.py가 월·금에 갱신)
// name·date·end·place는 본문이나 첨부 공문에서 읽은 값 — 못 읽으면 null
export interface NoticeItem {
  src?: 'seoul' | 'gyeonggi'; id: number; title: string; posted: string | null; files: string[]; found: string; seed: boolean;
  name?: string | null; date?: string | null; end?: string | null; place?: string | null;
}
export interface Notices { checked: string | null; items: NoticeItem[] }

const Y = SCHEDULE_YEAR;
const G = '#00462A';
const GSOFT = 'rgba(0,70,42,0.08)';
const LINE = '#e0e0e0';
const SUB = '#374151';
const MUTE = '#6B7280';
const RED = '#dc2626';
const REDSOFT = '#fef2f2';
// 출처 게시판 (src가 없는 예전 항목은 서울)
const BOARDS = {
  seoul: { label: '서울', url: 'http://www.seoulkumdo.org/bbs/board.php?bo_table=seoulkumdo' },
  gyeonggi: { label: '경기', url: 'http://www.kyungkum.org/bbs/board.php?bo_table=kyungkum' },
} as const;
const boardOf = (i: NoticeItem) => BOARDS[i.src ?? 'seoul'];
// 같은 대회 공지가 두 게시판에 다 올라오면(예: 대선기) 하나만 보여줌 — 날짜와 이름(공백 제외)이 같으면 같은 대회.
// 이름이 조금 다르게 올라오면 둘 다 보일 수 있음
const sameKey = (i: NoticeItem) => `${i.date ?? ''}|${(i.name || i.title).replace(/\s+/g, '')}`;
function dedupe(items: NoticeItem[]) {
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = sameKey(i);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
const REGIONS: ('전체' | Region)[] = ['전체', '서울', '인천', '경기', '전국'];
const SOON_DAYS = 14; // 새로 등록된 대회 / 다가오는 대회 기준

const EVENTS = buildEvents(SERIES, Y);

const md = (d: Date) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WD[d.getUTCDay()]})`;
const span = (e: ScheduleEvent) => md(e.start) + (e.end > e.start ? ' ~ ' + md(e.end) : '');
const ymd = (d: Date) => fmt(d).replace(/-/g, '');
const tag = (e: ScheduleEvent) => (e.kind === '확정' ? '확정' : '예상');
const isLow = (e: ScheduleEvent) => e.kind === '예상' && e.conf === '낮음';
// 달력 칸에는 대회 이름 앞 3글자만 (말줄임표 없이)
const head3 = (s: string) => Array.from(s).slice(0, 3).join('');

// 지난 개최일: "26년도: 9월 5일 | 25년도: 9월 6일" (최신순)
function kday(a: string, b?: string) {
  const [, m, d] = a.split('-').map(Number);
  if (!b || b === a) return `${m}월 ${d}일`;
  const [, m2, d2] = b.split('-').map(Number);
  return m2 === m ? `${m}월 ${d}~${d2}일` : `${m}월 ${d}일~${m2}월 ${d2}일`;
}
const pastLine = (e: ScheduleEvent) =>
  e.s.occ.slice().sort((a, b) => (a.d < b.d ? 1 : -1)).map((o) => `${o.d.slice(2, 4)}년도: ${kday(o.d, o.e)}`).join(' | ');

// 점선 테두리 — CSS dashed는 작은 도형에서 끊겨 보이고, 줄무늬 배경은 둥근 모서리에서 잘려서
// 모서리까지 둥글게 그려지는 SVG 점선을 배경으로 깔아 씀 (r = 모서리 반경, 요소의 border-radius와 맞춤)
function dashed(c: string, r = 4, w = 1.5): React.CSSProperties {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%'>` +
    // 선을 가장자리에 두고 두 배 굵기로 그려 바깥 절반은 잘리게 함 → 보이는 굵기 = w (Safari도 calc 없이 동작)
    `<rect width='100%' height='100%' rx='${r}' ry='${r}' ` +
    `fill='none' stroke='${c}' stroke-width='${w * 2}' stroke-dasharray='3 2'/></svg>`;
  return {
    border: `${w}px solid transparent`,
    borderRadius: r,
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    backgroundOrigin: 'border-box',
    backgroundClip: 'border-box',
    backgroundSize: '100% 100%',
    backgroundRepeat: 'no-repeat',
  };
}

// 확정 = 초록 채움, 예상 = 초록 실선, 예상(신뢰도 낮음) = 초록 점선
function chipStyle(e: ScheduleEvent, cont = false): React.CSSProperties {
  const ok = e.kind === '확정';
  const base: React.CSSProperties = isLow(e)
    ? { ...dashed(G), backgroundColor: '#fff' }
    : { border: `1.5px solid ${G}`, backgroundColor: ok ? G : GSOFT };
  return { ...base, color: ok ? '#fff' : G, opacity: cont ? 0.55 : 1 };
}

function gcalUrl(e: ScheduleEvent) {
  const title = (e.kind === '확정' ? '' : '[예상] ') + e.s.name;
  const det = e.kind === '확정'
    ? `${Y}년 공문 기준 확정 일정. ${e.s.confirmed?.note || ''}`
    : `지난 기록으로 추측한 예상 일정(신뢰도 ${e.conf}). 공문이 나오면 날짜를 확인하세요.`;
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title)
    + '&dates=' + ymd(e.start) + '/' + ymd(addDays(e.end, 1))
    + '&details=' + encodeURIComponent(det)
    + (e.s.place ? '&location=' + encodeURIComponent(e.s.place) : '');
}

function buildIcs(list: ScheduleEvent[]) {
  const x = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ewha-kumdo//schedule//KO', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${Y} 검도대회 예상 일정`];
  for (const e of list) {
    out.push('BEGIN:VEVENT', `UID:${e.s.id}-${Y}@ewha-kumdo`, 'DTSTAMP:20261222T000000Z',
      `DTSTART;VALUE=DATE:${ymd(e.start)}`, `DTEND;VALUE=DATE:${ymd(addDays(e.end, 1))}`,
      'SUMMARY:' + x((e.kind === '확정' ? '' : '[예상] ') + e.s.name),
      'DESCRIPTION:' + x(e.kind === '확정' ? `${Y}년 공문 기준 확정 일정` : `예상 일정(신뢰도 ${e.conf}). 공문이 나오면 확인하세요.`));
    if (e.s.place) out.push('LOCATION:' + x(e.s.place));
    out.push('END:VEVENT');
  }
  out.push('END:VCALENDAR');
  return out.join('\r\n') + '\r\n';
}

// 공지 날짜 "2026.12.6(일)" / "2027.1.23(토) ~ 1/24(일)"
function noticeDate(d?: string | null, e?: string | null) {
  if (!d) return null;
  const a = parseDate(d);
  const s = `${a.getUTCFullYear()}.${a.getUTCMonth() + 1}.${a.getUTCDate()}(${WD[a.getUTCDay()]})`;
  return e && e !== d ? `${s} ~ ${md(parseDate(e))}` : s;
}

// 대회명 · 날짜 · 장소 한 줄
interface Row { key: string; name: string; tag?: string; when: string | null; place?: string | null; href?: string; onClick?: () => void; isNew?: boolean }

export default function ScheduleView({ notices }: { notices: Notices }) {
  const [month, setMonth] = useState(1);
  const [region, setRegion] = useState<'전체' | Region>('전체');
  const [open, setOpen] = useState<ScheduleEvent | null>(null);
  const [msg, setMsg] = useState('');
  const [today, setToday] = useState<number | null>(null);

  // 오늘 날짜는 화면이 뜬 뒤에만 쓴다(서버 렌더와 어긋나지 않게)
  useEffect(() => {
    const t = new Date();
    setToday(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()));
    if (t.getFullYear() === Y) setMonth(t.getMonth() + 1);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const visible = useMemo(() => EVENTS.filter((e) => region === '전체' || e.s.region === region), [region]);
  const byMonth = (m: number) => visible.filter((e) => e.start.getUTCMonth() + 1 === m);

  // 달력 칸
  const first = new Date(Date.UTC(Y, month - 1, 1));
  const gridStart = addDays(first, -first.getUTCDay());
  const daysIn = new Date(Date.UTC(Y, month, 0)).getUTCDate();
  const weeks = Math.ceil((first.getUTCDay() + daysIn) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));

  // 새로 등록된 대회: 처음 기록(seed)이 아니고 찾은 지 2주 이내인 공지
  const days = (d: string) => (today === null ? NaN : (parseDate(d).getTime() - today) / 864e5);
  const isFresh = (i: NoticeItem) => today !== null && !i.seed && -days(i.found) <= SOON_DAYS;
  const noticeRow = (i: NoticeItem, isNew = false): Row => ({
    key: `n${i.src ?? 'seoul'}${i.id}`, name: i.name || i.title, tag: boardOf(i).label,
    when: noticeDate(i.date, i.end), place: i.place, href: `${boardOf(i).url}&wr_id=${i.id}`, isNew,
  });
  const items = dedupe(notices.items);
  const fresh = items.filter(isFresh).map((i) => noticeRow(i, true));
  const older = items.filter((i) => !isFresh(i)).slice(0, 10).map((i) => noticeRow(i));

  // 다가오는 대회: 오늘부터 2주 안에 열리는 확정 대회 (+ 날짜를 읽어 둔 공지)
  const soon = (d: string) => days(d) >= 0 && days(d) <= SOON_DAYS;
  const upcomingEvents = today === null ? [] : EVENTS.filter((e) => e.kind === '확정' && soon(fmt(e.start)));
  const upcoming: Row[] = [
    ...upcomingEvents.map((e) => ({ key: `e${e.s.id}`, name: e.s.name, when: `${Y}.` + span(e).replace(/^(\d+)\//, '$1.'), place: e.s.place, onClick: () => setOpen(e) })),
    ...items
      .filter((i) => i.date && soon(i.date) && !upcomingEvents.some((e) => fmt(e.start) === i.date))
      .map((i) => noticeRow(i)),
  ];

  function downloadIcs() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buildIcs(visible)], { type: 'text/calendar' }));
    a.download = `kumdo-${Y}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg('받았습니다. 구글 캘린더(PC) → 설정 → 가져오기에서 이 파일을 넣으세요.');
  }

  return (
    <div>
      {/* 일러두기 */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 mb-1.5 text-xs" style={{ color: SUB }}>
        <Legend label="확정" style={{ backgroundColor: G, border: `1.5px solid ${G}` }} />
        <Legend label="예상" style={{ backgroundColor: GSOFT, border: `1.5px solid ${G}` }} />
        <Legend label="예상 · 신뢰도 낮음" style={{ ...dashed(G, 2), backgroundColor: '#fff' }} />
      </div>
      <p className="text-sm font-semibold mb-3" style={{ color: '#111' }}>
        {Y} 예상 대회 {EVENTS.length}개, 확정 {EVENTS.filter((e) => e.kind === '확정').length}개
      </p>

      {/* 월별 정리 */}
      <div data-tour="schedule-months" className="grid grid-cols-6 md:grid-cols-12 gap-1.5 mb-5">
        {Array.from({ length: 12 }, (_, i) => {
          const m = i + 1;
          const es = byMonth(m);
          const on = month === m;
          return (
            <button
              key={m}
              onClick={() => setMonth(m)}
              aria-pressed={on}
              aria-label={`${m}월, 대회 ${es.length}개`}
              className="flex flex-col items-center gap-1.5 rounded-lg border py-2 min-h-[84px] md:min-h-[110px] transition-colors"
              style={{ borderColor: on ? G : LINE, backgroundColor: on ? G : '#fff', color: on ? '#fff' : SUB }}
            >
              <span className="text-sm font-semibold">{m}월</span>
              <span className="flex flex-col-reverse gap-[3px] w-[64%] flex-1">
                {es.map((e) => (
                  <i
                    key={e.s.id}
                    className="block h-[7px] rounded-sm"
                    style={isLow(e)
                      ? { ...dashed(on ? '#fff' : G, 2), opacity: 0.8 }
                      : { border: '1.5px solid currentColor', backgroundColor: e.kind === '확정' ? 'currentColor' : 'transparent', opacity: e.kind === '확정' ? 1 : 0.8 }}
                  />
                ))}
              </span>
              <span className="text-xs opacity-70">{es.length || ''}</span>
            </button>
          );
        })}
      </div>

      {/* 새 공지 */}
      <div data-tour="schedule-notices" className="mb-6 rounded-xl border px-4 py-3 flex flex-col gap-3" style={{ borderColor: LINE }}>
        {fresh.length > 0 && <RowGroup title="새로 등록된 대회" rows={fresh} />}
        {upcoming.length > 0 && <RowGroup title="다가오는 대회" rows={upcoming} />}
        {fresh.length === 0 && upcoming.length === 0 && (
          <p className="text-sm" style={{ color: MUTE }}>최근 2주 동안 새로 등록되거나 2주 안에 열리는 대회가 없습니다.</p>
        )}
        {older.length > 0 && (
          <details>
            <summary className="text-xs cursor-pointer" style={{ color: SUB }}>지난 대회 공지 {older.length}건</summary>
            <ul className="mt-1">{older.map((r) => <RowItem key={r.key} r={r} />)}</ul>
          </details>
        )}
      </div>

      {/* 달력 */}
      <div className="flex items-center justify-center gap-1 mb-3">
        <button onClick={() => setMonth((m) => (m === 1 ? 12 : m - 1))} aria-label="이전 달" className="w-9 h-9 rounded hover:bg-black/5 flex items-center justify-center text-lg">‹</button>
        <span className="font-bold text-base px-4 py-1.5 rounded-full" style={{ backgroundColor: G, color: '#fff' }}>{Y}년 {month}월</span>
        <button onClick={() => setMonth((m) => (m === 12 ? 1 : m + 1))} aria-label="다음 달" className="w-9 h-9 rounded hover:bg-black/5 flex items-center justify-center text-lg">›</button>
      </div>
      <div className="grid grid-cols-5 gap-1.5 mb-3" role="group" aria-label="지역">
        {REGIONS.map((r) => (
          <button
            key={r}
            onClick={() => setRegion(r)}
            aria-pressed={region === r}
            className="h-8 rounded-full border text-sm transition-colors"
            style={{ borderColor: region === r ? G : LINE, backgroundColor: region === r ? G : '#fff', color: region === r ? '#fff' : SUB, fontWeight: region === r ? 600 : 400 }}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-7 border rounded-xl overflow-hidden mb-8" style={{ borderColor: LINE }}>
        {WD.split('').map((w, i) => (
          <div key={w} className="text-center text-xs font-semibold py-2 border-b" style={{ borderColor: LINE, backgroundColor: '#f9fafb', color: i === 0 ? RED : SUB }}>{w}</div>
        ))}
        {cells.map((d, i) => {
          const inMonth = d.getUTCMonth() === month - 1;
          const hol = inMonth ? HOLIDAYS[fmt(d)] : undefined;
          const es = inMonth ? visible.filter((e) => d >= e.start && d <= e.end) : [];
          return (
            <div
              key={i}
              className="flex flex-col gap-[3px] p-0.5 md:p-1 min-h-[72px] md:min-h-[96px] border-b min-w-0"
              style={{
                borderColor: LINE,
                borderRight: (i + 1) % 7 ? `1px solid ${LINE}` : undefined,
                backgroundColor: !inMonth ? '#f9fafb' : hol ? REDSOFT : '#fff',
              }}
            >
              {inMonth && (
                <span className="flex flex-wrap items-baseline gap-x-1 text-xs font-medium leading-tight" style={{ color: hol || d.getUTCDay() === 0 ? RED : SUB }}>
                  {d.getUTCDate()}
                  {hol && <span className="text-[10px] md:text-[11px] font-normal tracking-tight">{hol}</span>}
                </span>
              )}
              {es.map((e) => (
                <button
                  key={e.s.id}
                  onClick={() => setOpen(e)}
                  title={`${e.s.name} · ${tag(e)}`}
                  aria-label={`${e.s.name} · ${tag(e)}`}
                  className="block w-full text-center rounded px-0.5 py-[1px] text-[11px] md:text-xs font-medium whitespace-nowrap overflow-hidden"
                  style={chipStyle(e, +d !== +e.start)}
                >
                  {head3(e.s.short)}
                </button>
              ))}
            </div>
          );
        })}
      </div>

      {/* 연간 예측 일정 */}
      <h2 className="text-base font-bold mb-3" style={{ color: '#111' }}>{Y}년도 연간 예측 일정</h2>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button onClick={downloadIcs} className="h-9 px-4 rounded text-sm font-semibold" style={{ backgroundColor: G, color: '#fff' }}>
          전체 일정 .ics 받기
        </button>
        <span className="text-xs" style={{ color: MUTE }}>
          {msg || '구글 캘린더(PC) → 설정 → 가져오기에서 .ics 파일을 넣으면 한 번에 들어갑니다. 대회 하나만 넣으려면 대회를 누르세요.'}
        </span>
      </div>

      <div>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
          const es = byMonth(m);
          if (!es.length) return null;
          return (
            <div key={m} className="grid grid-cols-1 md:grid-cols-[4rem_minmax(0,1fr)] gap-x-4 border-t py-2" style={{ borderColor: LINE }}>
              <h3 className="text-sm font-bold md:pt-2.5" style={{ color: '#111' }}>{m}월</h3>
              <div className="flex flex-col">
                {es.map((e) => {
                  const past = pastLine(e);
                  return (
                    <button
                      key={e.s.id}
                      onClick={() => setOpen(e)}
                      className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[8.5rem_minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 items-baseline text-left rounded-lg px-2 py-2 hover:bg-black/[0.03] transition-colors"
                    >
                      <span className="col-span-2 md:col-span-1 text-sm font-semibold" style={{ color: '#111' }}>{span(e)}</span>
                      <span className="text-sm font-semibold truncate" style={{ color: '#111' }}>{e.s.name}</span>
                      <span className="text-xs px-2 py-0.5 rounded whitespace-nowrap" style={chipStyle(e)}>{tag(e)}</span>
                      {past && <span className="col-span-2 md:col-start-2 md:col-span-2 text-xs" style={{ color: MUTE }}>{past}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {visible.length === 0 && <p className="text-sm py-6 text-center" style={{ color: MUTE }}>이 지역에는 대회가 없습니다.</p>}
      </div>

      {open && <EventDetail e={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Legend({ label, style }: { label: string; style: React.CSSProperties }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i className="inline-block w-4 h-2.5 rounded-sm" style={style} />
      {label}
    </span>
  );
}

function RowGroup({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div>
      <p className="text-sm font-bold mb-1" style={{ color: G }}>{title}</p>
      <ul>{rows.map((r) => <RowItem key={r.key} r={r} />)}</ul>
    </div>
  );
}

function RowItem({ r }: { r: Row }) {
  const body = (
    <>
      <span className="block text-sm font-medium truncate" style={{ color: '#111' }}>
        {r.isNew && <span className="text-[10px] font-bold px-1 py-[1px] rounded mr-1.5 align-[1px]" style={{ backgroundColor: RED, color: '#fff' }}>NEW</span>}
        {r.tag && <span className="text-[10px] font-semibold px-1 py-[1px] rounded mr-1.5 align-[1px]" style={{ backgroundColor: GSOFT, color: G }}>{r.tag}</span>}
        {r.name}
      </span>
      <span className="block text-xs truncate" style={{ color: MUTE }}>
        {[r.when || '날짜는 원문에서 확인', r.place].filter(Boolean).join(' · ')}
      </span>
    </>
  );
  const cls = 'block w-full text-left -mx-2 px-2 py-1.5 rounded-lg hover:bg-black/[0.03] transition-colors';
  return (
    <li>
      {r.href ? (
        <a href={r.href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a>
      ) : (
        <button onClick={r.onClick} className={cls}>{body}</button>
      )}
    </li>
  );
}

function EventDetail({ e, onClose }: { e: ScheduleEvent; onClose: () => void }) {
  const s = e.s;
  const w = warnings(e);
  const cands = e.pr ? e.pr.cands.slice().sort((a, b) => (a.o.d < b.o.d ? 1 : -1)) : [];
  const past = s.occ.slice().sort((a, b) => (a.d < b.d ? 1 : -1));
  const showRange = e.kind !== '확정' && !e.why && e.pr && e.pr.spread > 0;
  const day = (d: string) => `${d}(${WD[parseDate(d).getUTCDay()]})`;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-labelledby="schedule-dlg-title">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="relative w-full max-w-[520px] max-h-[85vh] overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="relative px-5 pt-4 pb-3" style={{ backgroundColor: G, color: '#fff' }}>
          <h3 id="schedule-dlg-title" className="text-lg font-bold leading-snug pr-10">{s.name}</h3>
          <p className="text-xs opacity-85 mt-0.5">{[s.region, s.place, s.org].filter(Boolean).join(' · ')}</p>
          <button onClick={onClose} aria-label="닫기" className="absolute right-2 top-2 w-10 h-10 text-2xl leading-none">×</button>
        </div>
        <div className="px-5 py-4 flex flex-col gap-3 text-sm" style={{ color: '#111' }}>
          <div>
            <p className="text-xs mb-0.5" style={{ color: MUTE }}>{tag(e)}</p>
            <p className="text-xl font-bold">{Y}. {span(e)}</p>
          </div>
          {showRange && e.pr && (
            <p style={{ color: SUB }}>해마다 날짜가 달라 <b>{md(e.pr.lo)} ~ {md(e.pr.hi)}</b> 사이로 봅니다. 위 날짜는 가장 최근 해를 기준으로 한 것입니다.</p>
          )}
          {e.why && <p style={{ color: SUB }}>{e.why}</p>}
          {e.kind === '확정' && s.confirmed?.note && <p style={{ color: SUB }}>{s.confirmed.note}</p>}
          {s.note && <p style={{ color: SUB }}>{s.note}</p>}
          {w.length > 0 && (
            <div className="rounded-lg px-3 py-2" style={{ backgroundColor: REDSOFT }}>
              {w.map((t) => <p key={t}>{t}</p>)}
            </div>
          )}
          {(cands.length > 0 || past.length > 0) && (
            <div>
              <p className="text-xs mb-1" style={{ color: MUTE }}>이전 대회일정</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {cands.length > 0
                  ? cands.map((c) => (
                    <li key={c.o.d}>
                      {day(c.o.d)}{c.o.round ? ` 제${c.o.round}회` : ''}
                      <span style={{ color: MUTE }}> · {patternLabel(c.p)} → {md(c.t)}</span>
                    </li>
                  ))
                  : past.map((o) => <li key={o.d}>{day(o.d)}{o.round ? ` 제${o.round}회` : ''}</li>)}
              </ul>
            </div>
          )}
          <a
            href={gcalUrl(e)}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start inline-flex items-center h-9 px-4 rounded text-sm font-semibold"
            style={{ backgroundColor: G, color: '#fff' }}
          >
            구글 캘린더에 추가
          </a>
        </div>
      </div>
    </div>
  );
}
