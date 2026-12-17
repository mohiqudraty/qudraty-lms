import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[#CBD5E1] bg-[#F1F5F9] text-[#0F172A]',
        brand: 'border-[#1E3A5F] bg-[#1E3A5F] text-white',
        success: 'border-[#047857]/30 bg-[#ECFDF5] text-[#047857]',
        warning: 'border-[#B45309]/30 bg-[#FFFBEB] text-[#B45309]',
        danger: 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
