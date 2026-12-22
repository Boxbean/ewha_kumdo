'use client';

import { useEffect, useRef, useState } from 'react';

// 쇼츠 썸네일 이미지 — 실패하면 숨겨 아래 ShortsPoster가 보이게 함.
// 서버에서 그린 <img>는 페이지 스크립트가 붙기 전에 이미 실패할 수 있어(인스타 썸네일 주소 만료 등) onError만으로는
// 깨진 이미지 아이콘이 남으므로, 마운트 때 이미 실패한 상태인지도 확인
export default function ShortsThumb({
  src, className, style, eager,
}: {
  src: string;
  className?: string;
  style?: React.CSSProperties;
  eager?: boolean;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);

  if (failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}
