import { AdminUserList } from '@/components/AdminUserList';
import { requireSystemAdmin } from '@/lib/access';
import { listUsersForAdmin } from '@/lib/data';

export default async function AdminUsersPage() {
  const admin = await requireSystemAdmin();
  return <AdminUserList users={listUsersForAdmin()} currentUserId={admin.id} />;
}
