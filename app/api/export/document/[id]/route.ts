import { getCurrentUser } from '@/lib/auth';
import { getDoc, getUserById } from '@/lib/data';
import { canViewDoc, getDocAccessContext } from '@/lib/doc-access';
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
  const doc = getDoc(id);
  if (!doc) return Response.json({ error: '文档不存在' }, { status: 404 });

  const access = getDocAccessContext(doc, user);
  const collection = access.collection;
  if (!canViewDoc(access, user)) {
    return Response.json({ error: '你没有查看这份文档的权限' }, { status: 403 });
  }

  const origin = requestOrigin(request);
  const etag = pdfCacheKey('document', doc.id, doc.updated_at, doc.title, origin);
  if (isPdfNotModified(request, etag)) {
    return new Response(null, {
      status: 304,
      headers: { ETag: `"${etag}"`, 'Cache-Control': 'private, max-age=300' },
    });
  }

  const html = await buildPdfHtml({
    title: doc.title,
    subtitle: doc.collection_id ? collection?.title ?? '' : '',
    meta: `作者：${getUserById(doc.owner_id)?.name ?? '未知'} · 更新于 ${formatDate(doc.updated_at)}`,
    icon: doc.icon,
    origin,
    sections: [
      {
        title: doc.title,
        content: doc.content,
        icon: doc.icon,
        meta: `更新于 ${formatDate(doc.updated_at)}`,
      },
    ],
    showCover: false,
    showToc: false,
  });

  const pdf = await renderPdf(html, doc.title, etag);
  return pdfResponse(pdf, doc.title, etag);
}
