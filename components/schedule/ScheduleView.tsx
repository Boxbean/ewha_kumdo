'use client';

import { useEffect, useMemo, useState } from 'react';
import { SERIES, HOLIDAYS, SCHEDULE_YEAR, Region } from '@/lib/schedule/data';
import { ScheduleEvent, buildEvents, warnings, patternLabel, parseDate, fmt, addDays, WD } from '@/lib/schedule/predict';

// 서울시검도회 게시판 새 공지 (scripts/schedule/check_notices.py가 월·금에 갱신)
export interface NoticeItem { id: number; title: string; posted: string | null; files: string[]; found: string; seed: boolean }
export interface Notices { checked: string | null; items: NoticeItem[] }

const Y = SCHEDULE_YEAR;
const G = '#00462A';
const GSOFT = 'rgba(0,70,42,0.08)';
const LINE = '#e0e0e0';
const SUB = '#374151';
const MUTE = '#6B7280';
const RED = '#dc2626';
const REDSOFT = '#fef2f2';
const BOARD = 'http://www.seoulkumdo.org/bbs/board.php?bo_table=seoulkumdo';
const REGIONS: ('전체' | Region)[] = ['전체', '서울', '인천', '경기', '지방', '기타'];

const EVENTS = buildEvents(SERIES, Y);

