import { initials } from '@/lib/utils';

export function Avatar({
  name,
  color = '#f97316',
  size = 'md',
}: {
  name: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'h-7 w-7 text-[0.625rem]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-12 w-12 text-sm',
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ring-2 ring-white ${sizes[size]}`}
      style={{ background: `linear-gradient(135deg, ${color}, ${color}bb)` }}
      title={name}
    >
      {initials(name)}
    </span>
  );
}
