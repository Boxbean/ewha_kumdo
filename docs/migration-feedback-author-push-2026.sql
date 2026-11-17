-- ============================================================
-- 피드백 글쓴이 기기 ↔ 푸시 구독 연결 (내 글에 댓글이 달리면 글쓴이에게만 알림)
-- 실행 위치: Supabase Dashboard > SQL Editor
-- 계정 시스템이 없어 "글쓴이" = 글을 쓴(또는 글 비밀번호로 확인한) 기기의 푸시 엔드포인트
-- ============================================================

create table if not exists feedback_post_author_devices (
  feedback_post_id uuid not null references feedback_posts(id) on delete cascade,
  -- 알림을 끄면(push_subscriptions 행 삭제) 연결도 함께 사라짐
  endpoint         text not null references push_subscriptions(endpoint) on delete cascade,
  created_at       timestamptz not null default now(),
  primary key (feedback_post_id, endpoint)
);

alter table feedback_post_author_devices enable row level security;

-- push_subscriptions와 같은 정책 (anon 키로 서버 API에서 읽고 씀)
drop policy if exists "feedback_post_author_devices_all" on feedback_post_author_devices;
create policy "feedback_post_author_devices_all" on feedback_post_author_devices for all using (true);
