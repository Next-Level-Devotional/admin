'use client';

import { cn } from '@/lib/utils';
import { DAY_STATE_LABELS, type DayState } from '@/lib/plan-dates';

/** The colour of each state, used for dots in the calendar and the legend. */
export const STATE_DOT: Record<DayState, string> = {
  empty: 'border border-muted-foreground/40 bg-transparent',
  draft: 'bg-muted-foreground/45',
  scheduled: 'bg-primary',
  live: 'bg-success',
};

export function StateDot({ state, className }: { state: DayState; className?: string }) {
  return <span aria-hidden="true" className={cn('inline-block size-2 shrink-0 rounded-full', STATE_DOT[state], className)} />;
}

const PILL: Record<DayState, string> = {
  empty: 'border-dashed text-muted-foreground',
  draft: 'border-border bg-muted text-muted-foreground',
  scheduled: 'border-primary/15 bg-primary/[0.06] text-primary',
  live: 'border-success/20 bg-success-soft text-success',
};

/** A day's state as a small tinted pill with its dot. */
export function DayStatePill({ state, size = 'md', className }: { state: DayState; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-medium',
        size === 'sm' ? 'h-5 px-2 text-[11px]' : 'h-7 px-2.5 text-[13px]',
        PILL[state],
        className,
      )}
    >
      <StateDot state={state} className={size === 'sm' ? 'size-1.5' : undefined} />
      {DAY_STATE_LABELS[state]}
    </span>
  );
}
