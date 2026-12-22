'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Clock, Search, Trophy, User, X, ArrowUpLeft } from 'lucide-react';

interface Suggest {
  participants: { name: string; count: number }[];
  competitions: { id: string; name: string; year: number; date_start: string | null }[];
}

interface Props {
  open: boolean;
  initialQuery: string;
  onClose: () => void;
}

const RECENT_KEY = 'ekum-recent-searches';
const RECENT_MAX = 8;
const GREEN = '#00462A';

// 최근 검색어는 이 기기에만 저장 — 사생활 모드 등에서 저장소가 막혀도 검색 자체는 동작하도록 모든 접근을 감쌈
function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
function saveRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
  } catch {
    /* 저장 실패는 무시 */
  }
}

// 추천 목록은 화면을 열 때마다 다시 받지 않도록 탭(페이지) 단위로 한 번만
let suggestCache: Promise<Suggest> | null = null;
function fetchSuggest(): Promise<Suggest> {
  if (!suggestCache) {
    suggestCache = fetch('/api/search/suggest')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('suggest failed'))))
      .catch(() => {
        suggestCache = null;
        return { participants: [], competitions: [] };
      });
  }
  return suggestCache;
}

function formatCompDate(d: string | null, year: number) {
  if (!d) return `${year}`;
  const [y, m, day] = d.split('-');
  return `${y}.${Number(m)}.${Number(day)}`;
}

