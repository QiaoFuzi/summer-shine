import { ShareArchive } from '@/components/ShareArchive';
import { requireActiveUser } from '@/lib/access';
import { listSharesByOwner } from '@/lib/data';

export default async function SharesPage() {
  const user = await requireActiveUser();
  return <ShareArchive shares={listSharesByOwner(user.id)} />;
}
