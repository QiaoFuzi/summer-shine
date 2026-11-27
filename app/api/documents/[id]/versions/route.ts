import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { getDoc, listDocVersions } from '@/lib/data';
import { canViewDocVersions, getDocAccessContext } from '@/lib/doc-access';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const doc = getDoc(Number((await params).id));
  if (!doc) return Response.json({ error: '文档不存在' }, { status: 404 });
  if (!canViewDocVersions(getDocAccessContext(doc, user), user)) {
    return Response.json({ error: '只有可编辑成员可以查看版本历史' }, { status: 403 });
  }

  return Response.json({ versions: listDocVersions(doc.id) });
}
