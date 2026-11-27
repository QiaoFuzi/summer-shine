import Link from 'next/link';
import { ArrowRight, BookOpen, FilePlus2, Eye, Link2, Plus, UsersRound } from 'lucide-react';
import { DocCard } from '@/components/DocCard';
import { requireActiveUser } from '@/lib/access';
import {
  getMyActivity,
  getUserStats,
  listAccessibleDocs,
  listCirclesForUser,
} from '@/lib/data';
import { timeAgo } from '@/lib/utils';

export default async function DashboardPage() {
  const user = await requireActiveUser();
  const docs = listAccessibleDocs(user.id);
  const circles = listCirclesForUser(user.id);
  const stats = getUserStats(user.id);
  const activity = getMyActivity(user.id, 6);

  const statCards = [
    { label: '可访问文档', value: stats.accessible, icon: BookOpen, tone: 'text-sun-600 bg-sun-50' },
    { label: '我的文档', value: stats.owned, icon: FilePlus2, tone: 'text-sky-600 bg-sky-50' },
    { label: '我的圈子', value: stats.circles, icon: UsersRound, tone: 'text-violet-600 bg-violet-50' },
    { label: '分享访问量', value: stats.views, icon: Eye, tone: 'text-emerald-600 bg-emerald-50' },
  ];

  const hour = new Date().getUTCHours();
  const greeting = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';

  return (
    <div className="space-y-8">
      <section className="gradient-hero card relative overflow-hidden border-sun-100 px-7 py-8 lg:px-10 lg:py-10">
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-sun-600">YOUR KNOWLEDGE SPACE</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-950 lg:text-4xl">
              {greeting}，{user.name} <span className="align-middle">☀️</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-ink-700/70">
              今天也把想法写下来吧。你的知识库里有 <b className="text-sun-700">{stats.accessible}</b> 份可访问文档、
              <b className="text-sun-700"> {stats.activeShares}</b> 条有效分享链接。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/documents/new" className="btn-primary">
                <Plus className="h-4 w-4" />
                新建文档
              </Link>
              <Link href="/documents" className="btn-ghost">
                浏览文档库
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <div className="hidden h-32 w-32 shrink-0 items-center justify-center rounded-full border-[12px] border-sun-100/70 bg-white/60 shadow-inner lg:flex">
            <span className="text-5xl">🌤️</span>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="card flex items-center gap-4 p-4 lg:p-5">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-2xl font-extrabold text-ink-950">{item.value}</p>
                <p className="text-xs text-slate-500">{item.label}</p>
              </div>
            </div>
          );
        })}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-ink-950">最近更新</h2>
              <p className="text-xs text-slate-500">你最近访问和编辑过的文档</p>
            </div>
            <Link href="/documents" className="flex items-center gap-1 text-xs font-semibold text-sun-600 hover:text-sun-700">
              查看全部 <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {docs.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {docs.slice(0, 4).map((doc) => (
                <DocCard key={doc.id} doc={doc} />
              ))}
            </div>
          ) : (
            <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="text-4xl">📝</span>
              <p className="mt-4 font-semibold text-ink-900">这里还空着</p>
              <p className="mt-1 text-sm text-slate-500">创建第一篇文档，或加入一个圈子看看。</p>
              <Link href="/documents/new" className="btn-primary mt-5">
                <Plus className="h-4 w-4" /> 新建文档
              </Link>
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="section-title">我的圈子</h2>
              <Link href="/circles" className="text-xs font-semibold text-sun-600">全部</Link>
            </div>
            <div className="space-y-2">
              {circles.slice(0, 4).map((circle) => (
                <Link
                  key={circle.id}
                  href={`/circles/${circle.id}`}
                  className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-slate-50"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                    <UsersRound className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-900">{circle.name}</p>
                    <p className="text-[0.6875rem] text-slate-400">
                      {circle.member_count} 人 · {circle.doc_count} 篇文档
                    </p>
                  </div>
                </Link>
              ))}
              {!circles.length && <p className="py-4 text-center text-xs text-slate-400">还没有加入圈子</p>}
            </div>
          </div>

          <div className="card p-5">
            <h2 className="section-title mb-4">最近动态</h2>
            <div className="space-y-3">
              {activity.map((row) => (
                <div key={row.id} className="flex gap-3">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sun-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs text-ink-800">
                      {row.action} · <span className="text-slate-500">{row.detail}</span>
                    </p>
                    <p className="text-[0.625rem] text-slate-400">{timeAgo(row.created_at)}</p>
                  </div>
                </div>
              ))}
              {!activity.length && <p className="py-4 text-center text-xs text-slate-400">暂无动态</p>}
            </div>
          </div>

          <div className="rounded-2xl border border-sun-100 bg-sun-50/60 p-5">
            <div className="flex items-center gap-2 text-sun-700">
              <Link2 className="h-4 w-4" />
              <p className="text-xs font-bold">对外分享</p>
            </div>
            <p className="mt-2 text-xs leading-5 text-sun-800/70">
              每一条分享链接都会留档，包含创建时间、访问次数与撤销状态。
            </p>
            <Link href="/shares" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-sun-700">
              查看分享记录 <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
