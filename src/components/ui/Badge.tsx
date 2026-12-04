import type { ReactNode } from 'react';
import { cn } from '../../utils/format';

type BadgeVariant = 'neutral' | 'accent' | 'upcoming' | 'success' | 'subtle';

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'border-[#2B3040] bg-[#1A1D27] text-[#AEB6C8]',
  accent: 'border-indigo-500/30 bg-indigo-500/12 text-indigo-300',
  upcoming: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
  success: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
  subtle: 'border-[#232632] bg-[#13161E] text-[#848C9F]',
};

export function Badge({
  children,
  variant = 'neutral',
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight',
        variantClasses[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
