import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Download, FilePlus2, LibraryBig, Settings2 } from 'lucide-react';
import { CollectionImportButton } from '@/components/CollectionImportButton';
import { DocCard } from '@/components/DocCard';
import { VisibilityBadge } from '@/components/VisibilityBadge';
import { requireActiveUser } from '@/lib/access';
import {
  getCollection,
  getUserById,
  isCircleMember,
  listDocsInCollection,
} from '@/lib/data';
import { canEditCollection, canViewCollection, VISIBILITIES } from '@/lib/permissions';
import { formatDate } from '@/lib/utils';

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  const id = Number((await params).id);
  const collection = getCollection(id);
  if (!collection) notFound();
  if (
    !canViewCollection(
      collection,
      user,
      isCircleMember(collection.circle_id, user.id),
    )
  ) {
    notFound();
  }

  const docs = listDocsInCollection(id, user.id);
  const ownerName = getUserById(collection.owner_id)?.name ?? '未知';
  const owner = collection.owner_id === user.id;
  const editor = canEditCollection(
    collection,
    user,
    isCircleMember(collection.circle_id, user.id),
  );

  return (
    <div className="space-y-6">
      <Link href="/collections" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-sun-600">
        <ArrowLeft className="h-3.5 w-3.5" /> 返回文档集列表
      </Link>

      <section className="card overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-amber-400 via-sun-500 to-orange-600" />
        <div className="flex flex-wrap items-end gap-4 px-6 pb-6">
          <span className="-mt-9 flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-white bg-sun-50 text-3xl shadow-md">
            {collection.icon}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-ink-950">
                {collection.title}
              </h1>
              <VisibilityBadge value={collection.visibility} />
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {collection.description || '这个文档集还没有简介。'}
            </p>
            <p className="mt-2 text-[0.6875rem] text-slate-400">
              {VISIBILITIES[collection.visibility].description} · 创建者 {ownerName} · 更新于 {formatDate(collection.updated_at)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/api/export/collection/${collection.id}`} className="btn-primary py-2">
              <Download className="h-4 w-4" /> 导出整集 PDF
            </a>
            <Link href={`/documents/new?collection=${collection.id}`} className="btn-ghost py-2">
              <FilePlus2 className="h-4 w-4" /> 添加文档
            </Link>
            {editor && <CollectionImportButton collectionId={collection.id} />}
            {owner && (
              <Link href={`/collections/${collection.id}/settings`} className="btn-ghost py-2">
                <Settings2 className="h-4 w-4" /> 设置
              </Link>
            )}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center gap-2">
          <LibraryBig className="h-5 w-5 text-sun-600" />
          <h2 className="text-lg font-bold text-ink-950">收录文档</h2>
          <span className="chip bg-slate-100 text-slate-500 ring-slate-200">{docs.length}</span>
          <span className="ml-auto text-xs text-slate-400">
            仅显示你有权限查看的文档
          </span>
        </div>
        {docs.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {docs.map((doc) => (
              <DocCard key={doc.id} doc={doc} />
            ))}
          </div>
        ) : (
          <div className="card px-6 py-16 text-center">
            <p className="text-4xl">📂</p>
            <p className="mt-4 text-sm text-slate-500">这个文档集还没有你有权限查看的文档。</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link href={`/documents/new?collection=${collection.id}`} className="btn-primary">
                <FilePlus2 className="h-4 w-4" /> 新建文档
              </Link>
              {editor && <CollectionImportButton collectionId={collection.id} className="btn-ghost" />}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
