'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Archive, Copy, Eye, Link2, ShieldCheck } from 'lucide-react';
import { ShareQrButton } from './ShareQrButton';
import { useToast } from './ToastProvider';
import { formatDateTime, shareIsActive, shareUrl } from '@/lib/utils';
import type { Share } from '@/lib/types';

export function ShareArchive({ shares }: { shares: Share[] }) {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState(shares);

  const active = items.filter(shareIsActive).length;
  const views = items.reduce((sum, share) => sum + (share.views ?? 0), 0);

  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(shareUrl(token, window.location.origin));
      toast('链接已复制');
    } catch {
      toast('复制失败，请手动选择', 'error');
    }
  }

  async function revoke(id: number) {
    try {
      const response = await fetch(`/api/shares/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      setItems((current) =>
        current.map((share) =>
          share.id === id ? { ...share, revoked_at: new Date().toISOString().slice(0, 19).replace('T', ' ') } : share,
        ),
      );
      toast('分享已撤销并留档');
      router.refresh();
    } catch {
      toast('撤销失败，请重试', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-ink-950">
            <Archive className="h-6 w-6 text-sun-600" /> 分享记录存档
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            所有创建过的匿名分享链接都会永久留档，包括已过期和已撤销的记录。
          </p>
        </div>
        <Link href="/documents" className="btn-ghost">
          <Link2 className="h-4 w-4" /> 去创建分享
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Archive className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-extrabold text-ink-950">{items.length}</p>
            <p className="text-xs text-slate-500">累计分享记录</p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-extrabold text-ink-950">{active}</p>
            <p className="text-xs text-slate-500">当前有效链接</p>
          </div>
        </div>
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sun-50 text-sun-600">
            <Eye className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-extrabold text-ink-950">{views}</p>
            <p className="text-xs text-slate-500">累计匿名访问</p>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-slate-50/70">
              <tr className="text-[0.6875rem] uppercase tracking-wider text-slate-400">
                <th className="px-5 py-3.5 font-semibold">文档</th>
                <th className="px-4 py-3.5 font-semibold">备注</th>
                <th className="px-4 py-3.5 font-semibold">分享链接</th>
                <th className="px-4 py-3.5 font-semibold">创建 / 到期</th>
                <th className="px-4 py-3.5 font-semibold">访问</th>
                <th className="px-4 py-3.5 font-semibold">状态</th>
                <th className="px-5 py-3.5 text-right font-semibold">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {items.map((share) => {
                const isActive = shareIsActive(share);
                return (
                  <tr key={share.id} className="text-xs transition hover:bg-slate-50/60">
                    <td className="px-5 py-4">
                      <Link
                        href={`/documents/${share.document_id}`}
                        className="font-semibold text-ink-900 hover:text-sun-600"
                      >
                        {share.title}
                      </Link>
                    </td>
                    <td className="px-4 py-4 text-slate-500">{share.note || '—'}</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          onClick={() => void copy(share.token)}
                          className="flex items-center gap-1.5 font-mono text-[0.6875rem] text-sky-700 hover:underline"
                          title="复制链接"
                        >
                          {share.token.slice(0, 14)}… <Copy className="h-3 w-3" />
                        </button>
                        <ShareQrButton shareId={share.id} token={share.token} />
                      </div>
                    </td>
                    <td className="px-4 py-4 text-slate-500">
                      <p>{formatDateTime(share.created_at)}</p>
                      <p className="mt-0.5 text-[0.625rem] text-slate-400">
                        {share.expires_at ? `到期 ${formatDateTime(share.expires_at)}` : '永久有效'}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="flex items-center gap-1 text-slate-700">
                        <Eye className="h-3.5 w-3.5" /> {share.views ?? 0}
                      </p>
                      {share.last_viewed_at && (
                        <p className="mt-0.5 text-[0.625rem] text-slate-400">
                          最近 {formatDateTime(share.last_viewed_at)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`chip ${isActive ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-500 ring-slate-200'}`}>
                        {isActive ? '有效' : share.revoked_at ? '已撤销' : '已过期'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {isActive ? (
                        <button onClick={() => void revoke(share.id)} className="font-semibold text-rose-500 hover:text-rose-700">
                          撤销
                        </button>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!items.length && (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center text-slate-400">
                    <span className="text-4xl">🔗</span>
                    <p className="mt-4 text-sm">还没有分享记录。打开任意文档，点击「分享与权限」创建链接。</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
