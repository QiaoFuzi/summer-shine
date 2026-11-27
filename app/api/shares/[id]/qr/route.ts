import QRCode from 'qrcode';
import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import { getShareById } from '@/lib/data';
import { requestOrigin, shareUrl } from '@/lib/utils';

export const runtime = 'nodejs';

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const share = getShareById(Number((await params).id));
  if (!share) return Response.json({ error: '分享记录不存在' }, { status: 404 });
  if (share.created_by !== user.id) {
    return Response.json({ error: '只能查看自己创建的分享二维码' }, { status: 403 });
  }

  const url = shareUrl(share.token, requestOrigin(request));
  const svg = await QRCode.toString(url, {
    type: 'svg',
    margin: 1,
    width: 220,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
