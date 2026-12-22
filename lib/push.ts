import webpush from 'web-push';
import { supabase } from '@/lib/supabase';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;
const VAPID_SUBJECT = process.env.VAPID_SUBJECT;

const vapidConfigured = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && VAPID_SUBJECT);

if (vapidConfigured) {
  webpush.setVapidDetails(VAPID_SUBJECT!, VAPID_PUBLIC_KEY!, VAPID_PRIVATE_KEY!);
}

interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

interface PushSubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

// 관리자 쓰기 라우트의 응답 이후(next/server의 after())에서 호출 — 발송 성패가 API 응답에 영향을 주지 않음
// excludeEndpoint: 알림을 일으킨 본인 기기는 제외 (예: 새 피드백 글을 쓴 사람)
export async function sendPushToAllSubscribers(payload: PushPayload, excludeEndpoint?: string | null): Promise<void> {
  if (!vapidConfigured) return;
  let query = supabase.from('push_subscriptions').select('endpoint, p256dh, auth');
  if (excludeEndpoint) query = query.neq('endpoint', excludeEndpoint);
  const { data: subs, error } = await query;
  if (error || !subs) return;
  await deliver(subs, payload);
}

// 관리자(개발자) 알림 기기로 등록된 곳에만 발송 — 비밀번호 분실 문의 등
export async function sendPushToAdmins(payload: PushPayload): Promise<void> {
  if (!vapidConfigured) return;
  const { data: subs, error } = await supabase
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .eq('is_admin', true);
  if (error || !subs) return;
  await deliver(subs, payload);
}

// 피드백 글쓴이 기기에만 발송 — 내 글에 댓글이 달렸을 때, 글쓴이가 단 댓글에 좋아요가 눌렸을 때
// excludeEndpoint: 알림을 일으킨 본인 기기는 제외 (예: 내 댓글에 내가 좋아요)
export async function sendPushToFeedbackAuthor(postId: string, payload: PushPayload, excludeEndpoint?: string | null): Promise<void> {
  if (!vapidConfigured) return;
  const { data: links, error } = await supabase
    .from('feedback_post_author_devices')
    .select('endpoint')
    .eq('feedback_post_id', postId);
  if (error || !links || links.length === 0) return;

  const { data: subs } = await supabase
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .in('endpoint', links.map((l) => l.endpoint).filter((e) => e !== excludeEndpoint));
  if (!subs) return;
  await deliver(subs, payload);
}

// 댓글 단 기기에만 발송 — 내 댓글에 좋아요가 눌렸을 때 (docs/migration-feedback-comment-push-2026.sql 실행 후 동작)
export async function sendPushToCommentAuthor(commentId: string, payload: PushPayload, excludeEndpoint?: string | null): Promise<void> {
  if (!vapidConfigured) return;
  const { data: links, error } = await supabase
    .from('feedback_comment_author_devices')
    .select('endpoint')
    .eq('feedback_comment_id', commentId);
  if (error || !links || links.length === 0) return;
  const endpoints = links.map((l) => l.endpoint).filter((e) => e !== excludeEndpoint);
  if (endpoints.length === 0) return;
  const { data: subs } = await supabase.from('push_subscriptions').select('endpoint, p256dh, auth').in('endpoint', endpoints);
  if (!subs) return;
  await deliver(subs, payload);
}

// 댓글 단 기기를 댓글에 연결 — 알림을 켠(구독이 등록된) 기기만 연결됨. 테이블이 아직 없으면 조용히 실패
export async function linkCommentAuthorDevice(commentId: string, endpoint: string): Promise<void> {
  if (!endpoint) return;
  await supabase
    .from('feedback_comment_author_devices')
    .upsert({ feedback_comment_id: commentId, endpoint }, { onConflict: 'feedback_comment_id,endpoint', ignoreDuplicates: true });
}

// 글쓴이 기기를 글에 연결 — 알림을 켠(구독이 등록된) 기기만 연결됨 (FK가 없는 엔드포인트를 거부)
export async function linkFeedbackAuthorDevice(postIds: string[], endpoint: string): Promise<void> {
  if (postIds.length === 0 || !endpoint) return;
  // 기기에 남아 있는 삭제된 글 토큰 때문에 한꺼번에 실패하지 않도록 존재하는 글만 추림
  const { data: posts } = await supabase.from('feedback_posts').select('id').in('id', postIds);
  if (!posts || posts.length === 0) return;
  await supabase
    .from('feedback_post_author_devices')
    .upsert(posts.map((p) => ({ feedback_post_id: p.id, endpoint })), { onConflict: 'feedback_post_id,endpoint', ignoreDuplicates: true });
}

async function deliver(subs: PushSubscriptionRow[], payload: PushPayload): Promise<void> {
  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(payload)
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        }
      }
    })
  );
}
