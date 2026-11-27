import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { getDoc, getDocVersion, logActivity, restoreDocVersion } from '@/lib/data';
import {
  canEditDocContent,
  docIsLocked,
  getDocAccessContext,
} from '@/lib/doc-access';

type Params = { params: Promise<{ id: string; versionId: string }> };

export async function POST(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const { id, versionId } = await params;
  const docId = Number(id);
  const doc = getDoc(docId);
  if (!doc) return Response.json({ error: '文档不存在' }, { status: 404 });

  const access = getDocAccessContext(doc, user);
  if (docIsLocked(access)) {
    return Response.json({ error: '文档已锁定，解锁后才能恢复版本' }, { status: 403 });
  }
  if (!canEditDocContent(access, user)) {
    return Response.json({ error: '你没有恢复此版本的权限' }, { status: 403 });
  }

  const version = getDocVersion(docId, Number(versionId));
  if (!version) return Response.json({ error: '版本不存在' }, { status: 404 });

  restoreDocVersion(doc, version, user.id, user.name);
  logActivity(user.id, '恢复文档版本', 'document', docId, version.title);
  return Response.json({ ok: true });
}
