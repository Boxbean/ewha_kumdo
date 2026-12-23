'use client';

import { Video } from './types';

// 목록 탭 화면 상태 보관소 — 영상을 보고 "뒤로" 왔을 때 직전 화면(더 불러온 영상, 펼친 대회, 스크롤 위치)으로 돌려놓기 위함.
// 페이지를 옮기면 목록 컴포넌트가 새로 그려져 상태가 사라지므로, 브라우저 탭이 살아 있는 동안 메모리에 둠(새로고침하면 비워짐).

export interface ListSnapshot {
  videos: Video[];
  openComps: string[];
  scrollY: number;
}

let snapshot: ListSnapshot | null = null;
let lastPop = 0;

// 뒤로/앞으로 가기로 들어왔는지 — 탭을 눌러 새로 들어온 경우엔 맨 위부터 보여줌
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => { lastPop = Date.now(); });
}

export function takeSnapshotIfBack(): ListSnapshot | null {
  const back = Date.now() - lastPop < 3000;
  const s = back ? snapshot : null;
  if (!back) snapshot = null;
  return s;
}

export function saveSnapshot(patch: Partial<ListSnapshot>) {
  snapshot = { videos: [], openComps: [], scrollY: 0, ...snapshot, ...patch };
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
