import { NewDocumentForm } from '@/components/NewDocumentForm';
import { requireActiveUser } from '@/lib/access';
import { listCirclesForUser, listEditableCollections } from '@/lib/data';

export default async function NewDocumentPage({
  searchParams,
}: {
  searchParams: Promise<{ collection?: string }>;
}) {
  const user = await requireActiveUser();
  const { collection } = await searchParams;
  const collections = listEditableCollections(user.id);
  const requested = Number(collection);
  const preselected = collections.some((item) => item.id === requested) ? requested : null;

  return (
    <NewDocumentForm
      circles={listCirclesForUser(user.id)}
      collections={collections}
      preselectedCollectionId={preselected}
    />
  );
}
