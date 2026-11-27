import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, FilePlus2, UsersRound } from 'lucide-react';
import { DocCard } from '@/components/DocCard';
import { CircleMemberManager } from '@/components/CircleMemberManager';
import { DissolveCircleButton } from '@/components/DissolveCircleButton';
import { JoinRequestPanel } from '@/components/JoinRequestPanel';
import { LeaveCircleButton } from '@/components/LeaveCircleButton';
import { requireActiveUser } from '@/lib/access';
import {
  canManageCircle,
  getCircle,
  getCircleMembers,
  getCircleRole,
  listDocsInCircle,
  listPendingJoinRequests,
} from '@/lib/data';
import { formatDate } from '@/lib/utils';

export default async function CircleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  const id = Number((await params).id);
  const circle = getCircle(id);
  const role = getCircleRole(id, user.id);
  if (!circle || !role) notFound();

  const members = getCircleMembers(id);
  const docs = listDocsInCircle(id, user.id);
  const canManage = canManageCircle(id, user.id);
  const isCircleOwner = role === 'owner';
  const pendingRequests = canManage ? listPendingJoinRequests(id) : [];

  return (
    <div className="space-y-6">
      <Link href="/circles" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-violet-600">
        <ArrowLeft className="h-3.5 w-3.5" /> 返回圈子列表
      </Link>

      <section className="card overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-500" />
        <div className="flex flex-wrap items-end gap-4 px-6 pb-6">
          <span className="-mt-9 flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-white bg-violet-50 text-violet-600 shadow-md">
            <UsersRound className="h-7 w-7" />
          </span>
          <div className="flex-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-ink-950">{circle.name}</h1>
            <p className="mt-1 text-sm text-slate-500">{circle.description || '这个圈子还没有简介。'}</p>
          </div>
          <div className="flex gap-5 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <UsersRound className="h-4 w-4 text-violet-500" /> {members.length} 位成员
            </span>
            <span className="flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-sun-500" /> {docs.length} 篇文档
            </span>
            <span>创建于 {formatDate(circle.created_at)}</span>
          </div>
          <div className="px-6 pb-6">
            {isCircleOwner ? (
              <DissolveCircleButton circleId={id} circleName={circle.name} />
            ) : (
              <LeaveCircleButton circleId={id} circleName={circle.name} />
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink-950">圈内文档</h2>
            <Link href="/documents/new" className="btn-ghost py-2 text-xs">
              <FilePlus2 className="h-3.5 w-3.5" /> 新建并关联圈子
            </Link>
          </div>
          {docs.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {docs.map((doc) => (
                <DocCard key={doc.id} doc={doc} />
              ))}
            </div>
          ) : (
            <div className="card px-6 py-16 text-center">
              <p className="text-4xl">📂</p>
              <p className="mt-4 text-sm text-slate-500">圈子里还没有你有权限查看的文档。</p>
            </div>
          )}
        </section>

        <div className="space-y-6">
          {canManage && <JoinRequestPanel circleId={id} requests={pendingRequests} />}
          <CircleMemberManager
            circleId={id}
            members={members}
            isCircleOwner={isCircleOwner}
          />
        </div>
      </div>
    </div>
  );
}
