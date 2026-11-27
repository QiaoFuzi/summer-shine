'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LockKeyhole, LockOpen } from 'lucide-react';
import { useToast } from './ToastProvider';

export function DocLockButton({
  docId,
  isLocked,
  canLock,
  className = 'btn-ghost py-2',
}: {
  docId: number;
  isLocked: boolean;
  canLock: boolean;
  className?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  if (!canLock) {
    return isLocked ? (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
        <LockKeyhole className="h-3.5 w-3.5" /> 已锁定
      </span>
    ) : null;
  }

  async function toggle() {
    setSaving(true);
    try {
      const response = await fetch(`/api/documents/${docId}/lock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locked: !isLocked }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '操作失败');
      toast(isLocked ? '文档已解锁，可以编辑了' : '文档已锁定，任何人都无法编辑');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '操作失败', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={saving}
      className={`${className} ${isLocked ? '!border-amber-200 !bg-amber-500 !text-white hover:!bg-amber-600' : ''}`}
      title={isLocked ? '解锁后所有人可按权限编辑' : '锁定后任何人都不能编辑'}
    >
      {saving ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isLocked ? (
        <LockOpen className="h-4 w-4" />
      ) : (
        <LockKeyhole className="h-4 w-4" />
      )}
      {isLocked ? '解锁文档' : '锁定文档'}
    </button>
  );
}
