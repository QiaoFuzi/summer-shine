import Link from 'next/link';
import { ArrowUpRight, Eye, Link2 } from 'lucide-react';
import { Avatar } from './Avatar';
import { HighlightText } from './HighlightText';
import { VisibilityBadge } from './VisibilityBadge';
import { buildSearchExcerpt } from '@/lib/search';
import { timeAgo } from '@/lib/utils';
import type { DocWithMeta } from '@/lib/types';

function excerpt(content: string) {
  const text = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*`>|_~\[\]()!-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.slice(0, 96) || '这篇文档还没有内容，点进去写下第一句话吧。';
}

export function DocCard({
  doc,
  terms = [],
}: {
  doc: DocWithMeta;
  terms?: string[];
}) {
  const summary = terms.length ? buildSearchExcerpt(doc.content, terms) : excerpt(doc.content);
  return (
    <Link
      href={`/documents/${doc.id}`}
      className="card group flex min-h-[196px] flex-col p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-sun-200 hover:shadow-lg hover:shadow-sun-500/5"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sun-50 to-amber-100 text-xl shadow-inner">
          {doc.icon}
        </span>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {Boolean(doc.is_locked) && (
            <span className="rounded-full bg-amber-50 px-2 py-1 text-[0.625rem] font-semibold text-amber-700 ring-1 ring-amber-200">
              🔒 已锁定
            </span>
          )}
          <VisibilityBadge value={doc.visibility} showIcon={false} />
        </div>
      </div>

      <h3 className="mt-4 line-clamp-1 text-[0.9375rem] font-bold text-ink-950 transition group-hover:text-sun-700">
        <HighlightText text={doc.title} terms={terms} />
      </h3>
      <p className="mt-1.5 line-clamp-2 flex-1 text-[0.8125rem] leading-6 text-slate-500">
        <HighlightText text={summary} terms={terms} />
      </p>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar name={doc.owner_name} color={doc.owner_color} size="sm" />
          <span className="truncate text-xs text-slate-500">{doc.owner_name}</span>
        </div>
        <div className="flex items-center gap-2.5 text-[0.6875rem] text-slate-400">
          {doc.view_count > 0 && (
            <span className="flex items-center gap-1" title="分享访问次数">
              <Eye className="h-3.5 w-3.5" />
              {doc.view_count}
            </span>
          )}
          {doc.share_count > 0 && (
            <span className="flex items-center gap-1" title="有效分享链接">
              <Link2 className="h-3.5 w-3.5" />
              {doc.share_count}
            </span>
          )}
          <span>{timeAgo(doc.updated_at)}</span>
          <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
        </div>
      </div>
    </Link>
  );
}
