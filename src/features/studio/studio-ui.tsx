'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Page intro under the site header: a short heading, what the page is for, and its main actions. */
export function PageHeader({
  title,
  description,
  actions,
  back,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
  className?: string;
}) {
  return (
    <header className={className}>
      {back}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] sm:text-[28px] sm:leading-tight">{title}</h2>
          {description && <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
      </div>
    </header>
  );
}

/** shadcn's card surface. */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-xl border bg-card text-card-foreground shadow-sm', className)}>{children}</div>;
}

/** A small stat with a vertical level marker, for page headers. */
export function Gauge({ label, value, max, tone = 'primary' }: { label: string; value: number; max?: number; tone?: 'primary' | 'coral' | 'success' }) {
  const share = max ? Math.min(1, value / max) : Math.min(1, value / 10);
  const dot = tone === 'coral' ? 'bg-coral' : tone === 'success' ? 'bg-success' : 'bg-primary';
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="relative h-11 w-1.5 rounded-full bg-selected">
        <span className={cn('absolute left-1/2 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-background', dot)} style={{ bottom: `${share * 100}%` }} />
      </span>
      <div className="leading-tight">
        <p className="text-[13px] text-muted-foreground">{label}</p>
        <p className="mt-1 text-lg font-semibold tabular-nums">
          {value}
          {max ? <span className="text-[13px] font-normal text-muted-foreground"> / {max}</span> : null}
        </p>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('py-12 text-center sm:py-16', className)}>
      {Icon && <Icon className="mx-auto size-5 text-muted-foreground" strokeWidth={1.75} />}
      <h3 className={cn('text-[15px] font-semibold', Icon && 'mt-3')}>{title}</h3>
      {description && <div className="mx-auto mt-1 max-w-[46ch] text-sm leading-[22px] text-muted-foreground">{description}</div>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export const formatDate = (value: string | null | undefined, withTime = false) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
      })
    : '';

/** "3h ago", "2d ago", "Mar 4, 2026" past a week. */
export const timeAgo = (value: string | null | undefined) => {
  if (!value) return '';
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(value);
};

export const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};

export const initials = (value: string) =>
  value
    .replace(/@.*/, '')
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('') || '?';
