import { notFound } from 'next/navigation';
import { DocumentSettings } from '@/components/DocumentSettings';
import { requireActiveUser } from '@/lib/access';
import {
  getDoc,
  listCirclesForUser,
  listEditableCollections,
  listSharesForDoc,
} from '@/lib/data';
import { isOwner } from '@/lib/permissions';

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  const id = Number((await params).id);
  const doc = getDoc(id);
  if (!doc || !isOwner(doc, user)) notFound();

  return (
    <DocumentSettings
      doc={doc}
      circles={listCirclesForUser(user.id)}
      collections={listEditableCollections(user.id)}
      initialShares={listSharesForDoc(doc.id)}
    />
  );
}
