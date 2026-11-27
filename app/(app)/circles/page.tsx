import { CircleList } from '@/components/CircleList';
import { requireActiveUser } from '@/lib/access';
import { listCirclesForUser, listDiscoverCircles, listMyJoinRequests } from '@/lib/data';

export default async function CirclesPage() {
  const user = await requireActiveUser();
  return (
    <CircleList
      circles={listCirclesForUser(user.id)}
      discover={listDiscoverCircles(user.id)}
      requests={listMyJoinRequests(user.id)}
    />
  );
}
