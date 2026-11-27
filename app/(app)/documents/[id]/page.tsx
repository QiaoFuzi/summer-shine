import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Clock3, Download, LibraryBig, LockKeyhole, Pencil, Settings2, Share2 } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { DocLockButton } from '@/components/DocLockButton';
import { MarkdownView } from '@/components/MarkdownView';
import { VersionHistory } from '@/components/VersionHistory';
import { VisibilityBadge } from '@/components/VisibilityBadge';
import { requireUser } from '@/lib/auth';
import { getDocWithMeta, getUserById } from '@/lib/data';
import {
  canEditDocContent,
  canManageDocLock,
  canViewDoc,
  canViewDocVersions,
  docIsLocked,
  getDocAccessContext,
} from '@/lib/doc-access';
import { isOwner, VISIBILITIES } from '@/lib/permissions';
import { extractToc } from '@/lib/toc';
import { formatDateTime } from '@/lib/utils';

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const approved = user.status === 'active' && !user.is_frozen;
  const id = Number((await params).id);
  const doc = getDocWithMeta(id);
  if (!doc) notFound();

  const access = getDocAccessContext(doc, user);
  const collection = access.collection;
  if (!canViewDoc(access, user)) notFound();

  const editable = canEditDocContent(access, user);
  const canViewVersions = approved && canViewDocVersions(access, user);
  const locked = docIsLocked(access);
  const canLock = canManageDocLock(access, user);
  const lockedBy = locked && doc.locked_by ? getUserById(doc.locked_by)?.name ?? '某位用户' : null;
  const owner = approved && isOwner(doc, user);
  const toc = extractToc(doc.content);

  return (
    <div className="space-y-5">
      <Link
        href="/documents"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-sun-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> 返回文档库
      </Link>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_232px]">
        <article className="min-w-0">
          <header className="card px-6 py-7 lg:px-9">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sun-50 to-amber-100 text-3xl shadow-inner">
                {doc.icon}
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-ink-950 lg:text-3xl">
                  {doc.title}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                  <span className="flex items-center gap-2">
                    <Avatar name={doc.owner_name} color={doc.owner_color} size="sm" />
                    {doc.owner_name}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock3 className="h-3.5 w-3.5" />
                    更新于 {formatDateTime(doc.updated_at)}
                  </span>
                  {doc.circle_name &&
                    (approved ? (
                      <Link href={`/circles/${doc.circle_id}`} className="text-violet-600 hover:underline">
                        #{doc.circle_name}
                      </Link>
                    ) : (
                      <span className="text-violet-600">#{doc.circle_name}</span>
                    ))}
                  {collection &&
                    (approved ? (
                      <Link
                        href={`/collections/${collection.id}`}
                        className="flex items-center gap-1 text-amber-700 hover:underline"
                      >
                        <LibraryBig className="h-3.5 w-3.5" /> {collection.title}
                      </Link>
                    ) : (
                      <span className="flex items-center gap-1 text-amber-700">
                        <LibraryBig className="h-3.5 w-3.5" /> {collection.title}
                      </span>
                    ))}
                  <VisibilityBadge value={doc.visibility} />
                </div>
              </div>
            </div>

            {locked && (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs leading-5 text-amber-800">
                <LockKeyhole className="h-4 w-4 shrink-0" />
                文档已锁定{lockedBy ? ` · 由 ${lockedBy} 锁定` : ''}
                {doc.locked_at ? ` · ${formatDateTime(doc.locked_at)}` : ''}，解锁前任何人不可编辑。
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-5">
              {editable && (
                <Link href={`/documents/${doc.id}/edit`} className="btn-primary py-2">
                  <Pencil className="h-4 w-4" /> 编辑文档
                </Link>
              )}
              <DocLockButton docId={doc.id} isLocked={locked} canLock={canLock} />
              {canViewVersions && <VersionHistory docId={doc.id} />}
              <a href={`/api/export/document/${doc.id}`} className="btn-ghost py-2">
                <Download className="h-4 w-4" /> 导出 PDF
              </a>
              {owner && (
                <>
                  <Link href={`/documents/${doc.id}/settings`} className="btn-ghost py-2">
                    <Share2 className="h-4 w-4" /> 分享与权限
                  </Link>
                  <Link href={`/documents/${doc.id}/settings`} className="btn-ghost py-2">
                    <Settings2 className="h-4 w-4" /> 文档设置
                  </Link>
                </>
              )}
              {collection && (
                <Link href={`/collections/${collection.id}`} className="btn-ghost py-2">
                  <LibraryBig className="h-4 w-4" /> 所属文档集
                </Link>
              )}
              {!editable && (
                <p className="text-xs text-slate-400">
                  {locked
                    ? '文档已锁定，只有所有者或系统管理员可以解锁。'
                    : `当前权限：${VISIBILITIES[doc.visibility].description}`}
                </p>
              )}
            </div>
          </header>

          <div className="card mt-5 px-6 py-8 lg:px-10 lg:py-10">
            {doc.content.trim() ? (
              <MarkdownView content={doc.content} />
            ) : (
              <div className="py-16 text-center">
                <p className="text-4xl">✍️</p>
                <p className="mt-4 text-sm text-slate-500">这篇文档还是空的。</p>
                {editable && (
                  <Link href={`/documents/${doc.id}/edit`} className="btn-primary mt-5">
                    开始写作
                  </Link>
                )}
              </div>
            )}
          </div>
        </article>

        <aside className="hidden xl:block">
          <div className="sticky top-[96px] space-y-4">
            {toc.length > 0 && (
              <div className="card p-5">
                <p className="section-title mb-3">本页目录</p>
                <nav className="thin-scroll max-h-[420px] space-y-1 overflow-y-auto">
                  {toc.map((item, index) => (
                    <a
                      key={`${item.id}-${index}`}
                      href={`#${item.id}`}
                      className={`block truncate rounded-lg py-1.5 text-xs transition hover:bg-sun-50 hover:text-sun-700 ${
                        item.level === 1 ? 'font-bold text-ink-900' : 'pl-3 text-slate-500'
                      } ${item.level >= 3 ? 'pl-5 text-[0.6875rem]' : ''}`}
                    >
                      {item.text}
                    </a>
                  ))}
                </nav>
              </div>
            )}
            <div className="rounded-2xl border border-slate-200 bg-white/60 p-4 text-[0.6875rem] leading-5 text-slate-500">
              <p className="font-bold text-ink-800">权限说明</p>
              <p className="mt-1.5">{VISIBILITIES[doc.visibility].description}</p>
              {!approved && (
                <p className="mt-1.5 text-amber-700">账号审批通过前只能阅读全站公开文档。</p>
              )}
              <p className="mt-1.5 text-slate-400">仅所有者可调整可见范围与分享链接。</p>
              <p className="mt-1.5 text-amber-700">
                锁定后任何人都不能编辑，仅所有者或系统管理员可解锁。
              </p>
              {collection && (
                <p className="mt-1.5 text-amber-700">
                  同时受文档集「{collection.title}」的可见范围约束。
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
