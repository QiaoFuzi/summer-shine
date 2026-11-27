import { redirect } from 'next/navigation';
import { requireUser } from './auth';
import type { User } from './types';

export const PENDING_NOTICE = '账号待系统管理员审批，通过前仅可查看全站公开文档';

/** Active means approved and not frozen. */
export function isActiveUser(user: User | null): boolean {
  return Boolean(user && user.status === 'active' && !user.is_frozen);
}

export function isSystemAdmin(user: User | null): boolean {
  return Boolean(user && isActiveUser(user) && user.is_system_admin === 1);
}

/** API guard for actions that require an approved, unfrozen account. */
export function inactiveUserResponse(user: User | null): Response | null {
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  if (user.is_frozen) {
    return Response.json(
      { error: '账号已被冻结，仅可查看全站公开文档' },
      { status: 403 },
    );
  }
  if (user.status === 'pending') {
    return Response.json(
      { error: '账号待系统管理员审批，暂不可执行此操作' },
      { status: 403 },
    );
  }
  if (user.status !== 'active') {
    return Response.json({ error: '账号审批未通过，请联系系统管理员' }, { status: 403 });
  }
  return null;
}

/** Server-component guard for pages that need an approved, unfrozen account. */
export async function requireActiveUser(): Promise<User> {
  const user = await requireUser();
  if (!isActiveUser(user)) redirect('/pending');
  return user;
}

export async function requireSystemAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isActiveUser(user)) redirect('/pending');
  if (!isSystemAdmin(user)) redirect('/dashboard');
  return user;
}
