import Link from 'next/link';
import { ArrowLeft, Sun } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-5">
      <div className="card w-full max-w-md p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sun-50 text-2xl">
          🧭
        </span>
        <p className="mt-5 text-xs font-bold tracking-[0.2em] text-sun-600">404</p>
        <h1 className="mt-2 text-xl font-extrabold text-ink-950">页面不见了</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          文档可能已被删除，或者你没有访问权限。
        </p>
        <Link href="/dashboard" className="btn-primary mt-6">
          <ArrowLeft className="h-4 w-4" /> 返回工作台
        </Link>
        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Sun className="h-3.5 w-3.5" /> 晴夏知识库
        </p>
      </div>
    </div>
  );
}
