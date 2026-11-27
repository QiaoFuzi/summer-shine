import { getCurrentUser } from '@/lib/auth';
import { sqlDate } from '@/lib/db';
import {
  getCollection,
  getUserById,
  isCircleMember,
  listDocsInCollection,
  listPublicDocsInCollection,
} from '@/lib/data';
import { canViewCollection } from '@/lib/permissions';
import { buildPdfHtml, pdfResponse, renderPdf } from '@/lib/pdf';
import { formatDate, requestOrigin } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });

  const id = Number((await params).id);
  const collection = getCollection(id);
  if (!collection) return Response.json({ error: '文档集不存在' }, { status: 404 });
  if (
    !canViewCollection(
      collection,
      user,
      isCircleMember(collection.circle_id, user.id),
    )
  ) {
    return Response.json({ error: '你没有查看这个文档集的权限' }, { status: 403 });
  }

  const docs =
    user.status === 'active' && !user.is_frozen
      ? listDocsInCollection(id, user.id)
      : listPublicDocsInCollection(id);
  const ownerName = getUserById(collection.owner_id)?.name ?? '未知';
  const sections = docs.map((doc) => ({
    title: doc.title,
    content: doc.content,
    icon: doc.icon,
    meta: `作者：${doc.owner_name} · 更新于 ${formatDate(doc.updated_at)}`,
  }));

  const html = await buildPdfHtml({
    title: collection.title,
    subtitle: collection.description || '晴夏知识库文档集合集',
    meta: `创建者：${ownerName} · ${docs.length} 篇文档 · 导出于 ${formatDate(sqlDate())}`,
    icon: collection.icon,
    origin: requestOrigin(request),
    sections,
    showCover: true,
    showToc: true,
  });

  const pdf = await renderPdf(html, collection.title);
  return pdfResponse(pdf, collection.title);
}
