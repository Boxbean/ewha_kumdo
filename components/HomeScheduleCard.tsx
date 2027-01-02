'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { HomeHighlight, HomeHighlights } from '@/lib/schedule/highlights';
import SectionTitle from './SectionTitle';

// 홈 "대회 소식" — 2주 안에 올라온 공고가 있으면 [새 공고]와 [다가오는 대회] 중 하나를 들어올 때마다 무작위로,
// 없으면 [다가오는 대회]만 보여줌. 고르기는 서버 HTML과 첫 렌더가 같아야 해서 마운트 후에 하고,
// 그동안은 같은 높이로 자리만 잡아 두어(투명) 아래 영상이 밀리지 않게 함
export default function HomeScheduleCard({ notices, next }: HomeHighlights) {
  const [pick, setPick] = useState<{ label: string; item: HomeHighlight; more: number } | null>(null);

  useEffect(() => {
    const showNotice = notices.length > 0 && (!next || Math.random() < 0.5);
    if (showNotice) {
      // 새 공고가 여러 건이면 그중 하나도 무작위로
      const i = Math.floor(Math.random() * notices.length);
      setPick({ label: '새 공고', item: notices[i], more: notices.length - 1 });
    } else if (next) {
      setPick({ label: '다가오는 대회', item: next, more: 0 });
    }
  }, [notices, next]);

  if (notices.length === 0 && !next) return null;

  const it = pick?.item;
  const body = (
    <>
      <span className="flex items-center gap-1.5 min-w-0">
        {pick?.label === '새 공고' && (
          <span className="flex-shrink-0 text-[10px] font-bold px-1 py-[1px] rounded" style={{ backgroundColor: '#dc2626', color: '#fff' }}>NEW</span>
        )}
        {it && (
          <span className="flex-shrink-0 text-[10px] font-semibold px-1 py-[1px] rounded" style={{ backgroundColor: 'rgba(0,70,42,0.08)', color: '#00462A' }}>
            {it.tag}
          </span>
        )}
        <span className="text-sm font-semibold truncate" style={{ color: '#111' }}>{it?.name ?? '\u00a0'}</span>
      </span>
      <span className="block text-xs truncate mt-0.5" style={{ color: '#6B7280' }}>
        {it ? [it.when ?? '날짜는 공고에서 확인', it.place].filter(Boolean).join(' · ') : '\u00a0'}
      </span>
    </>
  );
  const cls = 'block rounded-xl border px-3.5 py-2.5 hover:bg-black/[0.02] transition-colors';

  return (
    <section data-tour="home-schedule" className="mb-6 transition-opacity duration-200" style={{ opacity: pick ? 1 : 0 }}>
      <div className="flex items-baseline justify-between mb-2">
        <SectionTitle sub={pick ? pick.label + (pick.more > 0 ? ` 외 ${pick.more}건` : '') : undefined}>대회 소식</SectionTitle>
        <Link href="/schedule" className="text-xs py-2 -my-2 pl-3" style={{ color: '#6B7280' }}>
          예상일정 ›
        </Link>
      </div>
      {it?.external ? (
        <a href={it.href} target="_blank" rel="noopener noreferrer" className={cls} style={{ borderColor: '#e0e0e0' }}>{body}</a>
      ) : (
        <Link href={it?.href ?? '/schedule'} className={cls} style={{ borderColor: '#e0e0e0' }}>{body}</Link>
      )}
    </section>
  );
}
