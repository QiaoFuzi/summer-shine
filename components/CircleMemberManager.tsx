'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserCog } from 'lucide-react';
import { Avatar } from './Avatar';
import { useToast } from './ToastProvider';
import type { CircleMemberRow } from '@/lib/data';
import type { CircleRole } from '@/lib/types';

const ROLE_LABEL: Record<CircleRole, string> = {
  owner: '所有者',
  admin: '管理员',
  member: '成员',
};

const ROLE_BADGE: Record<CircleRole, string> = {
  owner: 'bg-sun-50 text-sun-700 ring-sun-200',
  admin: 'bg-violet-50 text-violet-700 ring-violet-200',
  member: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function CircleMemberManager({
  circleId,
  members,
  isCircleOwner,
}: {
  circleId: number;
  members: CircleMemberRow[];
  isCircleOwner: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState<number | null>(null);

  async function setRole(
    userId: number,
    name: string,
    role: 'admin' | 'member',
  ) {
    setBusyId(userId);
    try {
      const response = await fetch(`/api/circles/${circleId}/members/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '授权失败');
      toast(`已将「${name}」设为${role === 'admin' ? '管理员' : '成员'}`);
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '授权失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card p-6">
      <div className="flex items-center gap-2">
        <UserCog className="h-5 w-5 text-violet-600" />
        <h2 className="section-title text-base">圈子成员</h2>
        <span className="chip bg-slate-50 text-slate-500 ring-slate-200">{members.length}</span>
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-400">
        仅创建者可授权成员身份；管理员负责审批入圈申请。成员通过申请加入，创建者不会直接添加成员。
      </p>

      <div className="mt-4 divide-y divide-slate-50">
        {members.map((member) => (
          <div key={member.id} className="flex items-center gap-3 py-3">
            <Avatar name={member.name} color={member.avatar_color} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-900">{member.name}</p>
              <p className="truncate text-[0.6875rem] text-slate-400">{member.email}</p>
            </div>
            {isCircleOwner && member.role !== 'owner' ? (
              <select
                value={member.role === 'admin' ? 'admin' : 'member'}
                disabled={busyId === member.id}
                onChange={(event) =>
                  void setRole(member.id, member.name, event.target.value as 'admin' | 'member')
                }
                className="input w-24 py-1.5 text-xs"
                aria-label={`设置 ${member.name} 的身份`}
              >
                <option value="member">成员</option>
                <option value="admin">管理员</option>
              </select>
            ) : (
              <span className={`chip ${ROLE_BADGE[member.role]}`}>{ROLE_LABEL[member.role]}</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
