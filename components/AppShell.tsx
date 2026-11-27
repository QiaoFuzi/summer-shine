'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  Menu,
  Plus,
  Search,
  Share2,
  Sparkles,
  Sun,
  Type,
  UserCheck,
  UsersRound,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { useToast } from './ToastProvider';
import type { User } from '@/lib/types';

const NAV = [
  { href: '/dashboard', label: '概览', icon: LayoutDashboard },
  { href: '/documents', label: '文档库', icon: BookOpen },
  { href: '/collections', label: '文档集', icon: LibraryBig },
  { href: '/circles', label: '我的圈子', icon: UsersRound },
  { href: '/shares', label: '分享记录', icon: Share2 },
  { href: '/preferences', label: '个人偏好', icon: Type },
];

export function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const frozen = user.is_frozen === 1;
  const approved = user.status === 'active' && !frozen;
  const navItems = !approved
    ? [{ href: '/documents', label: '文档库', icon: BookOpen }]
    : user.is_system_admin === 1
      ? [...NAV, { href: '/admin/users', label: '用户管理', icon: UserCheck }]
      : NAV;

  async function logout() {
    setLoggingOut(true);
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error();
      router.push('/login');
      router.refresh();
    } catch {
      toast('退出失败，请重试', 'error');
      setLoggingOut(false);
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-ink-950 text-slate-300">
      <div className="flex h-[72px] items-center gap-3 px-6">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sun-400 to-sun-600 text-white shadow-lg shadow-sun-500/20">
          <Sun className="h-5 w-5" />
        </span>
        <div>
          <p className="text-[0.9375rem] font-extrabold tracking-tight text-white">晴夏知识库</p>
          <p className="text-[0.625rem] tracking-[0.18em] text-slate-500">SUMMER SHINE WIKI</p>
        </div>
      </div>

      <nav className="mt-4 space-y-1 px-3">
        <p className="px-3 pb-2 text-[0.625rem] font-bold uppercase tracking-[0.16em] text-slate-600">
          工作空间
        </p>
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-sun-500/15 text-sun-300'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
              {item.label}
              {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sun-400" />}
            </Link>
          );
        })}
      </nav>

      <div className="mx-3 mt-6 rounded-2xl border border-white/5 bg-white/[0.04] p-4">
        {approved ? (
          <>
            <div className="flex items-center gap-2 text-sun-300">
              <Sparkles className="h-4 w-4" />
              <p className="text-xs font-bold">写作小贴士</p>
            </div>
            <p className="mt-2 text-[0.6875rem] leading-5 text-slate-400">
              编辑器支持 Markdown 实时预览，按 <kbd className="rounded bg-white/10 px-1">⌘/Ctrl + S</kbd> 快速保存。
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-amber-300">
              <UserCheck className="h-4 w-4" />
              <p className="text-xs font-bold">{frozen ? '账号已冻结' : '账号待审批'}</p>
            </div>
            <p className="mt-2 text-[0.6875rem] leading-5 text-slate-400">
              {frozen
                ? '冻结期间仅可查看全站公开文档，写作、圈子与搜索功能已暂停。'
                : '通过前仅可查看全站公开文档，写作、圈子与搜索功能暂未开放。'}
            </p>
          </>
        )}
      </div>

      <div className="mt-auto border-t border-white/5 p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Avatar name={user.name} color={user.avatar_color} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-[0.6875rem] text-slate-500">{user.email}</p>
          </div>
          <button
            onClick={logout}
            disabled={loggingOut}
            title="退出登录"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-white/10 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[248px] transform transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebar}
      </aside>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-ink-950/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-slate-200/70 bg-white/85 px-5 backdrop-blur-xl lg:px-10 2xl:px-14">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-ink-700 hover:bg-slate-100 lg:hidden"
            aria-label="打开菜单"
          >
            <Menu className="h-5 w-5" />
          </button>

          {approved ? (
            <form
              className="relative max-w-md flex-1"
              onSubmit={(event) => {
                event.preventDefault();
                router.push(`/documents?q=${encodeURIComponent(query.trim())}`);
                setMobileOpen(false);
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索文档标题或内容…"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-sun-300 focus:bg-white focus:ring-2 focus:ring-sun-100"
              />
            </form>
          ) : (
            <div className="flex-1 text-xs text-slate-400">审批通过前暂不可搜索</div>
          )}

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-slate-400 sm:block">
              {new Intl.DateTimeFormat('zh-CN', {
                month: 'long',
                day: 'numeric',
                weekday: 'long',
              }).format(new Date())}
            </span>
            {approved ? (
              <Link href="/documents/new" className="btn-primary h-10 px-3.5 sm:px-4">
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">新建文档</span>
              </Link>
            ) : (
              <span className="chip bg-amber-50 text-amber-700 ring-amber-200">待审批</span>
            )}
            {mobileOpen && (
              <button onClick={() => setMobileOpen(false)} aria-label="关闭菜单">
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </header>

        {!approved && (
          <div className="border-b border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800 sm:px-6 lg:px-10 2xl:px-14">
            你的账号正在等待系统管理员审批；通过前只能查看全站公开文档。
          </div>
        )}

        <main className="mx-auto w-full px-5 py-8 sm:px-6 lg:px-10 lg:py-10 2xl:px-14">
          {children}
        </main>
      </div>
    </div>
  );
}
