// 대회 일정 예상 계산 — 순수 함수만 둔다. 날짜는 모두 UTC 자정으로 다룬다(시간대 영향 없음).
import { Confidence, FESTIVALS, HOLIDAYS, Occurrence, ScheduleSeries } from './data';

export const WD = '일월화수목금토';
const NTH = ['첫째', '둘째', '셋째', '넷째', '마지막'];
const DAY = 864e5;

export const parseDate = (s: string) => {
  const [a, b, c] = s.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(a, b - 1, c));
};
export const fmt = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
const diffDays = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);
const yearOf = (s: string) => Number(s.slice(0, 4));

export interface Pattern { m: number; w: number; n: number }

// 날짜를 "몇 월 몇째 주 무슨 요일"로 바꾼다. 5주차는 "마지막"으로 본다.
export function pattern(d: Date): Pattern {
  return { m: d.getUTCMonth() + 1, w: d.getUTCDay(), n: Math.min(Math.ceil(d.getUTCDate() / 7), 5) };
}

export function place(p: Pattern, y: number): Date {
  if (p.n === 5) {
    const last = new Date(Date.UTC(y, p.m, 0));
    return addDays(last, -((last.getUTCDay() - p.w + 7) % 7));
  }
  const f = new Date(Date.UTC(y, p.m - 1, 1));
  return addDays(f, ((p.w - f.getUTCDay() + 7) % 7) + (p.n - 1) * 7);
}

export const patternLabel = (p: Pattern) => `${p.m}월 ${NTH[p.n - 1]} ${WD[p.w]}요일`;

export interface Candidate { o: Occurrence; p: Pattern; t: Date; len: number }
export interface Prediction { start: Date; end: Date; lo: Date; hi: Date; spread: number; conf: Confidence; cands: Candidate[] }

// year년 일정을 year 이전 기록으로 추측한다. 가장 최근 해를 기준 날짜로, 나머지는 범위로 쓴다.
export function predict(s: ScheduleSeries, year: number): Prediction | null {
  const occ = s.occ.filter((o) => yearOf(o.d) < year);
  if (!occ.length) return null;
  const cands = occ.map((o) => {
    const d = parseDate(o.d);
    const p = pattern(d);
    return { o, p, t: place(p, year), len: o.e ? diffDays(d, parseDate(o.e)) : 0 };
  });
  const last = cands.reduce((a, b) => (a.o.d > b.o.d ? a : b));
  const ts = cands.map((c) => c.t.getTime());
  const lo = new Date(Math.min(...ts));
  const hi = new Date(Math.max(...ts));
  const spread = diffDays(lo, hi);
  const n = cands.length;
  const conf: Confidence = n >= 3 && spread <= 14 ? '높음' : n >= 2 && spread <= 35 ? '보통' : '낮음';
  return { start: last.t, end: addDays(last.t, last.len), lo, hi, spread, conf, cands };
}

export interface ScheduleEvent {
  s: ScheduleSeries;
  kind: '확정' | '예상';
  conf?: Confidence;
  start: Date;
  end: Date;
  pr: Prediction | null;
  why?: string;
}

export function buildEvents(series: ScheduleSeries[], year: number): ScheduleEvent[] {
  const out: ScheduleEvent[] = [];
  for (const s of series) {
    if (s.confirmed) {
      out.push({ s, kind: '확정', start: parseDate(s.confirmed.d), end: parseDate(s.confirmed.e || s.confirmed.d), pr: null });
      continue;
    }
    const pr = predict(s, year);
    if (s.rule) {
      out.push({ s, kind: '예상', conf: s.rule.conf, start: parseDate(s.rule.d), end: parseDate(s.rule.e || s.rule.d), pr, why: s.rule.why });
    } else if (pr) {
      out.push({ s, kind: '예상', conf: pr.conf, start: pr.start, end: pr.end, pr });
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime() || a.s.name.localeCompare(b.s.name));
}

// 일정이 공휴일과 겹치거나 명절 연휴 앞뒤 3일 안에 있으면 알린다.
export function warnings(ev: ScheduleEvent): string[] {
  const out: string[] = [];
  for (let d = ev.start; d <= ev.end; d = addDays(d, 1)) {
    const h = HOLIDAYS[fmt(d)];
    if (h) out.push(`${d.getUTCMonth() + 1}/${d.getUTCDate()} ${h}`);
  }
  for (const [a, b, name] of FESTIVALS) {
    if (ev.end >= addDays(parseDate(a), -3) && ev.start <= addDays(parseDate(b), 3)) {
      out.push(`${name}(${a.slice(5).replace('-', '/')}~${b.slice(5).replace('-', '/')}) 근처라 일정이 옮겨질 수 있음`);
    }
  }
  return Array.from(new Set(out));
}
