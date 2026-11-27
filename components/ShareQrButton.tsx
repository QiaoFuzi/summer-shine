'use client';

import { useState } from 'react';
import { Copy, QrCode } from 'lucide-react';
import { Modal } from './Modal';
import { useToast } from './ToastProvider';
import { sharePath, shareUrl } from '@/lib/utils';

export function ShareQrButton({
  shareId,
  token,
  label = '二维码',
  className = 'font-semibold text-sky-700 transition hover:text-sky-900',
}: {
  shareId: number;
  token: string;
  label?: string;
  className?: string;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl(token, window.location.origin));
      toast('链接已复制');
    } catch {
      toast('复制失败，请手动选择', 'error');
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} title="查看分享二维码">
        <span className="inline-flex items-center gap-1">
          <QrCode className="h-3.5 w-3.5" /> {label}
        </span>
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="分享链接二维码"
        description="扫码即可打开这条匿名分享链接。"
        width="max-w-sm"
      >
        <div className="flex flex-col items-center gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/shares/${shareId}/qr`}
              alt="分享链接二维码"
              className="h-52 w-52"
              width={220}
              height={220}
            />
          </div>
          <p className="w-full break-all rounded-xl bg-slate-50 p-3 text-center font-mono text-[0.6875rem] text-slate-600">
            {sharePath(token)}
          </p>
          <button type="button" onClick={() => void copy()} className="btn-primary w-full py-2">
            <Copy className="h-4 w-4" /> 复制分享链接
          </button>
        </div>
      </Modal>
    </>
  );
}
