export type Visibility =
  | 'private'
  | 'circle_view'
  | 'circle_edit'
  | 'site_view'
  | 'site_edit';

export type UserStatus = 'pending' | 'active' | 'rejected';

export interface User {
  id: number;
  email: string;
  password_hash?: string;
  name: string;
  bio: string;
  avatar_color: string;
  status: UserStatus;
  /** 1 = system administrator who approves new accounts. */
  is_system_admin: number;
  /** 1 = frozen: account can still read site-public content but cannot write. */
  is_frozen: number;
  created_at: string;
}

export interface AdminUserRow {
  id: number;
  email: string;
  name: string;
  bio: string;
  avatar_color: string;
  status: UserStatus;
  is_system_admin: number;
  is_frozen: number;
  created_at: string;
}

export interface Circle {
  id: number;
  name: string;
  description: string;
  owner_id: number;
  created_at: string;
}

export interface Collection {
  id: number;
  owner_id: number;
  circle_id: number | null;
  title: string;
  description: string;
  icon: string;
  visibility: Visibility;
  created_at: string;
  updated_at: string;
}

export interface Doc {
  id: number;
  owner_id: number;
  circle_id: number | null;
  collection_id: number | null;
  title: string;
  content: string;
  /** Plain-text excerpt used by list/search pages; never contains Markdown syntax. */
  summary: string;
  icon: string;
  visibility: Visibility;
  /** 1 = locked; nobody can edit until the owner or a system administrator unlocks it. */
  is_locked: number;
  locked_at: string | null;
  locked_by: number | null;
  created_at: string;
  updated_at: string;
}

/** Lightweight row for list pages: content is omitted unless explicitly requested. */
export interface DocListItem extends Omit<Doc, 'content'> {
  content?: string;
  search_excerpt?: string;
  owner_name: string;
  owner_color: string;
  circle_name: string | null;
  collection_title: string | null;
  share_count: number;
  view_count: number;
}

export interface DocWithMeta extends DocListItem {
  content: string;
}

export interface DocVersion {
  id: number;
  document_id: number;
  title: string;
  content: string;
  icon: string;
  saved_by: number | null;
  saved_by_name: string;
  created_at: string;
}

export interface Share {
  id: number;
  token: string;
  document_id: number;
  created_by: number;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  note: string;
  title?: string;
  views?: number;
  last_viewed_at?: string | null;
}

export type CircleRole = 'owner' | 'admin' | 'member';

export type JoinRequestStatus = 'pending' | 'approved' | 'rejected';

export interface CircleJoinRequest {
  id: number;
  circle_id: number;
  user_id: number;
  status: JoinRequestStatus;
  message: string;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: number | null;
  review_note: string;
}

export interface JoinRequestRow extends CircleJoinRequest {
  user_name: string;
  user_email: string;
  user_avatar_color: string;
  circle_name: string;
  reviewer_name: string | null;
}

export interface UserPreferences {
  user_id: number;
  font_scale: number;
  font_family: string;
  updated_at: string;
}

export interface UserFont {
  id: number;
  user_id: number;
  display_name: string;
  file_name: string;
  content_type: string;
  size: number;
  created_at: string;
}
