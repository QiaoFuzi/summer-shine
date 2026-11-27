'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpenCheck, Link2, ShieldCheck, Sun, UsersRound } from 'lucide-react';
import { useToast } from './ToastProvider';

const FEATURES = [
  { icon: BookOpenCheck, text: '优雅的 Markdown 编辑与阅读体验' },
  { icon: UsersRound, text: '圈子协作，权限清晰可控' },
  { icon: Link2, text: '匿名分享链接，访问记录全程留档' },
  { icon: ShieldCheck, text: '五档可见范围，从私密到全站' },
];

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const toast = useToast();
  const isLogin = mode === 'login';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch(`/api/auth/${isLogin ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, ...(isLogin ? {} : { name }) }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? '操作失败，请重试');
        return;
      }
      const frozen = data.user?.is_frozen === 1;
      const approved = data.user?.status === 'active' && !frozen;
      if (isLogin) {
        toast(
          approved
            ? '欢迎回来！'
            : frozen
              ? '账号已被冻结，当前仅可查看全站公开文档'
              : '账号尚未通过审批，当前仅可查看全站公开文档',
        );
      } else {
        toast('账号已创建，请等待系统管理员审批');
      }
      router.push(approved ? '/dashboard' : '/pending');
      router.refresh();
    } catch {
      setError('网络异常，请稍后重试');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen">
      <div className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-ink-950 p-12 text-white lg:flex">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-sun-500/20 blur-3xl" />
        <div className="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sun-400 to-sun-600 shadow-lg shadow-sun-500/20">
            <Sun className="h-5 w-5" />
          </span>
          <div>
            <p className="text-base font-extrabold">晴夏知识库</p>
            <p className="text-[0.625rem] tracking-[0.2em] text-slate-500">SUMMER SHINE WIKI</p>
          </div>
        </div>

        <div className="relative">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            让每一份知识，
            <br />
            <span className="bg-gradient-to-r from-sun-300 to-sun-500 bg-clip-text text-transparent">
              都找到它该去的地方。
            </span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-slate-400">
            写下想法，邀请同伴，分享给世界。权限由你定义，访问有迹可循。
          </p>
          <ul className="mt-10 space-y-4">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.text} className="flex items-center gap-3 text-sm text-slate-300">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-sun-300">
                    <Icon className="h-4 w-4" />
                  </span>
                  {item.text}
                </li>
              );
            })}
          </ul>
        </div>
        <p className="relative text-xs text-slate-600">© 2026 Summer Shine · Made for thinkers</p>
      </div>

      <div className="flex flex-1 items-center justify-center bg-paper px-5 py-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 lg:hidden">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sun-500 text-white">
              <Sun className="h-5 w-5" />
            </span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink-950">
            {isLogin ? '欢迎回来 👋' : '创建你的账号 ✨'}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {isLogin ? '登录后继续你的知识旅程。' : '只需几秒，拥有自己的知识空间。'}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            {!isLogin && (
              <div>
                <label className="label" htmlFor="name">
                  昵称
                </label>
                <input
                  id="name"
                  className="input"
                  placeholder="怎么称呼你？"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
              </div>
            )}
            <div>
              <label className="label" htmlFor="email">
                {isLogin ? '邮箱 / 账号' : '邮箱'}
              </label>
              <input
                id="email"
                type={isLogin ? 'text' : 'email'}
                autoComplete={isLogin ? 'username' : 'email'}
                className="input"
                placeholder={isLogin ? '邮箱或 admin' : 'you@example.com'}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="password">
                密码
              </label>
              <input
                id="password"
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                className="input"
                placeholder={isLogin ? '输入密码' : '至少 8 位'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            {error && (
              <p className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-600">
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? '请稍候…' : isLogin ? '登录' : '注册并进入'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {isLogin && (
            <button
              type="button"
              onClick={() => {
                setEmail('demo@summer.shine');
                setPassword('demo1234');
                setError('');
              }}
              className="mt-5 w-full rounded-xl border border-dashed border-sun-200 bg-sun-50/60 px-4 py-3 text-left text-xs leading-5 text-sun-800 transition hover:bg-sun-50"
            >
              <span className="font-bold">演示账号（点击填入）</span>
              <br />
              demo@summer.shine / demo1234
              <br />
              <span className="text-sun-700/70">另有 chen@ / su@ 两个同密码账号，可体验圈子与协作权限。</span>
            </button>
          )}

          <p className="mt-6 text-center text-sm text-slate-500">
            {isLogin ? '还没有账号？' : '已经有账号了？'}
            <Link
              href={isLogin ? '/register' : '/login'}
              className="ml-1 font-semibold text-sun-600 hover:text-sun-700"
            >
              {isLogin ? '立即注册' : '去登录'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
