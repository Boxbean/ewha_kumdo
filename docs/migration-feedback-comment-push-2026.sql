-- ============================================================
-- 피드백 댓글 단 기기 ↔ 푸시 구독 연결 (내 댓글에 좋아요가 눌리면 댓글 단 사람에게 알림)
-- 실행 위치: Supabase Dashboard > SQL Editor
-- 계정 시스템이 없어 "댓글 단 사람" = 댓글을 쓴 기기의 푸시 엔드포인트 (알림을 켠 기기만)
-- 이 테이블이 없어도 사이트는 정상 동작 — 글쓴이가 단 댓글의 좋아요 알림만 가고, 나머지는 조용히 생략됨
-- ============================================================

create table if not exists feedback_comment_author_devices (
  feedback_comment_id uuid not null references feedback_comments(id) on delete cascade,
  -- 알림을 끄면(push_subscriptions 행 삭제) 연결도 함께 사라짐
  endpoint            text not null references push_subscriptions(endpoint) on delete cascade,
  created_at          timestamptz not null default now(),
  primary key (feedback_comment_id, endpoint)
);

alter table feedback_comment_author_devices enable row level security;

-- push_subscriptions와 같은 정책 (anon 키로 서버 API에서 읽고 씀)
drop policy if exists "feedback_comment_author_devices_all" on feedback_comment_author_devices;
create policy "feedback_comment_author_devices_all" on feedback_comment_author_devices for all using (true);