const md = (d: Date) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WD[d.getUTCDay()]})`;
const span = (e: ScheduleEvent) => md(e.start) + (e.end > e.start ? ' ~ ' + md(e.end) : '');
const ymd = (d: Date) => fmt(d).replace(/-/g, '');
const tag = (e: ScheduleEvent) => (e.kind === '확정' ? '확정' : `예상 · ${e.conf}`);
const isLow = (e: ScheduleEvent) => e.kind === '예상' && e.conf === '낮음';

// 지난 개최일: "24년도: 9월 22일 | 25년도: 9월 14일"
function kday(a: string, b?: string) {
  const [, m, d] = a.split('-').map(Number);
  if (!b || b === a) return `${m}월 ${d}일`;
  const [, m2, d2] = b.split('-').map(Number);
  return m2 === m ? `${m}월 ${d}~${d2}일` : `${m}월 ${d}일~${m2}월 ${d2}일`;
}
const pastLine = (e: ScheduleEvent) =>
  e.s.occ.slice().sort((a, b) => (a.d < b.d ? -1 : 1)).map((o) => `${o.d.slice(2, 4)}년도: ${kday(o.d, o.e)}`).join(' | ');

// 확정 = 초록 채움, 예상 = 초록 테두리, 신뢰도 낮음 = 점선
function chipStyle(e: ScheduleEvent, cont = false): React.CSSProperties {
  const ok = e.kind === '확정';
  return {
    border: `1.5px ${isLow(e) ? 'dashed' : 'solid'} ${G}`,
    backgroundColor: ok ? G : isLow(e) ? '#fff' : GSOFT,
    color: ok ? '#fff' : G,
    opacity: cont ? 0.55 : 1,
  };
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

export default function ScheduleView({ notices }: { notices: Notices }) {
  const [month, setMonth] = useState(1);
  const [region, setRegion] = useState<'전체' | Region>('전체');
  const [open, setOpen] = useState<ScheduleEvent | null>(null);
  const [msg, setMsg] = useState('');
  const [now, setNow] = useState<number | null>(null);

  // 오늘 날짜는 화면이 뜬 뒤에만 쓴다(서버 렌더와 어긋나지 않게)
  useEffect(() => {
    const t = new Date();
    setNow(t.getTime());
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

  // 새 공지: 처음 기록(seed)이 아니고 찾은 지 2주 이내
  const isNew = (i: NoticeItem) => now !== null && !i.seed && (now - parseDate(i.found).getTime()) / 864e5 <= 14;
  const fresh = notices.items.filter(isNew);
  const older = notices.items.filter((i) => !isNew(i)).slice(0, 8);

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
      {/* 새 공지 */}
      <div data-tour="schedule-notices" className="mb-5 rounded-xl border overflow-hidden" style={{ borderColor: LINE }}>
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 px-4 py-2.5 border-b" style={{ backgroundColor: GSOFT, borderColor: LINE }}>
          <span className="text-sm font-bold" style={{ color: G }}>
            {fresh.length > 0 && <span className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle" style={{ backgroundColor: RED }} />}
            새 공지 {fresh.length}건
          </span>
          <span className="text-xs" style={{ color: MUTE }}>
            서울시검도회 게시판 · 월·금 확인{notices.checked ? ` · 마지막 확인 ${notices.checked}` : ''}
          </span>
        </div>
        {fresh.length > 0 ? (
          <ul className="py-1">{fresh.map((i) => <NoticeRow key={i.id} item={i} isNew />)}</ul>
        ) : (
          <p className="px-4 py-2.5 text-sm" style={{ color: MUTE }}>최근 2주 동안 새로 올라온 대회 공지가 없습니다.</p>
        )}
        {older.length > 0 && (
          <details>
            <summary className="px-4 py-2 text-xs cursor-pointer border-t" style={{ color: SUB, borderColor: LINE }}>지난 대회 공지 {older.length}건</summary>
            <ul className="pb-1">{older.map((i) => <NoticeRow key={i.id} item={i} />)}</ul>
          </details>
        )}
      </div>

      {/* 안내 */}
      <p className="text-sm mb-3" style={{ color: SUB }}>
        대회 공문과 지난 개최일로 추측한 {Y}년 일정입니다. 초록색으로 채워진 것은 공문이 나온 확정 일정입니다. 대회를 누르면 근거가 된 날짜가 보입니다.
      </p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mb-4 text-xs" style={{ color: SUB }}>
        <Legend label="확정" style={{ backgroundColor: G, border: `1.5px solid ${G}` }} />
        <Legend label="예상(신뢰도 보통 이상)" style={{ backgroundColor: GSOFT, border: `1.5px solid ${G}` }} />
        <Legend label="예상(신뢰도 낮음)" style={{ border: `1.5px dashed ${G}` }} />
        <span>대회 {EVENTS.length}개 · 확정 {EVENTS.filter((e) => e.kind === '확정').length}개</span>
      </div>

      {/* 1년 한눈에 */}
      <div data-tour="schedule-months" className="grid grid-cols-6 md:grid-cols-12 gap-1.5 mb-6">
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
                    style={{ border: `1.5px ${isLow(e) ? 'dashed' : 'solid'} currentColor`, backgroundColor: e.kind === '확정' ? 'currentColor' : 'transparent', opacity: e.kind === '확정' ? 1 : 0.7 }}
                  />
                ))}
              </span>
              <span className="text-xs opacity-70">{es.length || ''}</span>
            </button>
          );
        })}
      </div>

      {/* 달력 */}
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <div className="flex items-center gap-1">
          <button onClick={() => setMonth((m) => (m === 1 ? 12 : m - 1))} aria-label="이전 달" className="w-9 h-9 rounded hover:bg-black/5 flex items-center justify-center text-lg">‹</button>
          <span className="font-bold text-base px-4 py-1.5 rounded-full" style={{ backgroundColor: G, color: '#fff' }}>{Y}년 {month}월</span>
          <button onClick={() => setMonth((m) => (m === 12 ? 1 : m + 1))} aria-label="다음 달" className="w-9 h-9 rounded hover:bg-black/5 flex items-center justify-center text-lg">›</button>
        </div>
        <div className="flex flex-wrap gap-1.5 ml-auto" role="group" aria-label="지역">
          {REGIONS.map((r) => (
            <button
              key={r}
              onClick={() => setRegion(r)}
              aria-pressed={region === r}
              className="h-8 px-3 rounded-full border text-sm transition-colors"
              style={{ borderColor: region === r ? G : LINE, backgroundColor: region === r ? G : '#fff', color: region === r ? '#fff' : SUB, fontWeight: region === r ? 600 : 400 }}
            >
              {r}
            </button>
          ))}
        </div>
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
              className="flex flex-col gap-[3px] p-0.5 md:p-1 min-h-[72px] md:min-h-[96px] border-b"
              style={{
                borderColor: LINE,
                borderRight: (i + 1) % 7 ? `1px solid ${LINE}` : undefined,
                backgroundColor: !inMonth ? '#f9fafb' : hol ? REDSOFT : '#fff',
              }}
            >
              {inMonth && (
                <span className="flex flex-wrap items-baseline gap-1 text-xs font-medium" style={{ color: hol || d.getUTCDay() === 0 ? RED : SUB }}>
                  {d.getUTCDate()}
                  {hol && <span className="hidden md:inline text-[11px] font-normal">{hol}</span>}
                </span>
              )}
              {es.map((e) => (
                <button
                  key={e.s.id}
                  onClick={() => setOpen(e)}
                  title={`${e.s.name} · ${tag(e)}`}
                  className="block w-full text-left rounded px-1 md:px-1.5 py-[1px] text-[11px] md:text-xs font-medium truncate"
                  style={chipStyle(e, +d !== +e.start)}
                >
                  {e.s.short}
                </button>
              ))}
            </div>
          );
        })}
      </div>

      {/* 연간 일정 */}
      <h2 className="text-base font-bold mb-1" style={{ color: '#111' }}>연간 일정</h2>
      <p className="text-xs mb-3" style={{ color: MUTE }}>같은 날 열리는 대회도 모두 넣었습니다. 예상 일정은 공문이 나오면 꼭 다시 확인하세요.</p>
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
                      <span className="text-xs px-2 py-0.5 rounded-full whitespace-nowrap" style={chipStyle(e)}>{tag(e)}</span>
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

function NoticeRow({ item, isNew }: { item: NoticeItem; isNew?: boolean }) {
  return (
    <li>
      <a
        href={`${BOARD}&wr_id=${item.id}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-baseline gap-3 px-4 py-2 hover:bg-black/[0.03] transition-colors"
      >
        <span className="flex-1 min-w-0 text-sm font-medium truncate" style={{ color: '#111' }}>
          {isNew && <span className="text-[10px] font-bold px-1 py-[1px] rounded mr-1.5 align-[1px]" style={{ backgroundColor: RED, color: '#fff' }}>NEW</span>}
          {item.title}
        </span>
        {item.posted && <span className="text-xs whitespace-nowrap" style={{ color: MUTE }}>{item.posted.slice(5).replace('-', '/')} 게시</span>}
      </a>
    </li>
  );
}

function EventDetail({ e, onClose }: { e: ScheduleEvent; onClose: () => void }) {
  const s = e.s;
  const w = warnings(e);
  const src = (o: { src: string; doc?: string; unc?: boolean }) => (o.src === 'doc' ? `공문: ${o.doc}` : '달력 기록' + (o.unc ? ' (±1일)' : ''));
  const cands = e.pr ? e.pr.cands.slice().sort((a, b) => (a.o.d < b.o.d ? 1 : -1)) : [];
  const showRange = e.kind !== '확정' && !e.why && e.pr && e.pr.spread > 0;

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
          <div>
            <p className="text-xs mb-1" style={{ color: MUTE }}>근거</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {e.kind === '확정' && s.confirmed ? (
                <li>{s.confirmed.doc} (제{s.confirmed.round}회)</li>
              ) : (
                cands.map((c) => (
                  <li key={c.o.d}>
                    {c.o.d}({WD[parseDate(c.o.d).getUTCDay()]}) · {patternLabel(c.p)} → {md(c.t)}
                    <span style={{ color: MUTE }}> · {src(c.o)}{c.o.round ? ` · 제${c.o.round}회` : ''}{c.o.note ? ` · ${c.o.note}` : ''}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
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
