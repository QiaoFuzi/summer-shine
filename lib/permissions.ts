import type { Collection, Doc, User, Visibility } from './types';

export const VISIBILITIES: Record<
  Visibility,
  {
    label: string;
    short: string;
    description: string;
    badge: string;
    icon: string;
  }
> = {
  private: {
    label: '私有 · 仅自己可见',
    short: '私有',
    description: '只有你可以查看和编辑',
    badge: 'bg-slate-100 text-slate-600 ring-slate-200',
    icon: '🔒',
  },
  circle_view: {
    label: '圈内可查看',
    short: '圈内可查看',
    description: '圈子成员可以查看，仅所有者可编辑',
    badge: 'bg-sky-50 text-sky-700 ring-sky-200',
    icon: '👥',
  },
  circle_edit: {
    label: '圈内可编辑',
    short: '圈内可编辑',
    description: '圈子成员可以查看和编辑',
    badge: 'bg-violet-50 text-violet-700 ring-violet-200',
    icon: '✍️',
  },
  site_view: {
    label: '全站可查看',
    short: '全站可查看',
    description: '所有登录用户都可以查看，仅所有者可编辑',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    icon: '🌍',
  },
  site_edit: {
    label: '全站可编辑',
    short: '全站可编辑',
    description: '所有登录用户都可以查看和编辑',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    icon: '🌱',
  },
};

export const VISIBILITY_ORDER: Visibility[] = [
  'private',
  'circle_view',
  'circle_edit',
  'site_view',
  'site_edit',
];

type DocPermissionShape = Pick<Doc, 'owner_id' | 'circle_id' | 'visibility'>;

export function canViewDoc(
  doc: DocPermissionShape,
  user: User | null,
  isCircleMember: boolean,
): boolean {
  if (!user) return false;
  // Unapproved or frozen accounts are readers of site-public content only.
  if (user.status !== 'active' || user.is_frozen) {
    return doc.visibility === 'site_view' || doc.visibility === 'site_edit';
  }
  if (doc.owner_id === user.id) return true;
  switch (doc.visibility) {
    case 'private':
      return false;
    case 'circle_view':
    case 'circle_edit':
      return Boolean(doc.circle_id) && isCircleMember;
    case 'site_view':
    case 'site_edit':
      return true;
  }
}

export function canEditDoc(
  doc: DocPermissionShape,
  user: User | null,
  isCircleMember: boolean,
): boolean {
  if (!user || user.status !== 'active' || user.is_frozen) return false;
  if (doc.owner_id === user.id) return true;
  if (doc.visibility === 'circle_edit') return Boolean(doc.circle_id) && isCircleMember;
  if (doc.visibility === 'site_edit') return true;
  return false;
}

export function isOwner(doc: DocPermissionShape, user: User | null) {
  return Boolean(user && doc.owner_id === user.id);
}

/* ------------------------------- locking ------------------------------- */

type LockableDoc = { is_locked?: number | boolean | null };

export function isDocLocked(doc: LockableDoc): boolean {
  return Boolean(doc.is_locked);
}

/** Only the document owner or a system administrator may lock or unlock it. */
export function canLockDoc(
  doc: Pick<Doc, 'owner_id'>,
  user: User | null,
): boolean {
  if (!user || user.status !== 'active' || user.is_frozen) return false;
  return doc.owner_id === user.id || user.is_system_admin === 1;
}

/* ----------------------------- collections ---------------------------- */

export function canViewCollection(
  collection: Collection,
  user: User | null,
  isCircleMember: boolean,
) {
  return canViewDoc(collection, user, isCircleMember);
}

export function canEditCollection(
  collection: Collection,
  user: User | null,
  isCircleMember: boolean,
) {
  return canEditDoc(collection, user, isCircleMember);
}

/**
 * A document inside a collection is gated by both its own visibility and the
 * collection's visibility. The document owner always keeps access to their
 * own document.
 */
export function canEffectivelyViewDoc(
  doc: DocPermissionShape,
  collection: Collection | null,
  user: User | null,
  docCircleMember: boolean,
  collectionCircleMember: boolean,
) {
  if (!user || user.status !== 'active' || user.is_frozen) {
    return (
      canViewDoc(doc, user, false) &&
      (!collection || canViewDoc(collection, user, false))
    );
  }
  if (isOwner(doc, user)) return true;
  return (
    canViewDoc(doc, user, docCircleMember) &&
    (!collection || canViewDoc(collection, user, collectionCircleMember))
  );
}

/**
 * Edit rights before the lock is applied. Version history is read-only, so it
 * remains available for the same people while a document is locked.
 */
export function canEffectivelyEditDocIgnoringLock(
  doc: DocPermissionShape,
  collection: Collection | null,
  user: User | null,
  docCircleMember: boolean,
  collectionCircleMember: boolean,
) {
  if (!user || user.status !== 'active' || user.is_frozen) return false;
  if (isOwner(doc, user)) return true;
  return (
    canEditDoc(doc, user, docCircleMember) &&
    (!collection || canEditDoc(collection, user, collectionCircleMember))
  );
}

/** A locked document is frozen for everyone, including its owner and admins. */
export function canEffectivelyEditDoc(
  doc: DocPermissionShape & LockableDoc,
  collection: Collection | null,
  user: User | null,
  docCircleMember: boolean,
  collectionCircleMember: boolean,
) {
  if (isDocLocked(doc)) return false;
  return canEffectivelyEditDocIgnoringLock(
    doc,
    collection,
    user,
    docCircleMember,
    collectionCircleMember,
  );
}
