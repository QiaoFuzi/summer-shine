'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, LibraryBig, Plus } from 'lucide-react';
import { Modal } from './Modal';
import { useToast } from './ToastProvider';
import { VisibilityBadge } from './VisibilityBadge';
import { VISIBILITIES, VISIBILITY_ORDER } from '@/lib/permissions';
import type { CircleWithMeta, CollectionWithMeta } from '@/lib/data';
import type { Visibility } from '@/lib/types';

const ICONS = ['📚', '🧰', '📖', '🗂️', '📦', '🧠', '📝', '✨'];

export function CollectionList({
  collections,
  circles,
}: {
  collections: CollectionWithMeta[];
  circles: CircleWithMeta[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('📚');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [circleId, setCircleId] = useState(circles[0] ? String(circles[0].id) : '');
  const [loading, setLoading] = useState(false);

  const needsCircle = visibility.startsWith('circle');

  async function create() {
    if (title.trim().length < 2) {
      toast('名称至少 2 个字', 'error');
      return;
    }
    if (needsCircle && !circleId) {
      toast('请选择一个圈子', 'error');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/collections', {
        method: 'POST',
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
      if (!response.ok) throw new Error(data.error ?? '创建失败');
      toast('文档集已创建');
      setOpen(false);
      setTitle('');
      setDescription('');
      router.push(`/collections/${data.id}`);
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '创建失败', 'error');
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-ink-950">
            <LibraryBig className="h-6 w-6 text-sun-600" /> 文档集
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            把相关文档装订成册，按同一套权限协作，并一键导出 PDF。
          </p>
        </div>
        <button onClick={() => setOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> 新建文档集
        </button>
      </div>

      {collections.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {collections.map((collection) => (
            <Link
              key={collection.id}
              href={`/collections/${collection.id}`}
              className="card group p-5 transition-all hover:-translate-y-0.5 hover:border-sun-200 hover:shadow-lg"
            >
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sun-50 to-amber-100 text-xl">
                  {collection.icon}
                </span>
                <VisibilityBadge value={collection.visibility} showIcon={false} />
              </div>
              <h2 className="mt-4 line-clamp-1 text-base font-bold text-ink-950 group-hover:text-sun-700">
                {collection.title}
              </h2>
              <p className="mt-1.5 line-clamp-2 min-h-[40px] text-xs leading-5 text-slate-500">
                {collection.description || '这个文档集还没有简介。'}
              </p>
              <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-3.5 text-[0.6875rem] text-slate-500">
                <span>{collection.doc_count} 篇文档</span>
                {collection.circle_name && <span className="text-violet-600">#{collection.circle_name}</span>}
                <span className="ml-auto">{collection.owner_name}</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:text-sun-500" />
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card flex flex-col items-center justify-center px-6 py-20 text-center">
          <span className="text-5xl">📚</span>
          <p className="mt-5 font-semibold text-ink-900">还没有文档集</p>
          <p className="mt-1 text-sm text-slate-500">把相关文档装进同一册，方便查阅与导出。</p>
          <button onClick={() => setOpen(true)} className="btn-primary mt-6">
            <Plus className="h-4 w-4" /> 新建文档集
          </button>
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="新建文档集"
        description="文档集拥有和文档相同的五档可见范围，并会同时约束其中的文档。"
      >
        <div className="space-y-5">
          <div>
            <label className="label" htmlFor="collection-title">名称</label>
            <input
              id="collection-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="例如：产品设计文档集"
              maxLength={80}
              className="input"
              autoFocus
            />
          </div>
          <div>
            <p className="label">图标</p>
            <div className="flex flex-wrap gap-2">
              {ICONS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => setIcon(emoji)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg text-lg transition ${
                    icon === emoji ? 'bg-sun-100 ring-2 ring-sun-400' : 'bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="collection-desc">简介（可选）</label>
            <textarea
              id="collection-desc"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              maxLength={300}
              className="input resize-none"
            />
          </div>
          <div>
            <p className="label">可见范围</p>
            <div className="grid grid-cols-2 gap-2">
              {VISIBILITY_ORDER.map((value) => (
                <button
                  key={value}
                  onClick={() => setVisibility(value)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    visibility === value
                      ? 'border-sun-400 bg-sun-50/70 text-sun-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>{VISIBILITIES[value].icon}</span>
                  {VISIBILITIES[value].short}
                </button>
              ))}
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
          <button onClick={() => void create()} disabled={loading} className="btn-primary w-full">
            {loading ? '创建中…' : '创建文档集'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
