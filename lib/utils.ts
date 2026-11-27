import type { Share } from './types';

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(date);
}

export function timeAgo(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value.replace(' ', 'T') + 'Z').getTime();
  const diff = Date.now() - date;
  if (diff < 0) return '刚刚';
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return formatDate(value);
}

export function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase() || '?';
}

export function shareIsActive(share: Share): boolean {
  if (share.revoked_at) return false;
  if (!share.expires_at) return true;
  return new Date(share.expires_at.replace(' ', 'T') + 'Z').getTime() > Date.now();
}

export function requestOrigin(request: Request): string {
  const headers = request.headers;
  const host = headers.get('x-forwarded-host') ?? headers.get('host') ?? 'localhost:3000';
  const protocol =
    headers.get('x-forwarded-proto') ??
    (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https');
  return `${protocol}://${host}`;
}

/** One canonical place for anonymous share links (server and client). */
export function sharePath(token: string): string {
  return `/share/${token}`;
}

export function shareUrl(token: string, origin = ''): string {
  return `${origin}${sharePath(token)}`;
}

export function randomToken(bytes = 24): string {
  const array = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('');
}
