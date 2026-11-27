'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useToast } from './ToastProvider';

export function LeaveCircleButton({
  circleId,
  circleName,
}: {
  circleId: number;
  circleName: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function leave() {
    if (!window.confirm(`确定退出「${circleName}」吗？退出后无需审批即可重新申请加入。`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/circles/${circleId}/leave`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '退出失败');
      toast('已退出圈子');
      router.push('/circles');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '退出失败', 'error');
      setBusy(false);
    }
  }

  return (
    <button onClick={() => void leave()} disabled={busy} className="btn-ghost py-2">
      <LogOut className="h-3.5 w-3.5" /> {busy ? '退出中…' : '退出圈子'}
    </button>
  );
}
