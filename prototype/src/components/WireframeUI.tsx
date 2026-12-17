import React from 'react';
import type { DeliveryFormat } from '../types/prototype';

export function WfCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`wf-box p-4 sm:p-5 ${className}`}>{children}</div>;
}

export function WfBadge({
  children,
  variant = 'default',
}: {
  children: React.ReactNode;
  variant?: 'default' | 'solid' | 'outline';
}) {
  const styles =
    variant === 'solid'
      ? 'bg-stone-900 text-white border-stone-900'
      : variant === 'outline'
        ? 'bg-white text-stone-700 border-stone-400'
        : 'bg-stone-100 text-stone-800 border-stone-300';
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${styles}`}>
      {children}
    </span>
  );
}

export function WfButton({
  children,
  onClick,
  variant = 'primary',
  type = 'button',
  disabled = false,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  const styles =
    variant === 'primary'
      ? 'bg-stone-900 text-white border-stone-900 hover:bg-stone-700'
      : variant === 'secondary'
        ? 'bg-white text-stone-900 border-stone-400 hover:bg-stone-100'
        : 'bg-transparent text-stone-700 border-transparent hover:bg-stone-100';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded border px-3 py-1.5 text-sm font-medium transition disabled:opacity-50 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function WfPlaceholder({
  label,
  heightClass = 'h-36',
}: {
  label: string;
  heightClass?: string;
}) {
  return (
    <div className={`wf-placeholder flex items-center justify-center rounded-md px-3 text-center text-xs font-medium text-stone-600 ${heightClass}`}>
      [ {label} ]
    </div>
  );
}

export function WfPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-stone-300 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{eyebrow}</p>}
        <h1 className="text-xl font-bold text-stone-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-stone-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function WfStatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <WfCard>
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-stone-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </WfCard>
  );
}

export function formatDeliveryLabel(format: DeliveryFormat): string {
  switch (format) {
    case 'SELF_PACED':
      return 'Self-Paced';
    case 'SMALL_GROUP':
      return 'Small Group';
    case 'LARGE_GROUP':
      return 'Large Group';
    case 'COHORT':
      return 'Cohort';
    case 'ONE_TO_ONE':
      return '1-on-1 Private';
    case 'HYBRID':
      return 'Hybrid';
  }
}
