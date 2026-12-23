import { RefObject, useEffect, useState } from 'react';

// 한 번 받은 영상 길이는 탭이 살아 있는 동안 보관 — 목록을 다시 그리거나 뒤로 돌아와도 다시 요청하지 않음
const cache = new Map<string, number | null>();

// 유튜브 영상 길이(초) — /api/youtube-duration(1주일 캐시)에서 받아옴, 실패하면 null
// ref를 주면 그 요소가 화면 가까이 왔을 때만 요청함 (대회를 펼치면 영상이 수십 개라 한꺼번에 요청하지 않도록)
export function useYouTubeDuration(videoId: string | null, ref?: RefObject<Element | null>): number | null {
  const [duration, setDuration] = useState<number | null>(() => (videoId ? cache.get(videoId) ?? null : null));

  useEffect(() => {
    if (!videoId) return;
    if (cache.has(videoId)) { setDuration(cache.get(videoId) ?? null); return; }
    let cancelled = false;
    const run = () => {
      fetch(`/api/youtube-duration?id=${videoId}`)
        .then((r) => r.json())
        .then((json) => {
          const s = json.seconds ?? null;
          if (s) cache.set(videoId, s);
          if (!cancelled) setDuration(s);
        })
        .catch(() => {});
    };
    const el = ref?.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      run();
      return () => { cancelled = true; };
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); run(); }
    }, { rootMargin: '200px 0px' });
    io.observe(el);
    return () => { cancelled = true; io.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  return duration;
}
