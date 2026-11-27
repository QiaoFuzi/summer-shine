'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Clock3,
  KeyRound,
  ShieldCheck,
  Snowflake,
  UserCheck,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { Modal } from './Modal';
import { useToast } from './ToastProvider';
import { formatDate } from '@/lib/utils';
import type { AdminUserRow, UserStatus } from '@/lib/types';

const STATUS: Record<UserStatus, { label: string; chip: string }> = {
  pending: { label: '待审批', chip: 'bg-amber-50 text-amber-700 ring-amber-200' },
  active: { label: '已通过', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  rejected: { label: '未通过', chip: 'bg-rose-50 text-rose-600 ring-rose-200' },
};

export function AdminUserList({
  users,
  currentUserId,
}: {
  users: AdminUserRow[];
  currentUserId: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<AdminUserRow | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const pending = users.filter((user) => user.status === 'pending' && !user.is_frozen);

  async function review(userId: number, name: string, status: 'active' | 'rejected') {
    setBusyId(userId);
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '操作失败');
      toast(status === 'active' ? `已通过「${name}」的账号审批` : `已拒绝「${name}」的申请`);
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '操作失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function toggleFreeze(user: AdminUserRow) {
    setBusyId(user.id);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ frozen: !user.is_frozen }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '操作失败');
      toast(user.is_frozen ? `已解冻「${user.name}」` : `已冻结「${user.name}」`);
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '操作失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  function openPasswordModal(user: AdminUserRow) {
    setPasswordTarget(user);
    setPassword('');
    setConfirmPassword('');
  }

  async function resetPassword() {
    if (!passwordTarget) return;
    if (password.length < 8 || password.length > 128) {
      toast('密码长度需在 8–128 位之间', 'error');
      return;
    }
    if (password !== confirmPassword) {
      toast('两次输入的密码不一致', 'error');
      return;
    }
    setBusyId(passwordTarget.id);
    try {
      const response = await fetch(`/api/admin/users/${passwordTarget.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '重置失败');
      toast(`已重置「${passwordTarget.name}」的密码`);
      setPasswordTarget(null);
      setPassword('');
      setConfirmPassword('');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '重置失败', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink-950">用户管理</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          审批新账号、冻结或解冻账号、强制重置任意账号的密码。冻结后只能查看全站公开文档。
        </p>
      </div>

      <section className="card p-6">
        <div className="flex items-center gap-2">
          <Clock3 className="h-5 w-5 text-amber-600" />
          <h2 className="section-title text-base">待审批账号</h2>
          <span className="chip bg-amber-50 text-amber-700 ring-amber-200">{pending.length}</span>
        </div>
        {pending.length ? (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {pending.map((user) => (
              <div key={user.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={user.name} color={user.avatar_color} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink-900">{user.name}</p>
                    <p className="truncate text-xs text-slate-400">
                      {user.email} · {formatDate(user.created_at)} 注册
                    </p>
                  </div>
                </div>
                {user.bio && <p className="mt-3 text-xs leading-5 text-slate-500">{user.bio}</p>}
                <div className="mt-4 flex gap-2">
                  <button
                    disabled={busyId === user.id}
                    onClick={() => void review(user.id, user.name, 'active')}
                    className="btn-primary flex-1 py-2"
                  >
                    <Check className="h-3.5 w-3.5" /> 通过
                  </button>
                  <button
                    disabled={busyId === user.id}
                    onClick={() => void review(user.id, user.name, 'rejected')}
                    className="btn-ghost flex-1 py-2"
                  >
                    <X className="h-3.5 w-3.5" /> 拒绝
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-xs text-slate-400">暂时没有待审批的新账号。</p>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 p-5">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-violet-600" />
            <h2 className="section-title text-base">全部账号</h2>
            <span className="chip bg-slate-50 text-slate-500 ring-slate-200">{users.length}</span>
          </div>
        </div>
        <div className="divide-y divide-slate-50">
          {users.map((user) => {
            const canReview =
              user.id !== currentUserId &&
              user.is_system_admin === 0 &&
              !user.is_frozen &&
              user.status !== 'active';
            const canFreeze =
              user.id !== currentUserId && user.is_system_admin === 0 && user.status === 'active';
            return (
              <div key={user.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <Avatar name={user.name} color={user.avatar_color} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-ink-900">{user.name}</p>
                    {user.is_system_admin === 1 && (
                      <span className="chip bg-sun-50 text-sun-700 ring-sun-200">
                        <ShieldCheck className="h-3 w-3" /> 系统管理员
                      </span>
                    )}
                    {Boolean(user.is_frozen) && (
                      <span className="chip bg-sky-50 text-sky-700 ring-sky-200">
                        <Snowflake className="h-3 w-3" /> 已冻结
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-400">
                    {user.email} · 注册于 {formatDate(user.created_at)}
                  </p>
                </div>
                <span className={`chip ${STATUS[user.status].chip}`}>{STATUS[user.status].label}</span>
                <div className="flex flex-wrap gap-2">
                  {canReview && (
                    <>
                      <button
                        disabled={busyId === user.id}
                        onClick={() => void review(user.id, user.name, 'active')}
                        className="btn-subtle py-1.5"
                      >
                        通过
                      </button>
                      <button
                        disabled={busyId === user.id}
                        onClick={() => void review(user.id, user.name, 'rejected')}
                        className="btn-ghost py-1.5"
                      >
                        拒绝
                      </button>
                    </>
                  )}
                  {canFreeze && (
                    <button
                      disabled={busyId === user.id}
                      onClick={() => void toggleFreeze(user)}
                      className="btn-ghost py-1.5"
                    >
                      {user.is_frozen ? '解冻' : '冻结'}
                    </button>
                  )}
                  {Boolean(user.is_frozen) && !canReview && !canFreeze && (
                    <button
                      disabled={busyId === user.id}
                      onClick={() => void toggleFreeze(user)}
                      className="btn-ghost py-1.5"
                    >
                      解冻
                    </button>
                  )}
                  <button
                    disabled={busyId === user.id}
                    onClick={() => openPasswordModal(user)}
                    className="btn-ghost py-1.5"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> 重置密码
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <Modal
        open={Boolean(passwordTarget)}
        onClose={() => {
          if (!busyId) setPasswordTarget(null);
        }}
        title="重置密码"
        description={
          passwordTarget
            ? `为「${passwordTarget.name}」（${passwordTarget.email}）设置新密码，原密码会立即失效。`
            : undefined
        }
      >
        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="admin-new-password">
              新密码
            </label>
            <input
              id="admin-new-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="input mt-2"
              placeholder="至少 8 位"
              disabled={Boolean(busyId)}
            />
          </div>
          <div>
            <label className="label" htmlFor="admin-confirm-password">
              确认新密码
            </label>
            <input
              id="admin-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="input mt-2"
              placeholder="再次输入新密码"
              disabled={Boolean(busyId)}
            />
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            onClick={() => setPasswordTarget(null)}
            disabled={Boolean(busyId)}
            className="btn-ghost py-2"
          >
            取消
          </button>
          <button
            onClick={() => void resetPassword()}
            disabled={Boolean(busyId) || password.length < 8 || password !== confirmPassword}
            className="btn-primary py-2"
          >
            {busyId ? '重置中…' : '确认重置'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
