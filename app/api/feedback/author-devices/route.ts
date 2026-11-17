import { NextRequest, NextResponse } from 'next/server';
import { isValidAuthorToken } from '@/lib/feedbackAuth';
import { linkFeedbackAuthorDevice } from '@/lib/push';

// 이 기기를 "내가 쓴 글"들의 알림 받을 기기로 연결 — 알림을 켤 때, 글 비밀번호를 확인했을 때 호출
// tokens: { [postId]: 글쓴이 토큰 } — 토큰이 맞는 글만 연결
export async function POST(req: NextRequest) {
  const { endpoint, tokens } = await req.json();
  if (typeof endpoint !== 'string' || !endpoint || !tokens || typeof tokens !== 'object') {
    return NextResponse.json({ error: '필수 항목 누락' }, { status: 400 });
  }

  const postIds = Object.entries(tokens as Record<string, unknown>)
    .filter(([postId, token]) => isValidAuthorToken(postId, token))
    .map(([postId]) => postId);

  await linkFeedbackAuthorDevice(postIds, endpoint);
  return NextResponse.json({ ok: true, linked: postIds.length });
}
