'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Inbox, X } from 'lucide-react';
import { Avatar } from './Avatar';
import { useToast } from './ToastProvider';
import { timeAgo } from '@/lib/utils';
import type { JoinRequestRow } from '@/lib/types';

export function JoinRequestPanel({
  circleId,
  requests,
}: {
  circleId: number;
  requests: JoinRequestRow[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState<number | null>(null);

  async function review(requestId: number, approve: boolean) {
    setBusyId(requestId);
    try {
      const response = await fetch(`/api/circles/${circleId}/requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approve }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '处理失败');
      toast(approve ? '已通过该用户的入圈申请' : '已拒绝该申请');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '处理失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card p-6">
      <div className="flex items-center gap-2">
        <Inbox className="h-5 w-5 text-violet-600" />
        <h2 className="section-title text-base">待审批申请</h2>
        <span className="chip bg-amber-50 text-amber-700 ring-amber-200">{requests.length}</span>
      </div>

      {requests.length ? (
        <div className="mt-4 space-y-3">
          {requests.map((request) => (
            <div key={request.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-3">
                <Avatar name={request.user_name} color={request.user_avatar_color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink-900">{request.user_name}</p>
                  <p className="truncate text-[0.6875rem] text-slate-400">
                    {request.user_email} · {timeAgo(request.created_at)}
                  </p>
                </div>
              </div>
              {request.message && (
                <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">
                  {request.message}
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  disabled={busyId === request.id}
                  onClick={() => void review(request.id, true)}
                  className="btn-primary flex-1 py-2"
                >
                  <Check className="h-3.5 w-3.5" /> 通过
                </button>
                <button
                  disabled={busyId === request.id}
                  onClick={() => void review(request.id, false)}
                  className="btn-ghost flex-1 py-2"
                >
                  <X className="h-3.5 w-3.5" /> 拒绝
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-xs text-slate-400">暂时没有新的入圈申请。</p>
      )}
    </section>
  );
}
