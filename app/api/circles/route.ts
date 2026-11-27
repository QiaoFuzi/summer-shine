import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { createCircle, listDiscoverCircles, logActivity } from '@/lib/data';

/** Discover circles and see the current user's membership/application state. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  const query = new URL(request.url).searchParams.get('q')?.trim().toLowerCase() ?? '';
  const all = listDiscoverCircles(user.id);
  const circles = query
    ? all.filter(
        (circle) =>
          circle.name.toLowerCase().includes(query) ||
          circle.description.toLowerCase().includes(query) ||
          circle.owner_name.toLowerCase().includes(query),
      )
    : all;
  return Response.json({ circles });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  let body: { name?: string; description?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }
  const name = (body.name ?? '').trim();
  if (name.length < 2 || name.length > 40) {
    return Response.json({ error: '圈子名称需在 2–40 字之间' }, { status: 400 });
  }
  const description = String(body.description ?? '').slice(0, 200);

  const id = createCircle({ name, description, ownerId: user.id });
  logActivity(user.id, '创建圈子', 'circle', id, name);
  return Response.json({ ok: true, id });
}
