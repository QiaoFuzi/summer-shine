import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { Clock3, Eye, Link2, Sun, UserRound } from 'lucide-react';
import { MarkdownView } from '@/components/MarkdownView';
import { getCurrentUser } from '@/lib/auth';
import { getShareByToken, logShareView } from '@/lib/data';
import { extractToc } from '@/lib/toc';
import { formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function PublicSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const user = await getCurrentUser();
  if (user && (user.status !== 'active' || user.is_frozen)) notFound();
  const share = getShareByToken(token);
  if (!share) notFound();

  const requestHeaders = await headers();
  const ip =
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    requestHeaders.get('x-real-ip') ||
    '';
  const userAgent = requestHeaders.get('user-agent') || '';
  logShareView(share.id, ip, userAgent);

  const toc = extractToc(share.content);

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 items-center gap-3 px-5 sm:px-6 lg:px-10 2xl:px-14">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sun-400 to-sun-600 text-white">
            <Sun className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold text-ink-950">晴夏知识库</span>
          <span className="chip ml-2 bg-amber-50 text-amber-700 ring-amber-200">
            <Link2 className="h-3 w-3" /> 匿名分享视图
          </span>
          <span className="ml-auto hidden items-center gap-1.5 text-[0.6875rem] text-slate-400 sm:flex">
            <Eye className="h-3.5 w-3.5" /> 此访问已被记录存档
          </span>
        </div>
      </header>

      <main className="mx-auto grid w-full gap-6 px-5 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_220px] lg:px-10 2xl:px-14">
        <article className="min-w-0">
          <div className="card px-6 py-8 lg:px-10 lg:py-10">
            <div className="mb-7 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-100 pb-6 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5" /> {share.owner_name}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock3 className="h-3.5 w-3.5" /> 分享于 {formatDateTime(share.created_at)}
              </span>
              {share.expires_at && (
                <span>有效期至 {formatDateTime(share.expires_at)}</span>
              )}
            </div>
            <MarkdownView content={share.content} />
          </div>
          <p className="mt-5 text-center text-[0.6875rem] text-slate-400">
            此页面由匿名分享链接提供 · 内容版权归文档所有者所有
          </p>
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-[88px] card p-5">
            <p className="section-title mb-3">本页目录</p>
            <nav className="thin-scroll max-h-[60vh] space-y-1 overflow-y-auto">
              {toc.map((item, index) => (
                <a
                  key={`${item.id}-${index}`}
                  href={`#${item.id}`}
                  className={`block truncate rounded-lg py-1.5 text-xs transition hover:bg-sun-50 hover:text-sun-700 ${
                    item.level === 1 ? 'font-bold text-ink-900' : 'pl-3 text-slate-500'
                  } ${item.level >= 3 ? 'pl-5 text-[0.6875rem]' : ''}`}
                >
                  {item.text}
                </a>
              ))}
              {!toc.length && <p className="text-xs text-slate-400">暂无标题</p>}
            </nav>
          </div>
        </aside>
      </main>
    </div>
  );
}