// 검색 화면 — 모바일은 유튜브 앱처럼 화면 전체를 덮고, 데스크톱은 헤더 아래 가운데 패널로.
// 비어 있을 땐 최근 검색어 · 자주 나오는 참가자 · 대회 바로가기를, 입력 중엔 이름/대회 추천을 보여줌
export default function SearchOverlay({ open, initialQuery, onClose }: Props) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [recent, setRecent] = useState<string[]>([]);
  const [data, setData] = useState<Suggest | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // 안드로이드 뒤로 가기로 닫히도록 열 때 기록을 하나 쌓음 — 검색/이동은 그 자리를 replace로 덮어써 뒤로 가기가 두 번 필요하지 않게
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setQ(initialQuery);
    setRecent(loadRecent());
    fetchSuggest().then(setData);
    const t = setTimeout(() => inputRef.current?.focus(), 30);

    window.history.pushState({ ekumSearch: true }, '');
    pushedRef.current = true;
    const onPop = () => {
      pushedRef.current = false;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      clearTimeout(t);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function close() {
    if (pushedRef.current) {
      window.history.back(); // popstate → onClose
    } else {
      onClose();
    }
  }

  function go(url: string) {
    pushedRef.current = false;
    onClose();
    router.replace(url);
  }

  function submit(term: string) {
    const t = term.trim();
    if (!t) return;
    const next = [t, ...recent.filter((x) => x !== t)];
    setRecent(next);
    saveRecent(next);
    go(`/search?q=${encodeURIComponent(t)}`);
  }

  function removeRecent(term: string) {
    const next = recent.filter((x) => x !== term);
    setRecent(next);
    saveRecent(next);
  }

  const term = q.trim();
  const matches = useMemo(() => {
    if (!term || !data) return { people: [], comps: [] };
    const lower = term.toLowerCase();
    return {
      people: data.participants.filter((p) => p.name.includes(term)).slice(0, 6),
      comps: data.competitions.filter((c) => c.name.toLowerCase().includes(lower) || String(c.year).includes(term)).slice(0, 4),
    };
  }, [term, data]);

  if (!open) return null;

  const topPeople = (data?.participants || []).slice(0, 14);
  const recentComps = (data?.competitions || []).slice(0, 5);

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="검색">
      {/* 데스크톱 배경 */}
      <div className="hidden md:block absolute inset-0 bg-black/40" onClick={close} />

      <div className="relative h-full md:h-auto md:max-h-[75vh] md:mt-16 md:mx-auto md:max-w-xl md:rounded-2xl md:shadow-2xl bg-white flex flex-col overflow-hidden search-sheet">
        {/* 검색창 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(q);
          }}
          className="flex items-center gap-1 px-2 h-[56px] flex-shrink-0 border-b"
          style={{ borderColor: '#f0f0f0', paddingTop: 'env(safe-area-inset-top)' }}
        >
          <button type="button" onClick={close} className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100" aria-label="닫기">
            <ArrowLeft size={22} strokeWidth={2} color="#111" />
          </button>
          <div className="flex-1 flex items-center h-10 rounded-full px-3 gap-2" style={{ backgroundColor: '#F2F3F2' }}>
            <Search size={17} strokeWidth={2} color="#6B7280" className="flex-shrink-0" />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="이름, 대회, 날짜(예: 261113) 검색"
              className="flex-1 min-w-0 bg-transparent text-[15px] outline-none placeholder:text-gray-400 [&::-webkit-search-cancel-button]:hidden"
              style={{ color: '#111' }}
            />
            {q && (
              <button type="button" onClick={() => { setQ(''); inputRef.current?.focus(); }} className="w-6 h-6 flex items-center justify-center rounded-full" style={{ backgroundColor: '#C9CCC9' }} aria-label="지우기">
                <X size={14} strokeWidth={2.5} color="#fff" />
              </button>
            )}
          </div>
          <button type="submit" className="flex-shrink-0 whitespace-nowrap h-10 px-3 text-sm font-semibold rounded-full disabled:opacity-40" style={{ color: GREEN }} disabled={!term}>
            검색
          </button>
        </form>

        <div className="flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          {term ? (
            // 입력 중: 추천
            <ul className="py-1">
              <SuggestRow icon={<Search size={18} color="#6B7280" />} onClick={() => submit(term)}>
                <span><strong style={{ color: GREEN }}>{term}</strong> 검색</span>
              </SuggestRow>
              {matches.people.map((p) => (
                <SuggestRow
                  key={`p-${p.name}`}
                  icon={<User size={18} color="#6B7280" />}
                  onClick={() => submit(p.name)}
                  trailing={<span className="text-xs" style={{ color: '#9CA3AF' }}>영상 {p.count}</span>}
                >
                  <Highlight text={p.name} term={term} />
                </SuggestRow>
              ))}
              {matches.comps.map((c) => (
                <SuggestRow
                  key={`c-${c.id}`}
                  icon={<Trophy size={18} color="#6B7280" />}
                  onClick={() => go(`/competition/${c.id}`)}
                  trailing={<span className="text-xs" style={{ color: '#9CA3AF' }}>{formatCompDate(c.date_start, c.year)}</span>}
                >
                  <Highlight text={c.name} term={term} />
                </SuggestRow>
              ))}
            </ul>
          ) : (
            // 비어 있을 때: 최근 검색어 · 참가자 · 대회
            <div className="py-2">
              {recent.length > 0 && (
                <section className="mb-2">
                  <SectionHead>최근 검색어</SectionHead>
                  <ul>
                    {recent.map((r) => (
                      <SuggestRow
                        key={`r-${r}`}
                        icon={<Clock size={18} color="#9CA3AF" />}
                        onClick={() => submit(r)}
                        trailing={
                          <span className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setQ(r); inputRef.current?.focus(); }}
                              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100"
                              aria-label={`${r} 검색창에 넣기`}
                            >
                              <ArrowUpLeft size={17} color="#9CA3AF" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); removeRecent(r); }}
                              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100"
                              aria-label={`${r} 기록 삭제`}
                            >
                              <X size={16} color="#9CA3AF" />
                            </button>
                          </span>
                        }
                      >
                        {r}
                      </SuggestRow>
                    ))}
                  </ul>
                </section>
              )}

              {topPeople.length > 0 && (
                <section className="mb-4">
                  <SectionHead>참가자</SectionHead>
                  <div className="flex flex-wrap gap-2 px-4">
                    {topPeople.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => submit(p.name)}
                        className="h-8 px-3 rounded-full text-[13px] font-medium border active:scale-95 transition-transform"
                        style={{ borderColor: '#d1e8dc', backgroundColor: '#F4FAF6', color: GREEN }}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {recentComps.length > 0 && (
                <section>
                  <SectionHead>대회</SectionHead>
                  <ul>
                    {recentComps.map((c) => (
                      <SuggestRow
                        key={c.id}
                        icon={
                          <span className="w-8 h-8 -ml-1 rounded-full flex items-center justify-center" style={{ backgroundColor: '#F4FAF6' }}>
                            <Trophy size={16} color={GREEN} />
                          </span>
                        }
                        onClick={() => go(`/competition/${c.id}`)}
                        trailing={<span className="text-xs" style={{ color: '#9CA3AF' }}>{formatCompDate(c.date_start, c.year)}</span>}
                      >
                        {c.name}
                      </SuggestRow>
                    ))}
                  </ul>
                </section>
              )}

              {!data && (
                <p className="text-center text-sm py-10" style={{ color: '#B9B9B9' }}>
                  불러오는 중...
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 767px) {
          .search-sheet { animation: ekum-search-in 160ms ease-out; }
        }
        @media (min-width: 768px) {
          .search-sheet { animation: ekum-search-drop 160ms ease-out; }
        }
        @keyframes ekum-search-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        @keyframes ekum-search-drop { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .search-sheet { animation: none; } }
      `}</style>
    </div>
  );
}

function SectionHead({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="px-4 pt-2 pb-2 text-[13px] font-bold" style={{ color: '#374151' }}>
      {children}
    </h3>
  );
}

function SuggestRow({
  icon,
  children,
  trailing,
  onClick,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  trailing?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onClick();
        }}
        className="flex items-center gap-3 px-4 min-h-[48px] cursor-pointer hover:bg-gray-50 active:bg-gray-100"
      >
        <span className="w-6 flex-shrink-0 flex items-center justify-center">{icon}</span>
        <span className="flex-1 min-w-0 truncate text-[15px]" style={{ color: '#111' }}>
          {children}
        </span>
        {trailing}
      </div>
    </li>
  );
}

function Highlight({ text, term }: { text: string; term: string }) {
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <strong style={{ color: GREEN }}>{text.slice(i, i + term.length)}</strong>
      {text.slice(i + term.length)}
    </>
  );
}
