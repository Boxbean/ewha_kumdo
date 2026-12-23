'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

function IconHome() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z"/>
      <path d="M9 21V12h6v9"/>
    </svg>
  );
}

function IconList() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="8" y1="6" x2="21" y2="6"/>
      <line x1="8" y1="12" x2="21" y2="12"/>
      <line x1="8" y1="18" x2="21" y2="18"/>
      <line x1="3" y1="6" x2="3.01" y2="6"/>
      <line x1="3" y1="12" x2="3.01" y2="12"/>
      <line x1="3" y1="18" x2="3.01" y2="18"/>
    </svg>
  );
}

function IconTrophy() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 21h8M12 17v4"/>
      <path d="M7 4H4a1 1 0 0 0-1 1v3c0 2.8 1.8 5.1 4.3 5.8"/>
      <path d="M17 4h3a1 1 0 0 1 1 1v3c0 2.8-1.8 5.1-4.3 5.8"/>
      <path d="M7 4h10v8a5 5 0 0 1-10 0V4z"/>
    </svg>
  );
}

// 쇼츠 탭 대신 예상일정 탭을 둠 — 쇼츠는 홈의 쇼츠 줄 [더보기]와 데스크톱 사이드바에서 들어감
function IconSchedule() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="16" rx="2"/>
      <path d="M16 3v4M8 3v4M3 10h18"/>
      <path d="M9 15l2 2 4-4"/>
    </svg>
  );
}

function IconFeedback() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
    </svg>
  );
}

// tour: 튜토리얼(TutorialTour)이 각 탭을 가리킬 때 쓰는 id
const menus = [
  { href: '/', label: '홈', Icon: IconHome, tour: 'home' },
  { href: '/list', label: '목록', Icon: IconList, tour: 'list' },
  { href: '/competition', label: '대회기록', Icon: IconTrophy, tour: 'competition' },
  { href: '/feedback', label: '피드백', Icon: IconFeedback, tour: 'feedback' },
  { href: '/schedule', label: '예상일정', Icon: IconSchedule, tour: 'schedule' },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex md:hidden border-t"
      style={{
        backgroundColor: '#ffffff',
        borderColor: '#e0e0e0',
        // 홈 화면에 설치한 아이폰(하단 홈 인디케이터)에서 아이콘이 베젤에 눌려 보이지 않도록 여백 확보
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {menus.map((menu) => {
        const isActive = pathname === menu.href;
        return (
          <Link
            key={menu.href}
            id={`tour-tab-${menu.tour}`}
            href={menu.href}
            className="flex-1 flex flex-col items-center justify-center py-2 gap-0.5 text-xs"
            style={{ color: isActive ? '#00462A' : '#B9B9B9', fontWeight: isActive ? 600 : 400 }}
          >
            <menu.Icon />
            <span>{menu.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
