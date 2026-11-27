'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  Link2,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { DocLockButton } from './DocLockButton';
import { Modal } from './Modal';
import { ShareQrButton } from './ShareQrButton';
import { useToast } from './ToastProvider';
import { VISIBILITIES, VISIBILITY_ORDER } from '@/lib/permissions';
import { formatDateTime, shareIsActive, shareUrl } from '@/lib/utils';
import type { CircleWithMeta, CollectionWithMeta } from '@/lib/data';
import type { Doc, Share, Visibility } from '@/lib/types';

export function DocumentSettings({
  doc,
  circles,
  collections,
  initialShares,
}: {
  doc: Doc;
  circles: CircleWithMeta[];
  collections: CollectionWithMeta[];
  initialShares: Share[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [visibility, setVisibility] = useState<Visibility>(doc.visibility);
  const [circleId, setCircleId] = useState(doc.circle_id ? String(doc.circle_id) : '');
  const [collectionId, setCollectionId] = useState(
    doc.collection_id ? String(doc.collection_id) : '',
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [shares, setShares] = useState(initialShares);
  const [shareOpen, setShareOpen] = useState(false);
  const [expiry, setExpiry] = useState('0');
  const [note, setNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [newUrl, setNewUrl] = useState('');
  const [newShareId, setNewShareId] = useState<number | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const needsCircle = visibility.startsWith('circle');

  async function saveSettings() {
    setSavingSettings(true);
    try {
      const response = await fetch(`/api/documents/${doc.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visibility,
          circle_id: circleId ? Number(circleId) : null,
          collection_id: collectionId ? Number(collectionId) : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '保存失败');
      toast('权限设置已更新');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '保存失败', 'error');
    } finally {
      setSavingSettings(false);
    }
  }

  async function createShare() {
    setCreating(true);
    setNewUrl('');
    setNewShareId(null);
    try {
      const response = await fetch(`/api/documents/${doc.id}/shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expires_in_days: Number(expiry) || null,
          note,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '创建失败');
      setNewUrl(data.url);
      setNewShareId(data.id);
      setShares((current) => [
        {
          id: data.id,
          token: data.token,
          document_id: doc.id,
          created_by: doc.owner_id,
          created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
          expires_at: null,
          revoked_at: null,
          note,
          title: doc.title,
          views: 0,
          last_viewed_at: null,
        },
        ...current,
      ]);
      setNote('');
      toast('分享链接已创建，记录已存档');
    } catch (error) {
      toast(error instanceof Error ? error.message : '创建失败', 'error');
    } finally {
      setCreating(false);
    }
  }

  async function revokeShare(id: number) {
    try {
      const response = await fetch(`/api/shares/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      setShares((current) =>
        current.map((share) =>
          share.id === id ? { ...share, revoked_at: new Date().toISOString().slice(0, 19).replace('T', ' ') } : share,
        ),
      );
      toast('分享链接已撤销');
    } catch {
      toast('撤销失败，请重试', 'error');
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast('链接已复制到剪贴板');
    } catch {
      toast('复制失败，请手动选择链接', 'error');
    }
  }

  async function deleteDocument() {
    setDeleting(true);
    try {
      const response = await fetch(`/api/documents/${doc.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      toast('文档已删除');
      router.push('/documents');
      router.refresh();
    } catch {
      toast('删除失败，请重试', 'error');
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href={`/documents/${doc.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-sun-600">
        <ArrowLeft className="h-3.5 w-3.5" /> 返回文档
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink-950">权限与分享设置</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          「{doc.title}」· 只有你可以调整这些设置
        </p>
      </div>

      <section className="card p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-sun-600" />
          <h2 className="section-title text-base">可见范围</h2>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">选择谁可以阅读和编辑这份文档。</p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {VISIBILITY_ORDER.map((value) => {
            const item = VISIBILITIES[value];
            const active = visibility === value;
            return (
              <button
                key={value}
                onClick={() => setVisibility(value)}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-sun-400 bg-sun-50/70 ring-2 ring-sun-100'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className={`text-sm font-bold ${active ? 'text-sun-800' : 'text-ink-900'}`}>
                      {item.label}
                    </span>
                    {active && <Check className="h-4 w-4 shrink-0 text-sun-600" />}
                  </span>
                  <span className="mt-1 block text-[0.6875rem] leading-5 text-slate-500">
                    {item.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {needsCircle && (
          <div className="mt-5 rounded-xl border border-violet-100 bg-violet-50/50 p-4">
            <label className="label" htmlFor="circle-select">
              关联圈子
            </label>
            <select
              id="circle-select"
              value={circleId}
              onChange={(event) => setCircleId(event.target.value)}
              className="input"
            >
              <option value="">请选择一个你所在的圈子</option>
              {circles.map((circle) => (
                <option key={circle.id} value={circle.id}>
                  {circle.name}
                </option>
              ))}
            </select>
            <p className="mt-2 text-[0.6875rem] text-violet-700/70">
              只有该圈子的成员才能按上面的规则访问；未关联圈子时圈内规则不生效。
            </p>
          </div>
        )}

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <label className="label" htmlFor="doc-collection">归入文档集（可选）</label>
          <select
            id="doc-collection"
            value={collectionId}
            onChange={(event) => setCollectionId(event.target.value)}
            className="input"
          >
            <option value="">不归入任何文档集</option>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.icon} {collection.title}
              </option>
            ))}
          </select>
          <p className="mt-2 text-[0.6875rem] leading-5 text-slate-500">
            文档集自身的可见范围会与本篇文档的可见范围共同决定访问权限。
          </p>
        </div>

        <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-5">
          <button
            onClick={() => void saveSettings()}
            disabled={savingSettings || Boolean(doc.is_locked)}
            className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingSettings ? '保存中…' : '保存权限设置'}
          </button>
          {!doc.is_locked && (
            <Link href={`/documents/${doc.id}/edit`} className="btn-ghost">继续编辑内容</Link>
          )}
        </div>
      </section>

      <section className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-ink-950">
              <LockKeyhole className="h-5 w-5 text-amber-600" /> 文档锁定
            </h2>
            <p className="mt-1.5 max-w-xl text-xs leading-5 text-slate-500">
              锁定后任何人都无法编辑本篇文档（包括所有者和系统管理员），也无法恢复版本或调整权限。解锁后恢复原有权限规则。
            </p>
            {Boolean(doc.is_locked) && (
              <p className="mt-2 text-xs font-semibold text-amber-700">
                当前状态：已锁定{doc.locked_at ? ` · ${formatDateTime(doc.locked_at)}` : ''}
              </p>
            )}
          </div>
          <DocLockButton docId={doc.id} isLocked={Boolean(doc.is_locked)} canLock />
        </div>
      </section>

      <section className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-ink-950">
              <Link2 className="h-5 w-5 text-sun-600" /> 匿名分享链接
            </h2>
            <p className="mt-1.5 text-xs text-slate-500">
              外部无需登录即可查看，每次访问都会记入存档（共 {shares.length} 条记录）。
            </p>
          </div>
          <button onClick={() => { setShareOpen(true); setNewUrl(''); }} className="btn-primary py-2">
            <Plus className="h-4 w-4" /> 创建分享
          </button>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-[0.6875rem] uppercase tracking-wider text-slate-400">
                <th className="pb-3 font-semibold">链接</th>
                <th className="pb-3 font-semibold">备注</th>
                <th className="pb-3 font-semibold">创建时间</th>
                <th className="pb-3 font-semibold">访问</th>
                <th className="pb-3 font-semibold">状态</th>
                <th className="pb-3 text-right font-semibold">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {shares.map((share) => {
                const active = shareIsActive(share);
                return (
                  <tr key={share.id} className="text-xs">
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          onClick={() => copy(shareUrl(share.token, window.location.origin))}
                          className="flex items-center gap-1.5 font-mono text-[0.6875rem] text-sky-700 hover:underline"
                          title="复制链接"
                        >
                          /share/{share.token.slice(0, 12)}… <Copy className="h-3 w-3" />
                        </button>
                        <ShareQrButton shareId={share.id} token={share.token} />
                      </div>
                    </td>
                    <td className="py-3 text-slate-500">{share.note || '—'}</td>
                    <td className="py-3 text-slate-500">{formatDateTime(share.created_at)}</td>
                    <td className="py-3">
                      <span className="flex items-center gap-1 text-slate-600">
                        <Eye className="h-3.5 w-3.5" /> {share.views ?? 0}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className={`chip ${active ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-500 ring-slate-200'}`}>
                        {active ? '有效' : share.revoked_at ? '已撤销' : '已过期'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {active && (
                        <button
                          onClick={() => void revokeShare(share.id)}
                          className="text-rose-500 transition hover:text-rose-700"
                        >
                          撤销
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!shares.length && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    还没有分享记录，点击右上角创建第一条。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-rose-100 bg-rose-50/40 p-6">
        <h2 className="flex items-center gap-2 text-sm font-bold text-rose-700">
          <Trash2 className="h-4 w-4" /> 危险操作
        </h2>
        <p className="mt-2 text-xs text-rose-800/70">
          删除文档会同时移除它的所有分享链接与访问记录，且无法恢复。
        </p>
        <button onClick={() => setDeleteOpen(true)} className="btn-danger mt-4 py-2">
          删除这篇文档
        </button>
      </section>

      <Modal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="创建匿名分享链接"
        description="任何拿到链接的人都能阅读这篇文档，无需登录。"
      >
        {newUrl ? (
          <div className="space-y-4">
            <p className="text-sm font-semibold text-emerald-700">链接已创建并存档 ✓</p>
            {newShareId && (
              <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/shares/${newShareId}/qr`}
                  alt="分享链接二维码"
                  className="h-44 w-44"
                  width={220}
                  height={220}
                />
              </div>
            )}
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-2 ring-1 ring-slate-200">
              <input readOnly value={newUrl} className="min-w-0 flex-1 bg-transparent px-2 font-mono text-[0.6875rem] text-ink-800 outline-none" />
              <button onClick={() => void copy(newUrl)} className="btn-primary py-1.5 text-xs">
                <Copy className="h-3.5 w-3.5" /> 复制
              </button>
            </div>
            <button onClick={() => setShareOpen(false)} className="btn-ghost w-full">完成</button>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <label className="label" htmlFor="expiry">有效期</label>
              <select id="expiry" value={expiry} onChange={(event) => setExpiry(event.target.value)} className="input">
                <option value="0">永久有效（可随时撤销）</option>
                <option value="7">7 天后过期</option>
                <option value="30">30 天后过期</option>
                <option value="90">90 天后过期</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="note">备注（可选）</label>
              <input
                id="note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="例如：发给客户的方案预览"
                className="input"
                maxLength={120}
              />
            </div>
            <button onClick={() => void createShare()} disabled={creating} className="btn-primary w-full">
              {creating ? '创建中…' : <><Link2 className="h-4 w-4" /> 生成分享链接</>}
            </button>
          </div>
        )}
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="确认删除文档？"
        description="此操作不可撤销，分享记录与访问日志也会被清理。"
      >
        <div className="flex gap-3">
          <button onClick={() => setDeleteOpen(false)} className="btn-ghost flex-1">取消</button>
          <button onClick={() => void deleteDocument()} disabled={deleting} className="btn-primary flex-1 bg-rose-600 hover:bg-rose-700">
            {deleting ? '删除中…' : '确认删除'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
