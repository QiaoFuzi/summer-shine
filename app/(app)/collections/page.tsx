import { CollectionList } from '@/components/CollectionList';
import { requireActiveUser } from '@/lib/access';
import { listAccessibleCollections, listCirclesForUser } from '@/lib/data';

export default async function CollectionsPage() {
  const user = await requireActiveUser();
  return (
    <CollectionList
      collections={listAccessibleCollections(user.id)}
      circles={listCirclesForUser(user.id)}
    />
  );
}
