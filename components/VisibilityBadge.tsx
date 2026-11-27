import { VISIBILITIES } from '@/lib/permissions';
import type { Visibility } from '@/lib/types';

export function VisibilityBadge({
  value,
  showIcon = true,
}: {
  value: Visibility;
  showIcon?: boolean;
}) {
  const item = VISIBILITIES[value] ?? VISIBILITIES.private;
  return (
    <span className={`chip ${item.badge}`}>
      {showIcon && <span aria-hidden>{item.icon}</span>}
      {item.short}
    </span>
  );
}
