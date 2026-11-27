import { notFound } from 'next/navigation';
import { CollectionSettings } from '@/components/CollectionSettings';
import { requireActiveUser } from '@/lib/access';
import { getCollection, listCirclesForUser, listDocsInCollection } from '@/lib/data';

export default async function CollectionSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  const id = Number((await params).id);
  const collection = getCollection(id);
  if (!collection || collection.owner_id !== user.id) notFound();
  const docCount = listDocsInCollection(id, user.id).length;

  return (
    <CollectionSettings
      collection={{
        ...collection,
        owner_name: user.name,
        circle_name: null,
        doc_count: docCount,
      }}
      circles={listCirclesForUser(user.id)}
      docCount={docCount}
    />
  );
}
