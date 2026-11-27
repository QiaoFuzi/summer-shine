'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { useToast } from './ToastProvider';

export function DissolveCircleButton({
  circleId,
  circleName,
}: {
  circleId: number;
  circleName: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);

  async function dissolve() {
    if (confirmation.trim() !== circleName) {
      toast('请输入完整的圈子名称以确认解散', 'error');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/circles/${circleId}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '解散失败');
      toast('圈子已解散，圈内文档已保留');
      router.push('/circles');
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : '解散失败', 'error');
      setBusy(false);
    }
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-ghost py-2 text-rose-600 hover:bg-rose-50">
        <Trash2 className="h-3.5 w-3.5" /> 解散圈子
      </button>
      <Modal
        open={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        title="解散圈子"
        description="成员、入圈申请将被清除；圈内文档和文档集会保留，只是不再关联该圈子。"
      >
        <label className="label" htmlFor="dissolve-confirm">
          请输入「{circleName}」以确认
        </label>
        <input
          id="dissolve-confirm"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          className="input mt-2"
          placeholder={circleName}
          disabled={busy}
        />
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => setOpen(false)} disabled={busy} className="btn-ghost py-2">
            取消
          </button>
          <button
            onClick={() => void dissolve()}
            disabled={busy || confirmation.trim() !== circleName}
            className="btn-primary bg-rose-600 py-2 hover:bg-rose-700"
          >
            {busy ? '解散中…' : '确认解散'}
          </button>
        </div>
      </Modal>
    </>
  );
}
