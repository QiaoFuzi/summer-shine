import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse, isSystemAdmin } from '@/lib/access';
import { listUsersForAdmin } from '@/lib/data';

export async function GET() {
  const user = await getCurrentUser();
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;
  if (!isSystemAdmin(user)) {
    return Response.json({ error: '你没有系统管理员权限' }, { status: 403 });
  }
  return Response.json({ users: listUsersForAdmin() });
}
