// 이 기기에서 쓴(또는 비밀번호로 확인한) 피드백 글의 글쓴이 토큰 — 댓글을 "글쓴이"로 표시할 때 사용

const STORAGE_KEY = 'feedback_author_tokens';

function readAll(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function getAuthorToken(postId: string): string | null {
  return readAll()[postId] || null;
}

export function saveAuthorToken(postId: string, token: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readAll(), [postId]: token }));
  } catch {
    // 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 저장하지 않음
  }
}

// 이 기기의 현재 푸시 구독 엔드포인트 — 알림을 안 켰거나 지원하지 않으면 null
export async function getPushEndpoint(): Promise<string | null> {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
    if (Notification.permission !== 'granted') return null;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    return sub?.endpoint ?? null;
  } catch {
    return null;
  }
}

// 이 기기에서 쓴 글들에 댓글이 달리면 이 기기로 알림이 오도록 서버에 연결 (실패해도 무시)
export async function linkAuthorDevice(endpoint?: string | null): Promise<void> {
  const ep = endpoint ?? (await getPushEndpoint());
  const tokens = readAll();
  if (!ep || Object.keys(tokens).length === 0) return;
  try {
    await fetch('/api/feedback/author-devices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: ep, tokens }),
    });
  } catch {
    // 알림 연결 실패는 글/댓글 기능에 영향 없음
  }
}
