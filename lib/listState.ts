'use client';

import { Video } from './types';

// 목록 탭 화면 상태 보관소 — 영상을 보고 "뒤로" 왔을 때 직전 화면(더 불러온 영상, 펼친 대회, 스크롤 위치)으로 돌려놓기 위함.
// 페이지를 옮기면 목록 컴포넌트가 새로 그려져 상태가 사라지므로, 브라우저 탭이 살아 있는 동안 메모리에 둠(새로고침하면 비워짐).
//
// 어느 화면 상태인지는 브라우저 방문 기록(history.state)에 심어 둔 키로 찾음:
// - 뒤로/앞으로 가기로 돌아오면 그 기록의 키가 그대로라 저장해 둔 화면을 꺼냄
// - 탭이나 링크로 새로 들어오면 새 기록이라 키가 없음 → 맨 위부터
// (예전에는 popstate 뒤 3초 안에 그려지면 "뒤로 가기"로 봤는데, 실제 앱에서 복원되지 않아 바꿈)

export interface ListSnapshot {
  videos: Video[];
  openComps: string[];
  scrollY: number;
}

const KEY = '__ekumList';
const MAX_SNAPSHOTS = 20;
const snapshots = new Map<string, ListSnapshot>();

/** 지금 방문 기록에 저장된 목록 화면 — 렌더 중에 불러도 되도록 읽기만 함 */
export function readSnapshot(): { key: string | null; snapshot: ListSnapshot | null } {
  if (typeof window === 'undefined') return { key: null, snapshot: null };
  const key: string | null = window.history.state?.[KEY] ?? null;
  return { key, snapshot: key ? snapshots.get(key) ?? null : null };
}

/** 지금 방문 기록에 키가 없으면 새로 심음 (화면이 그려진 뒤에 부를 것) */
export function ensureSnapshotKey(): string {
  const state = window.history.state ?? {};
  let key: string | undefined = state[KEY];
  if (!key) {
    key = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    window.history.replaceState({ ...state, [KEY]: key }, '');
  }
  return key;
}

export function saveSnapshot(key: string, patch: Partial<ListSnapshot>) {
  const prev = snapshots.get(key);
  snapshots.delete(key); // 최근 것을 뒤로 — 오래된 것부터 버림
  snapshots.set(key, { videos: [], openComps: [], scrollY: 0, ...prev, ...patch });
  while (snapshots.size > MAX_SNAPSHOTS) snapshots.delete(snapshots.keys().next().value as string);
}

// 대회별 경기 영상 — 한 번 받은 것은 다시 받지 않고, 동시에 여러 번 요청해도 한 번만 보냄
const compVideos = new Map<string, Video[]>();
const pending = new Map<string, Promise<Video[]>>();

export function cachedCompVideos(id: string): Video[] | null {
  return compVideos.get(id) ?? null;
}

export function loadCompVideos(id: string): Promise<Video[]> {
  const hit = compVideos.get(id);
  if (hit) return Promise.resolve(hit);
  const p = pending.get(id);
  if (p) return p;
  // 대회 하루 영상은 많아야 수십 개라 한 번에 불러옴 (경기일 → 등록순)
  const params = new URLSearchParams({ order: 'date', competition_id: id, limit: '200', offset: '0' });
  const req = fetch(`/api/videos?${params.toString()}`)
    .then(async (res) => {
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || '불러오기 실패');
      const data: Video[] = json.data || [];
      compVideos.set(id, data);
      return data;
    })
    .finally(() => pending.delete(id));
  pending.set(id, req);
  return req;
}
