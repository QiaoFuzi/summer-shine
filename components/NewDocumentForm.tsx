'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FilePlus2, Sparkles } from 'lucide-react';
import { useToast } from './ToastProvider';
import { VISIBILITIES, VISIBILITY_ORDER } from '@/lib/permissions';
import type { CircleWithMeta, CollectionWithMeta } from '@/lib/data';
import type { Visibility } from '@/lib/types';

const ICONS = ['📄', '📝', '👋', '🎨', '📚', '🔒', '🌱', '💡', '🚀', '🧩', '📌', '✨'];

export function NewDocumentForm({
  circles,
  collections,
  preselectedCollectionId = null,
}: {
  circles: CircleWithMeta[];
  collections: CollectionWithMeta[];
  preselectedCollectionId?: number | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState('📄');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [circleId, setCircleId] = useState(circles[0] ? String(circles[0].id) : '');
  const [collectionId, setCollectionId] = useState(
    preselectedCollectionId ? String(preselectedCollectionId) : '',
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const needsCircle = visibility.startsWith('circle');

  /** Inherit the collection's permission as a sensible default. */
  function applyCollection(value: string) {
    setCollectionId(value);
    const selected = collections.find((item) => String(item.id) === value);
    if (!selected) return;
    setVisibility((current) => (current === 'private' ? selected.visibility : current));
    if (selected.circle_id) setCircleId(String(selected.circle_id));
  }

  useEffect(() => {
    if (preselectedCollectionId) applyCollection(String(preselectedCollectionId));
    // Only run once for the initial query parameter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedCollectionId]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('请先填写文档标题');
      return;
    }
    if (needsCircle && !circleId) {
      setError('圈内可见的文档需要选择圈子');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          icon,
          visibility,
          circle_id: circleId ? Number(circleId) : null,
          collection_id: collectionId ? Number(collectionId) : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '创建失败');
      toast('文档已创建，开始写作吧！');
      router.push(`/documents/${data.id}/edit`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建失败，请重试');
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/documents" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-sun-600">
        <ArrowLeft className="h-3.5 w-3.5" /> 返回文档库
      </Link>

      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-ink-950">
          <FilePlus2 className="h-6 w-6 text-sun-600" /> 新建文档
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">先起个名字，再决定谁可以看到它。</p>
      </div>

      <form onSubmit={submit} className="card space-y-6 p-6 lg:p-8">
        <div>
          <label className="label" htmlFor="title">文档标题</label>
          <input
            id="title"
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：产品需求文档模板"
            maxLength={120}
            className="input !text-base"
          />
        </div>

        <div>
          <p className="label">选择图标</p>
          <div className="flex flex-wrap gap-2">
            {ICONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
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
          <p className="label">可见范围</p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {VISIBILITY_ORDER.map((value) => {
              const item = VISIBILITIES[value];
              const active = visibility === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setVisibility(value)}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                    active ? 'border-sun-400 bg-sun-50/70 ring-2 ring-sun-100' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-lg">{item.icon}</span>
                  <span>
                    <span className={`block text-sm font-bold ${active ? 'text-sun-800' : 'text-ink-900'}`}>
                      {item.label}
                    </span>
                    <span className="mt-0.5 block text-[0.6875rem] text-slate-500">{item.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {needsCircle && (
          <div>
            <label className="label" htmlFor="circle">关联圈子</label>
            <select id="circle" value={circleId} onChange={(event) => setCircleId(event.target.value)} className="input">
              <option value="">请选择圈子</option>
              {circles.map((circle) => (
                <option key={circle.id} value={circle.id}>{circle.name}</option>
              ))}
            </select>
            {!circles.length && (
              <p className="mt-2 text-xs text-amber-600">
                你还没有加入任何圈子，可以先去 <Link href="/circles" className="underline">创建一个</Link>。
              </p>
            )}
          </div>
        )}

        <div>
          <label className="label" htmlFor="collection">归入文档集（可选）</label>
          <select
            id="collection"
            value={collectionId}
            onChange={(event) => applyCollection(event.target.value)}
            className="input"
          >
            <option value="">不归入任何文档集</option>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.icon} {collection.title}
              </option>
            ))}
          </select>
          <p className="mt-2 text-[0.6875rem] leading-5 text-slate-400">
            默认继承文档集的可见范围（仅在你尚未修改时）；文档集与文档自身的权限取更严格者。
          </p>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-2.5 text-sm text-rose-600">
            {error}
          </p>
        )}

        <div className="flex items-center gap-3 border-t border-slate-100 pt-6">
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? '创建中…' : <><Sparkles className="h-4 w-4" /> 创建并开始写作</>}
          </button>
          <Link href="/documents" className="btn-ghost">取消</Link>
        </div>
      </form>
    </div>
  );
}
