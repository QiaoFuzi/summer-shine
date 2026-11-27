import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { deleteCircle, getCircle, getCircleRole, logActivity, updateCircle } from '@/lib/data';

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const id = Number((await params).id);
  const circle = getCircle(id);
  if (!circle) return Response.json({ error: '圈子不存在' }, { status: 404 });
  if (getCircleRole(id, user.id) !== 'owner') {
    return Response.json({ error: '只有所有者可以修改圈子信息' }, { status: 403 });
  }

  let body: { name?: string; description?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }
  const name = (body.name ?? circle.name).trim();
  if (name.length < 2 || name.length > 40) {
    return Response.json({ error: '圈子名称需在 2–40 字之间' }, { status: 400 });
  }
  const description = String(body.description ?? circle.description).slice(0, 200);
  updateCircle(id, name, description);
  logActivity(user.id, '更新圈子', 'circle', id, name);
  return Response.json({ ok: true });
}

/** Only the owner may dissolve the circle. Documents in it are kept. */
export async function DELETE(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const id = Number((await params).id);
  const circle = getCircle(id);
  if (!circle) return Response.json({ error: '圈子不存在' }, { status: 404 });
  if (getCircleRole(id, user.id) !== 'owner') {
    return Response.json({ error: '只有所有者可以解散圈子' }, { status: 403 });
  }

  deleteCircle(id);
  logActivity(user.id, '解散圈子', 'circle', id, circle.name);
  return Response.json({ ok: true });
}
