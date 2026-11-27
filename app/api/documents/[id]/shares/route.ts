import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { createShare, getDoc, listSharesForDoc, logActivity } from '@/lib/data';
import { sqlDateAfterDays } from '@/lib/db';
import { isOwner } from '@/lib/permissions';
import { randomToken, requestOrigin, shareUrl } from '@/lib/utils';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const doc = getDoc(Number((await params).id));
  if (!doc) return Response.json({ error: '文档不存在' }, { status: 404 });
  if (!isOwner(doc, user)) {
    return Response.json({ error: '只有文档所有者可以查看分享记录' }, { status: 403 });
  }
  return Response.json({ shares: listSharesForDoc(doc.id) });
}

export async function POST(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const doc = getDoc(Number((await params).id));
  if (!doc) return Response.json({ error: '文档不存在' }, { status: 404 });
  if (!isOwner(doc, user)) {
    return Response.json({ error: '只有文档所有者可以创建分享链接' }, { status: 403 });
  }

  let body: { expires_in_days?: number | null; note?: string };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const days = body.expires_in_days ? Number(body.expires_in_days) : null;
  if (days !== null && ![7, 30, 90].includes(days)) {
    return Response.json({ error: '有效期只能为 7 / 30 / 90 天' }, { status: 400 });
  }

  const token = randomToken(24);
  const id = createShare({
    documentId: doc.id,
    createdBy: user.id,
    expiresAt: days ? sqlDateAfterDays(days) : null,
    note: String(body.note ?? '').slice(0, 120),
    token,
  });
  logActivity(user.id, '创建分享', 'share', id, doc.title);

  const url = shareUrl(token, requestOrigin(request));
  return Response.json({ ok: true, id, token, url });
}
