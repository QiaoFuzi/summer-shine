'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Download, ShieldCheck, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { useToast } from './ToastProvider';
import { VISIBILITIES, VISIBILITY_ORDER } from '@/lib/permissions';
import type { CircleWithMeta, CollectionWithMeta } from '@/lib/data';
import type { Visibility } from '@/lib/types';

const ICONS = ['📚', '🧰', '📖', '🗂️', '📦', '🧠', '📝', '✨'];

export function CollectionSettings({
  collection,
  circles,
  docCount,
}: {
  collection: CollectionWithMeta;
  circles: CircleWithMeta[];
  docCount: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState(collection.title);
  const [description, setDescription] = useState(collection.description);
  const [icon, setIcon] = useState(collection.icon);
  const [visibility, setVisibility] = useState<Visibility>(collection.visibility);
  const [circleId, setCircleId] = useState(
    collection.circle_id ? String(collection.circle_id) : '',
  );
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const needsCircle = visibility.startsWith('circle');

  async function save() {
    if (title.trim().length < 2) {
      toast('名称至少 2 个字', 'error');
      return;
    }
    if (needsCircle && !circleId) {
      toast('请选择一个圈子', 'error');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/collections/${collection.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          icon,
          visibility,
          circle_id: circleId ? Number(circleId) : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '保存失败');
      toast('文档集设置已更新');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setDeleting(true);
    try {
      const response = await fetch(`/api/collections/${collection.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      toast('文档集已删除，其中的文档会保留在文档库中');
      router.push('/collections');
      router.refresh();
    } catch {
      toast('删除失败，请重试', 'error');
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href={`/collections/${collection.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-sun-600">
        <ArrowLeft className="h-3.5 w-3.5" /> 返回文档集
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink-950">文档集设置</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          「{collection.title}」· 共 {docCount} 篇文档 · 只有你可以调整这些设置
        </p>
      </div>

      <section className="card space-y-6 p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-sun-600" />
          <h2 className="section-title text-base">基本信息</h2>
        </div>
        <div>
          <label className="label" htmlFor="collection-title">名称</label>
          <input
            id="collection-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={80}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="collection-description">简介</label>
          <textarea
            id="collection-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            maxLength={300}
            className="input resize-none"
          />
        </div>
        <div>
          <p className="label">图标</p>
          <div className="flex flex-wrap gap-2">
            {ICONS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => setIcon(emoji)}
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl transition ${
                  icon === emoji ? 'bg-sun-100 ring-2 ring-sun-400' : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="label">可见范围（与文档一致）</p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {VISIBILITY_ORDER.map((value) => {
              const item = VISIBILITIES[value];
              const active = visibility === value;
              return (
                <button
                  key={value}
                  onClick={() => setVisibility(value)}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                    active ? 'border-sun-400 bg-sun-50/70 ring-2 ring-sun-100' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-lg">{item.icon}</span>
                  <span>
                    <span className={`block text-sm font-bold ${active ? 'text-sun-800' : 'text-ink-900'}`}>
                      {item.label}
                    </span>
                    <span className="mt-0.5 block text-[0.6875rem] leading-5 text-slate-500">
                      {item.description}
                    </span>
                    {active && <Check className="mt-1 h-3.5 w-3.5 text-sun-600" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        {needsCircle && (
          <div>
            <label className="label" htmlFor="collection-circle">关联圈子</label>
            <select
              id="collection-circle"
              value={circleId}
              onChange={(event) => setCircleId(event.target.value)}
              className="input"
            >
              <option value="">请选择圈子</option>
              {circles.map((circle) => (
                <option key={circle.id} value={circle.id}>{circle.name}</option>
              ))}
            </select>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
          <button onClick={() => void save()} disabled={saving} className="btn-primary">
            {saving ? '保存中…' : '保存设置'}
          </button>
          <a href={`/api/export/collection/${collection.id}`} className="btn-ghost">
            <Download className="h-4 w-4" /> 导出整集 PDF
          </a>
        </div>
      </section>

      <section className="rounded-2xl border border-rose-100 bg-rose-50/40 p-6">
        <h2 className="flex items-center gap-2 text-sm font-bold text-rose-700">
          <Trash2 className="h-4 w-4" /> 危险操作
        </h2>
        <p className="mt-2 text-xs leading-5 text-rose-800/70">
          删除文档集不会删除其中的文档，它们会回到「未归入文档集」状态。
        </p>
        <button onClick={() => setDeleteOpen(true)} className="btn-danger mt-4 py-2">
          删除这个文档集
        </button>
      </section>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="确认删除文档集？"
        description="其中的文档会保留，但文档集设置的权限规则将不再生效。"
      >
        <div className="flex gap-3">
          <button onClick={() => setDeleteOpen(false)} className="btn-ghost flex-1">取消</button>
          <button
            onClick={() => void remove()}
            disabled={deleting}
            className="btn-primary flex-1 bg-rose-600 hover:bg-rose-700"
          >
            {deleting ? '删除中…' : '确认删除'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
