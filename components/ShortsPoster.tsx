import { ShortsPlatform } from '@/lib/types';

// 쇼츠 썸네일이 없거나(인스타그램 썸네일 주소는 몇 주 뒤 만료됨) 불러오기에 실패했을 때 카드를 꽉 채우는 대체 포스터.
// 썸네일 <img> 아래에 항상 깔아 두고, 이미지가 실패하면(onError로 숨김) 이 포스터가 보임.
// 같은 쇼츠는 항상 같은 색 — id로 팔레트를 골라 여러 장이 나란히 있어도 똑같아 보이지 않게 함

const PALETTES: [string, string, string][] = [
  // [위, 아래, 포인트]
  ['#0b5a39', '#02261a', '#7fd1a6'],
  ['#14463a', '#071a16', '#9fe3c9'],
  ['#1d3b2f', '#0a1712', '#d8c48a'],
  ['#23324a', '#0b1220', '#9fc2ff'],
  ['#3a2a44', '#140c1a', '#e3b4ff'],
  ['#47302a', '#170e0b', '#ffc59a'],
];

function hashIndex(str: string, mod: number): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h % mod;
}

interface Props {
  id: string;
  platform?: ShortsPlatform;
  /** 크게(쇼츠 뷰어) 그릴 때 로고·글자 크기를 키움 */
  large?: boolean;
}

export default function ShortsPoster({ id, platform, large }: Props) {
  const [top, bottom, accent] = PALETTES[hashIndex(id, PALETTES.length)];
  const gradId = `sp-${id.slice(0, 8)}`;

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden"
      style={{ background: `radial-gradient(120% 80% at 30% 15%, ${top} 0%, ${bottom} 75%)` }}
    >
      {/* 대각선으로 교차한 죽도 두 자루 — 검도 쇼츠임을 알 수 있는 큰 배경 무늬 */}
      <svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={accent} stopOpacity="0.55" />
            <stop offset="1" stopColor={accent} stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <g stroke={`url(#${gradId})`} strokeLinecap="round" fill="none">
          {/* 죽도 1 */}
          <line x1="-20" y1="290" x2="190" y2="20" strokeWidth="7" />
          <line x1="18" y1="241" x2="30" y2="226" strokeWidth="16" />
          <line x1="96" y1="141" x2="104" y2="131" strokeWidth="9" opacity="0.8" />
          {/* 죽도 2 */}
          <line x1="220" y1="290" x2="10" y2="20" strokeWidth="7" />
          <line x1="182" y1="241" x2="170" y2="226" strokeWidth="16" />
          <line x1="104" y1="141" x2="96" y2="131" strokeWidth="9" opacity="0.8" />
        </g>
        {/* 은은한 동심원 — 빈 면을 줄이고 깊이감 */}
        <g fill="none" stroke={accent} strokeOpacity="0.07">
          <circle cx="100" cy="120" r="60" strokeWidth="1.5" />
          <circle cx="100" cy="120" r="95" strokeWidth="1.5" />
          <circle cx="100" cy="120" r="130" strokeWidth="1.5" />
        </g>
      </svg>

      {/* 가운데 위쪽: 동아리 로고 + 재생 표시 */}
      <div className={`absolute inset-x-0 flex flex-col items-center ${large ? 'top-[28%] gap-4' : 'top-[22%] gap-2'}`}>
        <div
          className={`rounded-full flex items-center justify-center ${large ? 'w-24 h-24' : 'w-12 h-12'}`}
          style={{ backgroundColor: 'rgba(255,255,255,0.92)', boxShadow: '0 6px 18px rgba(0,0,0,0.35)' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className={large ? 'w-16 h-16 object-contain' : 'w-8 h-8 object-contain'} />
        </div>
        <span
          className={`font-extrabold tracking-[0.2em] ${large ? 'text-sm' : 'text-[9px]'}`}
          style={{ color: accent, opacity: 0.9 }}
        >
          EWHA KUMDO
        </span>
      </div>

      {/* 좌상단 출처 표시 */}
      {platform && (
        <span
          className={`absolute left-2 top-2 font-semibold rounded-full ${large ? 'text-xs px-2.5 py-1' : 'text-[10px] px-1.5 py-0.5'}`}
          style={{ backgroundColor: 'rgba(0,0,0,0.35)', color: 'rgba(255,255,255,0.85)' }}
        >
          {platform === 'instagram' ? 'Instagram' : platform === 'youtube' ? 'YouTube' : 'Shorts'}
        </span>
      )}
    </div>
  );
}
