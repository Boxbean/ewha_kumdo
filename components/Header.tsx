'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import PushNotificationButton from './PushNotificationButton';
import dynamic from 'next/dynamic';
import { TUTORIAL_ENABLED } from './TutorialTour';

// 검색 화면은 열기 전엔 아무것도 그리지 않으므로, 모든 페이지 JS에 싣지 않고 처음 열 때(또는 버튼에 손이 갈 때) 불러옴
const loadSearch = () => import('./SearchOverlay');
const SearchOverlay = dynamic(loadSearch, { ssr: false });

interface HeaderProps {
  onToggleSidebar: () => void;
}

export default function Header({ onToggleSidebar }: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchSeed, setSearchSeed] = useState('');
  // 한 번 연 뒤로는 계속 그려 둠 (닫을 때 내부 정리 effect가 돌도록)
  const [searchUsed, setSearchUsed] = useState(false);

  // 검색 결과 화면에서 다시 열면 지금 검색어를 채워 둠 (useSearchParams는 정적 페이지에 Suspense를 요구해서 열 때 주소를 직접 읽음)
  function openSearch() {
    setSearchSeed(pathname === '/search' ? new URLSearchParams(window.location.search).get('q') || '' : '');
    setSearchUsed(true);
    setSearchOpen(true);
  }

  return (
    <>
      <header
        style={{ backgroundColor: '#00462A' }}
        className="fixed top-0 left-0 right-0 z-50 flex items-center h-[52px] px-3 gap-3"
      >
        {/* 로고 (왼쪽 정렬) */}
        <Link href="/" className="flex-shrink-0 flex items-center py-2" aria-label="EWHA Kumdo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="EWHA Kumdo" className="h-9 w-9 object-contain invert" />
        </Link>

        {/* 남는 공간 — 이 뒤 그룹을 오른쪽으로 밀어냄 */}
        <div className="flex-1" />

        {/* 검색 — 데스크톱: 검색창 모양 버튼 / 모바일: 아이콘. 둘 다 같은 검색 화면(SearchOverlay)을 엶 */}
        <button
          id="tour-search"
          type="button"
          onClick={openSearch}
          onPointerEnter={loadSearch}
          onTouchStart={loadSearch}
          className="hidden md:flex flex-shrink-0 items-center gap-2 w-56 h-8 px-3 rounded-full text-sm bg-white/15 text-white/70 border border-white/25 hover:bg-white/20 transition-colors"
        >
          <Search size={15} strokeWidth={2} />
          <span className="truncate">이름, 대회, 날짜 검색</span>
        </button>
        <button
          id="tour-search-mobile"
          type="button"
          onClick={openSearch}
          onPointerEnter={loadSearch}
          onTouchStart={loadSearch}
          className="flex md:hidden text-white w-9 h-9 items-center justify-center rounded-full hover:bg-white/10 flex-shrink-0"
          aria-label="검색"
        >
          <Search size={20} strokeWidth={2} />
        </button>

        {/* 알림 */}
        <PushNotificationButton />

        {/* 튜토리얼 버튼 */}
        {TUTORIAL_ENABLED && (
        <button
          onClick={() => {
            if (pathname === '/') {
              window.dispatchEvent(new Event('restart-tutorial'));
            } else {
              sessionStorage.setItem('pendingTutorial', '1');
              router.push('/');
            }
          }}
          id="tour-help-btn"
          className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full border text-sm font-bold hover:bg-white/20"
          style={{ borderColor: 'rgba(255,255,255,0.5)', color: '#ffffff' }}
          aria-label="튜토리얼"
          title="튜토리얼 보기"
        >
          ?
        </button>
        )}

        {/* 햄버거 메뉴 (오른쪽 끝) */}
        <button
          id="tour-hamburger"
          onClick={onToggleSidebar}
          className="text-white w-9 h-9 flex flex-col items-center justify-center gap-1.5 rounded hover:bg-white/10 flex-shrink-0"
          aria-label="메뉴"
        >
          <span className="block w-5 h-0.5 bg-white rounded-sm" />
          <span className="block w-5 h-0.5 bg-white rounded-sm" />
          <span className="block w-5 h-0.5 bg-white rounded-sm" />
        </button>
      </header>

      {searchUsed && <SearchOverlay open={searchOpen} initialQuery={searchSeed} onClose={() => setSearchOpen(false)} />}
    </>
  );
}
