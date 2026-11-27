import { getCurrentUser } from '@/lib/auth';
import {
  getCollection,
  getUserById,
  isCircleMember,
  listFullDocsInCollection,
  listFullPublicDocsInCollection,
} from '@/lib/data';
import { canViewCollection } from '@/lib/permissions';
import {
  buildPdfHtml,
  isPdfNotModified,
  pdfCacheKey,
  pdfResponse,
  renderPdf,
} from '@/lib/pdf';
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
      ? listFullDocsInCollection(id, user.id)
      : listFullPublicDocsInCollection(id);
  const origin = requestOrigin(request);
  const etag = pdfCacheKey(
    'collection',
    collection.id,
    collection.title,
    collection.updated_at,
    origin,
    docs.map((doc) => `${doc.id}:${doc.updated_at}`).join(','),
  );
  if (isPdfNotModified(request, etag)) {
    return new Response(null, {
      status: 304,
      headers: { ETag: `"${etag}"`, 'Cache-Control': 'private, max-age=300' },
    });
  }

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
    meta: `创建者：${ownerName} · ${docs.length} 篇文档 · 更新于 ${formatDate(collection.updated_at)}`,
    icon: collection.icon,
    origin,
    sections,
    showCover: true,
    showToc: true,
  });

  const pdf = await renderPdf(html, collection.title, etag);
  return pdfResponse(pdf, collection.title, etag);
}
