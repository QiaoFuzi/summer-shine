'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Compass,
  Inbox,
  Plus,
  RotateCcw,
  Search,
  Send,
  UsersRound,
  XCircle,
} from 'lucide-react';
import { Modal } from './Modal';
import { useToast } from './ToastProvider';
import { timeAgo } from '@/lib/utils';
import type { DiscoverCircle, CircleWithMeta } from '@/lib/data';
import type { JoinRequestRow } from '@/lib/types';

const ROLE_LABEL: Record<string, string> = {
  owner: '所有者',
  admin: '管理员',
  member: '成员',
};

type Tab = 'mine' | 'discover' | 'requests';

export function CircleList({
  circles,
  discover,
  requests,
}: {
  circles: CircleWithMeta[];
  discover: DiscoverCircle[];
  requests: JoinRequestRow[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('mine');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [applyTarget, setApplyTarget] = useState<DiscoverCircle | null>(null);
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return discover;
    return discover.filter(
      (circle) =>
        circle.name.toLowerCase().includes(q) ||
        circle.description.toLowerCase().includes(q) ||
        circle.owner_name.toLowerCase().includes(q),
    );
  }, [discover, query]);

  const pendingCount = requests.filter((request) => request.status === 'pending').length;

  async function create() {
    if (name.trim().length < 2) {
      toast('圈子名称至少 2 个字', 'error');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/circles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '创建失败');
      toast('圈子已创建');
      setOpen(false);
      setName('');
      setDescription('');
      router.push(`/circles/${data.id}`);
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '创建失败', 'error');
      setLoading(false);
    }
  }

  async function submitApplication() {
    if (!applyTarget) return;
    setBusyId(applyTarget.id);
    try {
      const response = await fetch(`/api/circles/${applyTarget.id}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '申请失败');
      toast('申请已提交，等待管理员审批');
      setApplyTarget(null);
      setMessage('');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '申请失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function withdraw(requestId: number) {
    setBusyId(requestId);
    try {
      const circleId = findCircleId(requests, requestId);
      const response = await fetch(`/api/circles/${circleId}/requests/${requestId}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '撤回失败');
      toast('申请已撤回');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '撤回失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  function findCircleId(list: JoinRequestRow[], requestId: number) {
    return list.find((request) => request.id === requestId)?.circle_id ?? 0;
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'mine', label: '我的圈子', count: circles.length },
    { id: 'discover', label: '发现圈子', count: discover.filter((circle) => !circle.role).length },
    { id: 'requests', label: '我的申请', count: pendingCount },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink-950">圈子</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            发现感兴趣的圈子并申请加入；加入后即可阅读圈内文档，退出无需审批。
          </p>
        </div>
        <button onClick={() => setOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> 新建圈子
        </button>
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`-mb-px flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === item.id
                ? 'border-violet-500 text-violet-700'
                : 'border-transparent text-slate-500 hover:text-ink-800'
            }`}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="rounded-full bg-slate-100 px-1.5 text-[0.625rem] text-slate-500">
                {item.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'mine' &&
        (circles.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {circles.map((circle) => (
              <Link
                key={circle.id}
                href={`/circles/${circle.id}`}
                className="card group p-5 transition-all hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg"
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <UsersRound className="h-5 w-5" />
                  </span>
                  <span className="chip bg-slate-50 text-slate-500 ring-slate-200">
                    {ROLE_LABEL[circle.role] ?? '成员'}
                  </span>
                </div>
                <h2 className="mt-4 text-base font-bold text-ink-950 group-hover:text-violet-700">
                  {circle.name}
                </h2>
                <p className="mt-1.5 line-clamp-2 min-h-[40px] text-xs leading-5 text-slate-500">
                  {circle.description || '这个圈子还没有简介。'}
                </p>
                <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-3.5 text-xs text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <UsersRound className="h-3.5 w-3.5" /> {circle.member_count} 位成员
                  </span>
                  <span>{circle.doc_count} 篇文档</span>
                  <ArrowRight className="ml-auto h-4 w-4 text-slate-300 transition group-hover:text-violet-500" />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card flex flex-col items-center justify-center px-6 py-20 text-center">
            <span className="text-5xl">👥</span>
            <p className="mt-5 font-semibold text-ink-900">还没有加入任何圈子</p>
            <p className="mt-1 text-sm text-slate-500">去「发现圈子」看看，或创建一个自己的圈子。</p>
            <button onClick={() => setTab('discover')} className="btn-primary mt-6">
              <Compass className="h-4 w-4" /> 发现圈子
            </button>
          </div>
        ))}

      {tab === 'discover' && (
        <div className="space-y-5">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索圈子名称、简介或创建者"
              className="input pl-9"
            />
          </div>

          {filtered.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((circle) => {
                const isMember = Boolean(circle.role);
                const isPending = circle.request_status === 'pending';
                return (
                  <div key={circle.id} className="card flex flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                        <UsersRound className="h-5 w-5" />
                      </span>
                      {isMember ? (
                        <span className="chip bg-emerald-50 text-emerald-700 ring-emerald-200">
                          已加入 · {ROLE_LABEL[circle.role ?? 'member']}
                        </span>
                      ) : isPending ? (
                        <span className="chip bg-amber-50 text-amber-700 ring-amber-200">
                          <Clock3 className="h-3 w-3" /> 审批中
                        </span>
                      ) : circle.request_status === 'rejected' ? (
                        <span className="chip bg-rose-50 text-rose-600 ring-rose-200">上次申请未通过</span>
                      ) : null}
                    </div>
                    <h2 className="mt-4 text-base font-bold text-ink-950">{circle.name}</h2>
                    <p className="mt-1.5 line-clamp-2 min-h-[40px] text-xs leading-5 text-slate-500">
                      {circle.description || '这个圈子还没有简介。'}
                    </p>
                    <p className="mt-2 text-[0.6875rem] text-slate-400">由 {circle.owner_name} 创建</p>
                    <div className="mt-3 flex items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span>{circle.member_count} 位成员</span>
                      <span>{circle.doc_count} 篇文档</span>
                    </div>
                    <div className="mt-4">
                      {isMember ? (
                        <Link href={`/circles/${circle.id}`} className="btn-subtle w-full py-2">
                          进入圈子 <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : isPending ? (
                        <button
                          disabled={busyId === circle.id}
                          onClick={() => {
                            const request = requests.find(
                              (item) => item.circle_id === circle.id && item.status === 'pending',
                            );
                            if (request) void withdraw(request.id);
                          }}
                          className="btn-ghost w-full py-2"
                        >
                          撤回申请
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setApplyTarget(circle);
                            setMessage('');
                          }}
                          className="btn-primary w-full py-2"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {circle.request_status === 'rejected' ? '重新申请' : '申请加入'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card px-6 py-20 text-center">
              <Compass className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-4 text-sm text-slate-500">
                {query ? '没有匹配的圈子，换个关键词试试。' : '目前没有其他圈子可以申请。'}
              </p>
            </div>
          )}
        </div>
      )}

      {tab === 'requests' &&
        (requests.length ? (
          <div className="space-y-3">
            {requests.map((request) => (
              <div key={request.id} className="card flex flex-wrap items-center gap-4 p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <Inbox className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-ink-900">{request.circle_name}</p>
                    {request.status === 'pending' && (
                      <span className="chip bg-amber-50 text-amber-700 ring-amber-200">等待审批</span>
                    )}
                    {request.status === 'approved' && (
                      <span className="chip bg-emerald-50 text-emerald-700 ring-emerald-200">
                        <CheckCircle2 className="h-3 w-3" /> 已通过
                      </span>
                    )}
                    {request.status === 'rejected' && (
                      <span className="chip bg-rose-50 text-rose-600 ring-rose-200">
                        <XCircle className="h-3 w-3" /> 未通过
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    申请于 {timeAgo(request.created_at)}
                    {request.message && ` · 附言：${request.message}`}
                    {request.review_note && ` · 审批备注：${request.review_note}`}
                  </p>
                </div>
                {request.status === 'pending' && (
                  <button
                    disabled={busyId === request.id}
                    onClick={() => void withdraw(request.id)}
                    className="btn-ghost py-2"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> 撤回
                  </button>
                )}
                {request.status === 'approved' && (
                  <Link href={`/circles/${request.circle_id}`} className="btn-subtle py-2">
                    进入圈子
                  </Link>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="card px-6 py-20 text-center">
            <Inbox className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-4 text-sm text-slate-500">你还没有提交过入圈申请。</p>
            <button onClick={() => setTab('discover')} className="btn-primary mt-5">
              去发现圈子
            </button>
          </div>
        ))}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="新建一个圈子"
        description="你是这个圈子的所有者，可以邀请成员、审批申请并设置文档权限。"
      >
        <div className="space-y-5">
          <div>
            <label className="label" htmlFor="circle-name">圈子名称</label>
            <input
              id="circle-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：产品设计圈"
              maxLength={40}
              className="input"
              autoFocus
            />
          </div>
          <div>
            <label className="label" htmlFor="circle-desc">简介（可选）</label>
            <textarea
              id="circle-desc"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="这个圈子用来做什么？"
              rows={3}
              maxLength={200}
              className="input resize-none"
            />
          </div>
          <button onClick={() => void create()} disabled={loading} className="btn-primary w-full">
            {loading ? '创建中…' : '创建圈子'}
          </button>
        </div>
      </Modal>

      <Modal
        open={Boolean(applyTarget)}
        onClose={() => setApplyTarget(null)}
        title={`申请加入「${applyTarget?.name ?? ''}」`}
        description="提交后由圈子所有者或管理员审批，通过后你才能查看圈内文档。"
      >
        <div className="space-y-5">
          <div>
            <label className="label" htmlFor="apply-message">给管理员的附言（可选）</label>
            <textarea
              id="apply-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="简单介绍一下自己，或说明想加入的原因"
              rows={4}
              maxLength={200}
              className="input resize-none"
            />
            <p className="mt-1 text-right text-[0.6875rem] text-slate-400">{message.length}/200</p>
          </div>
          <button
            onClick={() => void submitApplication()}
            disabled={busyId !== null}
            className="btn-primary w-full"
          >
            <Send className="h-4 w-4" /> {busyId !== null ? '提交中…' : '提交申请'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
