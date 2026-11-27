import { notFound, redirect } from 'next/navigation';
import { DocumentEditor } from '@/components/DocumentEditor';
import { requireActiveUser } from '@/lib/access';
import { getDoc } from '@/lib/data';
import { canEditDocContent, docIsLocked, getDocAccessContext } from '@/lib/doc-access';
import { isOwner } from '@/lib/permissions';

export default async function EditDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  const id = Number((await params).id);
  const doc = getDoc(id);
  if (!doc) notFound();

  const access = getDocAccessContext(doc, user);
  if (docIsLocked(access)) redirect(`/documents/${id}`);
  if (!canEditDocContent(access, user)) notFound();

  return <DocumentEditor doc={doc} canManage={isOwner(doc, user)} />;
}
