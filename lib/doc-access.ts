import { getCollection, isCircleMember } from '@/lib/data';
import {
  canEffectivelyEditDoc,
  canEffectivelyEditDocIgnoringLock,
  canEffectivelyViewDoc,
  canLockDoc,
  isDocLocked,
} from '@/lib/permissions';
import type { Collection, Doc, User } from '@/lib/types';

/**
 * A document's effective access depends on its own rule and, when present,
 * its collection's rule. Build that context once per request/page instead of
 * repeating the collection + membership lookups in every caller.
 */
export type DocAccessContext = {
  doc: Doc;
  collection: Collection | null;
  docCircleMember: boolean;
  collectionCircleMember: boolean;
};

export function getDocAccessContext(doc: Doc, user: User): DocAccessContext {
  const collection = doc.collection_id ? getCollection(doc.collection_id) ?? null : null;
  return {
    doc,
    collection,
    docCircleMember: isCircleMember(doc.circle_id, user.id),
    collectionCircleMember: collection ? isCircleMember(collection.circle_id, user.id) : false,
  };
}

export function canViewDoc(context: DocAccessContext, user: User): boolean {
  return canEffectivelyViewDoc(
    context.doc,
    context.collection,
    user,
    context.docCircleMember,
    context.collectionCircleMember,
  );
}

/** Locked documents are frozen for everyone, including their owner. */
export function canEditDocContent(context: DocAccessContext, user: User): boolean {
  return canEffectivelyEditDoc(
    context.doc,
    context.collection,
    user,
    context.docCircleMember,
    context.collectionCircleMember,
  );
}

/** Version history is read-only and stays visible while a document is locked. */
export function canViewDocVersions(context: DocAccessContext, user: User): boolean {
  return canEffectivelyEditDocIgnoringLock(
    context.doc,
    context.collection,
    user,
    context.docCircleMember,
    context.collectionCircleMember,
  );
}

export function canManageDocLock(context: DocAccessContext, user: User): boolean {
  return canLockDoc(context.doc, user);
}

export function docIsLocked(context: DocAccessContext): boolean {
  return isDocLocked(context.doc);
}
