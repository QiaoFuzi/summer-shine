'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { History, Loader2, RotateCcw } from 'lucide-react';
import { MarkdownView } from './MarkdownView';
import { Modal } from './Modal';
import { useToast } from './ToastProvider';
import { formatDateTime } from '@/lib/utils';
import type { DocVersion } from '@/lib/types';

export function VersionHistory({
  docId,
  label = '版本历史',
  className = 'btn-ghost py-2',
  reloadOnRestore = false,
}: {
  docId: number;
  label?: string;
  className?: string;
  reloadOnRestore?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<DocVersion[]>([]);
  const [preview, setPreview] = useState<DocVersion | null>(null);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/documents/${docId}/versions`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? '加载失败');
        if (!cancelled) setVersions(data.versions as DocVersion[]);
      })
      .catch((error: unknown) => {
        if (!cancelled) toast(error instanceof Error ? error.message : '加载失败', 'error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [docId, open, toast]);

  async function restore(version: DocVersion) {
    if (!window.confirm(`确定恢复到「${version.title}」（${formatDateTime(version.created_at)}）吗？当前内容也会保存为一个版本。`)) {
      return;
    }
    setRestoring(true);
    try {
      const response = await fetch(`/api/documents/${docId}/versions/${version.id}`, {
        method: 'POST',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '恢复失败');
      toast('已恢复该版本');
      setOpen(false);
      setPreview(null);
      if (reloadOnRestore) window.location.reload();
      else router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '恢复失败', 'error');
    } finally {
      setRestoring(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <History className="h-4 w-4" /> {label}
      </button>

      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
          setPreview(null);
        }}
        title="文档版本历史"
        description="每次修改正文、标题或图标都会自动保存快照，最多保留最近 50 个版本。"
        width="max-w-4xl"
      >
        {loading ? (
          <p className="flex items-center gap-2 py-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> 正在加载版本…
          </p>
        ) : versions.length ? (
          <div className="grid gap-5 md:grid-cols-[230px_minmax(0,1fr)]">
            <div className="thin-scroll max-h-[55vh] space-y-1.5 overflow-y-auto pr-1">
              {versions.map((version, index) => (
                <button
                  key={version.id}
                  type="button"
                  onClick={() => setPreview(version)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    preview?.id === version.id
                      ? 'border-sun-300 bg-sun-50/70 ring-2 ring-sun-100'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink-900">
                      版本 {versions.length - index}
                    </span>
                    <span className="text-[0.625rem] text-slate-400">
                      {formatDateTime(version.created_at)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                    {version.icon} {version.title}
                  </p>
                  <p className="mt-0.5 truncate text-[0.625rem] text-slate-400">
                    {version.saved_by_name || '未知用户'} ·{' '}
                    {version.content.replace(/\s+/g, ' ').slice(0, 42) || '空文档'}
                  </p>
                </button>
              ))}
            </div>

            <div className="min-w-0">
              {preview ? (
                <>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-ink-950">
                        {preview.icon} {preview.title}
                      </h3>
                      <p className="mt-0.5 text-[0.6875rem] text-slate-400">
                        {formatDateTime(preview.created_at)} · {preview.saved_by_name || '未知用户'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => void restore(preview)}
                      className="btn-primary py-1.5 text-xs"
                    >
                      {restoring ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      恢复此版本
                    </button>
                  </div>
                  <div className="thin-scroll max-h-[50vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-5">
                    {preview.content.trim() ? (
                      <MarkdownView content={preview.content} />
                    ) : (
                      <p className="text-sm text-slate-400">这个版本没有正文内容。</p>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex h-full min-h-[240px] items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
                  选择左侧版本查看预览
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="py-12 text-center">
            <span className="text-4xl">🕰️</span>
            <p className="mt-4 text-sm font-semibold text-ink-900">还没有历史版本</p>
            <p className="mt-1 text-xs text-slate-500">编辑并保存文档后，会自动生成版本快照。</p>
          </div>
        )}
      </Modal>
    </>
  );
}
