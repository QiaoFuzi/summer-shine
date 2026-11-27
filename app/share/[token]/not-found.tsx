import Link from 'next/link';
import { Link2, Sun } from 'lucide-react';

export default function ShareNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-5">
      <div className="card w-full max-w-md p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
          🥲
        </span>
        <h1 className="mt-5 text-xl font-extrabold text-ink-950">这个分享链接不可用</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          可能已被所有者撤销、已经过期，或者链接有误。你可以联系分享者重新生成。
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sun-500 text-white">
            <Sun className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold text-ink-900">晴夏知识库</span>
          <Link2 className="ml-2 h-4 w-4 text-slate-300" />
        </div>
        <Link href="/login" className="btn-ghost mt-6">前往登录页</Link>
      </div>
    </div>
  );
}
