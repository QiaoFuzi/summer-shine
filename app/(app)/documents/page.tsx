import Link from 'next/link';
import { Download, FileSearch, LibraryBig, Plus, X } from 'lucide-react';
import { CollectionImportButton } from '@/components/CollectionImportButton';
import { DocCard } from '@/components/DocCard';
import { VisibilityBadge } from '@/components/VisibilityBadge';
import { requireUser } from '@/lib/auth';
import {
  isCircleMember,
  listAccessibleCollections,
  listAccessibleDocs,
  listPublicDocs,
} from '@/lib/data';
import { canEditCollection, VISIBILITIES } from '@/lib/permissions';
import { searchTerms } from '@/lib/search';

const FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'mine', label: '我创建的' },
  { key: 'circle', label: '圈内共享' },
  { key: 'site', label: '全站共享' },
  { key: 'private', label: '私密' },
];

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string; collection?: string }>;
}) {
  const { q = '', filter = 'all', collection: collectionParam = '' } = await searchParams;
  const user = await requireUser();
  const approved = user.status === 'active' && !user.is_frozen;

  const collections = approved ? listAccessibleCollections(user.id) : [];
  const requestedId = Number(collectionParam);
  const selectedCollection =
    approved && Number.isInteger(requestedId)
      ? collections.find((item) => item.id === requestedId) ?? null
      : null;

  let docs = approved ? listAccessibleDocs(user.id) : listPublicDocs();
  if (selectedCollection) docs = docs.filter((doc) => doc.collection_id === selectedCollection.id);

  if (approved && filter === 'mine') docs = docs.filter((doc) => doc.owner_id === user.id);
  if (approved && filter === 'circle') docs = docs.filter((doc) => doc.visibility.startsWith('circle'));
  if (approved && filter === 'site') docs = docs.filter((doc) => doc.visibility.startsWith('site'));
  if (approved && filter === 'private') docs = docs.filter((doc) => doc.visibility === 'private');

  const terms = approved ? searchTerms(q) : [];
  if (terms.length) {
    docs = docs.filter((doc) => {
      const haystack = `${doc.title}\n${doc.content}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }

  const buildHref = (key: string, collectionId?: number | null) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (collectionId) params.set('collection', String(collectionId));
    params.set('filter', key);
    return `/documents?${params.toString()}`;
  };

  const clearSearchHref = buildHref(filter, selectedCollection?.id ?? null);
  const clearCollectionHref = buildHref(filter);
  const canImport = selectedCollection
    ? canEditCollection(
        selectedCollection,
        user,
        isCircleMember(selectedCollection.circle_id, user.id),
      )
    : false;

  return (
    <div className="space-y-6">
      {!approved && (
        <div className="rounded-xl border border-amber-100 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-800">
          {user.is_frozen
            ? '账号已冻结，仅展示全站公开文档，搜索、新建文档与圈子功能已暂停。'
            : '审批通过前仅展示全站公开文档，搜索、新建文档与圈子功能暂不可用。'}
          <Link href="/pending" className="ml-2 font-semibold underline">
            查看审批状态
          </Link>
        </div>
      )}

      <div className={`grid gap-6 ${approved ? 'xl:grid-cols-[minmax(0,1fr)_300px]' : ''}`}>
        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-ink-950">文档库</h1>
              <p className="mt-1.5 text-sm text-slate-500">
                {approved
                  ? `这里列出所有你有权限阅读的文档，共 ${docs.length} 篇。`
                  : `这里列出全站公开文档，共 ${docs.length} 篇。`}
              </p>
            </div>
            {approved && (
              <Link href="/documents/new" className="btn-primary">
                <Plus className="h-4 w-4" /> 新建文档
              </Link>
            )}
          </div>

          {selectedCollection && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sun-100 bg-sun-50/70 px-4 py-2.5 text-xs text-sun-800">
              <LibraryBig className="h-4 w-4" />
              正在查看文档集「{selectedCollection.title}」
              <Link href={clearCollectionHref} className="ml-auto flex items-center gap-1 font-semibold">
                <X className="h-3.5 w-3.5" /> 清除筛选
              </Link>
            </div>
          )}

          {approved && (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
              {FILTERS.map((item) => (
                <Link
                  key={item.key}
                  href={buildHref(item.key, selectedCollection?.id ?? null)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    filter === item.key
                      ? 'bg-sun-500 text-white shadow-sm'
                      : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-ink-800'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          )}

          {terms.length > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-sun-100 bg-sun-50/70 px-4 py-2.5 text-sm text-sun-800">
              <FileSearch className="h-4 w-4" />
              搜索「{q}」找到 {docs.length} 条结果
              <Link href={clearSearchHref} className="ml-auto flex items-center gap-1 text-xs font-semibold">
                <X className="h-3.5 w-3.5" /> 清除
              </Link>
            </div>
          )}

          {docs.length ? (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {docs.map((doc) => (
                <DocCard key={doc.id} doc={doc} terms={terms} />
              ))}
            </div>
          ) : (
            <div className="card flex flex-col items-center justify-center px-6 py-20 text-center">
              <span className="text-5xl">🔍</span>
              <p className="mt-5 font-semibold text-ink-900">没有找到文档</p>
              <p className="mt-1 text-sm text-slate-500">
                {approved ? '换个关键词，或者新建一篇属于自己的文档。' : '目前还没有全站公开文档。'}
              </p>
              {approved && (
                <Link href="/documents/new" className="btn-primary mt-6">
                  <Plus className="h-4 w-4" /> 新建文档
                </Link>
              )}
            </div>
          )}
        </div>

        {approved && (
          <aside className="hidden xl:block">
            <div className="sticky top-24 space-y-4">
              <section className="card p-4">
                <div className="flex items-center justify-between">
                  <h2 className="section-title text-sm">文档集</h2>
                  <Link
                    href="/collections"
                    className="text-[0.6875rem] font-semibold text-sun-600 hover:underline"
                  >
                    管理全部
                  </Link>
                </div>
                <div className="mt-3 space-y-1">
                  {collections.length ? (
                    collections.map((item) => {
                      const active = selectedCollection?.id === item.id;
                      return (
                        <Link
                          key={item.id}
                          href={buildHref(filter, item.id)}
                          className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition ${
                            active
                              ? 'bg-sun-50 ring-1 ring-sun-200'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <span className="text-lg">{item.icon}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-ink-800">
                              {item.title}
                            </span>
                            <span className="block text-[0.6875rem] text-slate-400">
                              {item.doc_count} 篇 · {VISIBILITIES[item.visibility].short}
                            </span>
                          </span>
                        </Link>
                      );
                    })
                  ) : (
                    <p className="py-3 text-xs text-slate-400">还没有可访问的文档集。</p>
                  )}
                </div>
              </section>

              {selectedCollection && (
                <section className="card p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sun-50 text-xl">
                      {selectedCollection.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-bold text-ink-950">
                          {selectedCollection.title}
                        </h3>
                        <VisibilityBadge value={selectedCollection.visibility} />
                      </div>
                      <p className="mt-1 text-[0.6875rem] text-slate-400">
                        创建者 {selectedCollection.owner_name} · {selectedCollection.doc_count} 篇
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-slate-500">
                    {selectedCollection.description || '这个文档集还没有简介。'}
                  </p>
                  <div className="mt-4 space-y-2">
                    {canImport && (
                      <CollectionImportButton
                        collectionId={selectedCollection.id}
                        label="导入 Markdown 文件"
                        className="btn-primary w-full py-2"
                      />
                    )}
                    <a
                      href={`/api/export/collection/${selectedCollection.id}`}
                      className="btn-ghost w-full py-2"
                    >
                      <Download className="h-4 w-4" /> 导出整集 PDF
                    </a>
                    <Link
                      href={`/collections/${selectedCollection.id}`}
                      className="btn-subtle w-full py-2"
                    >
                      打开文档集详情
                    </Link>
                  </div>
                  <p className="mt-3 text-[0.6875rem] leading-5 text-slate-400">
                    可一次选择多个 .md / .markdown 文件；每个文件生成一篇文档，权限随文档集。
                  </p>
                </section>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
