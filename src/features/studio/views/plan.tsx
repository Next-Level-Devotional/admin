'use client';

import { useMemo, useState } from 'react';
import { CalendarCheck, ChevronDown, ChevronLeft, ChevronRight, FileUp, Plus, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  addDays,
  addMonths,
  calendarCells,
  daysInMonth,
  DAY_STATE_LABELS,
  dateLabel,
  dayState,
  monthLabel,
  monthOf,
  parseDateKey,
  todayKey,
  type DayState,
} from '@/lib/plan-dates';
import { useStudio } from '@/features/studio/studio-provider';
import type { PlanDay } from '@/features/studio/types';
import { Card } from '@/features/studio/studio-ui';
import { DayEditorSheet } from '@/features/studio/views/day-editor';
import { ImportDialog } from '@/features/studio/views/import-dialog';
import { DayStatePill, StateDot } from '@/features/studio/views/plan-ui';

const WEEKDAYS = Array.from({ length: 7 }, (_, index) =>
  new Date(2026, 1, 1 + index).toLocaleDateString(undefined, { weekday: 'short' }),
);

/** The plan: a month calendar with one devotion per date. */
export function Plan() {
  const studio = useStudio();
  const { planMonth, plan, openDate } = studio;
  const [importOpen, setImportOpen] = useState(false);
  const today = todayKey();
  const ready = plan?.month === planMonth;

  const byDate = useMemo(() => new Map((ready ? plan.days : []).map((day) => [day.date, day])), [plan, ready]);
  const length = daysInMonth(planMonth);
  const counts = useMemo(() => {
    const result: Record<DayState, number> = { empty: length, draft: 0, scheduled: 0, live: 0 };
    for (const day of byDate.values()) {
      result[dayState(day)] += 1;
      result.empty -= 1;
    }
    return result;
  }, [byDate, length]);
  // Days that have passed are read-only, so only drafts from today on can be published.
  const drafts = [...byDate.values()]
    .filter((day) => day.status === 'draft' && day.date >= today)
    .map((day) => day.date);

  // The first unwritten day from today on.
  const nextEmpty = calendarCells(planMonth).find((date) => date !== null && date >= today && !byDate.has(date));

  return (
    <>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <h2 className="min-w-0 text-2xl font-semibold tracking-[-0.02em] sm:text-[28px] sm:leading-tight">{monthLabel(planMonth)}</h2>
          </div>
          <p className="mt-1 text-sm tabular-nums text-muted-foreground">
            {length - counts.empty} of {length} days written
            {monthOf(today) === planMonth ? '' : planMonth < monthOf(today) ? ', past month' : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="raised flex items-center rounded-lg p-0.5">
            <Button variant="ghost" size="icon" className="size-8" onClick={() => studio.setPlanMonth(addMonths(planMonth, -1))} aria-label="Previous month">
              <ChevronLeft />
            </Button>
            <MonthPicker month={planMonth} today={today} onChange={studio.setPlanMonth} />
            <Button variant="ghost" size="icon" className="size-8" onClick={() => studio.setPlanMonth(addMonths(planMonth, 1))} aria-label="Next month">
              <ChevronRight />
            </Button>
          </div>
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <FileUp /> Import
          </Button>
          {drafts.length > 0 ? (
            <Button variant="brand" disabled={studio.busy} onClick={() => void studio.publishDays(drafts)}>
              <Send /> Publish {drafts.length} {drafts.length === 1 ? 'draft' : 'drafts'}
            </Button>
          ) : (
            nextEmpty && (
              <Button variant="brand" onClick={() => studio.openDay(nextEmpty)}>
                <Plus /> Write {parseDateKey(nextEmpty).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </Button>
            )
          )}
        </div>
      </header>

      <div className="-mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted-foreground" aria-label="Days this month">
        {(['live', 'scheduled', 'draft', 'empty'] as DayState[]).map((state) => (
          <span key={state} className="inline-flex items-center gap-2">
            <StateDot state={state} />
            {DAY_STATE_LABELS[state]}
            <span className="font-medium tabular-nums text-foreground">{counts[state]}</span>
          </span>
        ))}
      </div>

      {!ready ? (
        <Skeleton className="h-[560px] rounded-xl" />
      ) : (
        <>
          <Calendar month={planMonth} byDate={byDate} today={today} selected={openDate} onOpen={studio.openDay} />
          <MonthList days={[...byDate.values()]} past={`${planMonth}-${String(length).padStart(2, '0')}` < today} onOpen={studio.openDay} />
        </>
      )}

      <DayEditorSheet />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </>
  );
}

/**
 * The month on show, as a button: it opens a year with its twelve months, so
 * any month of any year is two clicks away. Months with devotions get a dot.
 */
function MonthPicker({ month, today, onChange }: { month: string; today: string; onChange: (month: string) => void }) {
  const studio = useStudio();
  const [year, setYear] = useState(() => Number(month.slice(0, 4)));
  const planned = new Map(studio.months.map((item) => [item.month, item]));
  const names = Array.from({ length: 12 }, (_, index) => new Date(2026, index, 1).toLocaleDateString(undefined, { month: 'short' }));
  return (
    <DropdownMenu onOpenChange={(open) => open && setYear(Number(month.slice(0, 4)))}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-8 min-w-[112px] gap-1.5 px-3 text-[13px] font-semibold" aria-label={`Choose a month. Showing ${monthLabel(month)}`}>
          {monthLabel(month, 'short')}
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" className="w-[260px] p-2">
        <div className="mb-1 flex items-center justify-between px-1">
          <Button variant="ghost" size="icon" className="size-8" onClick={() => setYear((value) => value - 1)} aria-label="Previous year">
            <ChevronLeft />
          </Button>
          <span className="text-sm font-semibold tabular-nums">{year}</span>
          <Button variant="ghost" size="icon" className="size-8" onClick={() => setYear((value) => value + 1)} aria-label="Next year">
            <ChevronRight />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {names.map((name, index) => {
            const key = `${year}-${String(index + 1).padStart(2, '0')}`;
            const summary = planned.get(key);
            return (
              <DropdownMenuItem
                key={key}
                onSelect={() => onChange(key)}
                className={cn(
                  'relative h-10 justify-center rounded-md text-[13px]',
                  key === month && 'bg-primary font-semibold text-primary-foreground focus:bg-primary focus:text-primary-foreground',
                  key === monthOf(today) && key !== month && 'font-semibold text-coral-strong',
                )}
              >
                {name}
                {summary && summary.written > 0 && (
                  <span
                    aria-label={`${summary.written} written`}
                    className={cn('absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full', key === month ? 'bg-primary-foreground' : 'bg-primary/60')}
                  />
                )}
              </DropdownMenuItem>
            );
          })}
        </div>
        <DropdownMenuSeparator className="my-2" />
        <DropdownMenuItem onSelect={() => onChange(monthOf(today))} disabled={month === monthOf(today)} className="justify-center gap-2 text-[13px]">
          <CalendarCheck className="size-4" /> This month
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Calendar({
  month,
  byDate,
  today,
  selected,
  onOpen,
}: {
  month: string;
  byDate: Map<string, PlanDay>;
  today: string;
  selected: string | null;
  onOpen: (date: string) => void;
}) {
  const cells = calendarCells(month);
  const leading = cells.findIndex((date) => date !== null);
  return (
    <Card className="overflow-hidden">
      <div className="grid grid-cols-7 border-b bg-muted/60">
        {WEEKDAYS.map((weekday) => (
          <div key={weekday} className="px-2 py-2 text-center text-[12px] font-medium text-muted-foreground md:px-3 md:text-left">
            <span className="md:hidden">{weekday.slice(0, 1)}</span>
            <span className="hidden md:inline">{weekday}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-border">
        {cells.map((date, index) =>
          date ? (
            <DayCell
              key={date}
              date={date}
              day={byDate.get(date)}
              today={date === today}
              past={date < today}
              selected={date === selected}
              onOpen={() => onOpen(date)}
            />
          ) : (
            <OtherMonthCell key={`gap-${index}`} date={addDays(`${month}-01`, index - leading)} today={today} onOpen={onOpen} />
          ),
        )}
      </div>
    </Card>
  );
}

/**
 * A date from the month before or after, faded. Opening it moves the calendar
 * there; a date from today on also opens it for writing.
 */
function OtherMonthCell({ date, today, onOpen }: { date: string; today: string; onOpen: (date: string) => void }) {
  const studio = useStudio();
  const parsed = parseDateKey(date);
  return (
    <button
      onClick={() => (date < today ? studio.setPlanMonth(monthOf(date)) : onOpen(date))}
      aria-label={dateLabel(date)}
      className="flex min-h-[54px] flex-col items-center bg-muted/40 p-1.5 text-muted-foreground/70 transition-colors hover:bg-muted hover:text-muted-foreground focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:min-h-[112px] md:items-start md:p-2.5"
    >
      <span className="grid h-7 place-items-center px-1.5 text-[13px] tabular-nums">
        {parsed.getDate() === 1 ? parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : parsed.getDate()}
      </span>
    </button>
  );
}

function DayCell({
  date,
  day,
  today,
  past,
  selected,
  onOpen,
}: {
  date: string;
  day: PlanDay | undefined;
  today: boolean;
  past: boolean;
  selected: boolean;
  onOpen: () => void;
}) {
  const state = dayState(day);
  const number = parseDateKey(date).getDate();
  // A day that passed without a devotion can't be written any more.
  if (past && !day) {
    return (
      <div
        aria-label={`${dateLabel(date)}, nothing written`}
        className="flex min-h-[54px] flex-col items-center bg-muted/30 p-1.5 md:min-h-[112px] md:items-start md:p-2.5"
      >
        <span className="grid size-7 place-items-center text-[13px] tabular-nums text-muted-foreground/70">{number}</span>
      </div>
    );
  }
  return (
    <button
      onClick={onOpen}
      aria-label={`${dateLabel(date)}, ${DAY_STATE_LABELS[state]}${day ? `: ${day.title}` : ''}`}
      aria-current={today ? 'date' : undefined}
      className={cn(
        'group relative flex min-h-[54px] flex-col items-center gap-1 bg-card p-1.5 text-left transition-colors hover:bg-muted/50 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:min-h-[112px] md:items-stretch md:gap-1.5 md:p-2.5',
        selected && 'bg-selected/60 hover:bg-selected/60',
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={cn(
            'grid size-7 place-items-center rounded-full text-[13px] tabular-nums',
            today ? 'bg-coral font-semibold text-white' : past ? 'text-muted-foreground' : 'font-medium text-foreground',
          )}
        >
          {number}
        </span>
        {day && <DayStatePill state={state} size="sm" className="hidden lg:inline-flex" />}
      </div>
      {day ? (
        <>
          <span className="line-clamp-3 hidden text-[13px] font-medium leading-snug md:block">{day.title}</span>
          <StateDot state={state} className="md:hidden" />
          <StateDot state={state} className="mt-auto hidden md:inline-block lg:hidden" />
        </>
      ) : (
        <span className="mt-auto hidden items-center gap-1 text-[12px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 md:inline-flex">
          <Plus className="size-3.5" /> Write
        </span>
      )}
    </button>
  );
}

/** On phones the calendar has no room for titles, so the month's days follow as a list. */
function MonthList({ days, past, onOpen }: { days: PlanDay[]; past: boolean; onOpen: (date: string) => void }) {
  if (!days.length) {
    return (
      <p className="text-center text-sm text-muted-foreground md:hidden">
        {past ? 'Nothing was written this month.' : 'Nothing written this month yet. Tap a date to start.'}
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-px overflow-hidden rounded-xl border bg-border md:hidden">
      {days.map((day) => (
        <li key={day.date}>
          <button onClick={() => onOpen(day.date)} className="flex w-full items-center gap-3 bg-card px-3.5 py-3 text-left active:bg-muted">
            <span className="w-10 shrink-0 text-center text-[12px] leading-tight text-muted-foreground">
              {parseDateKey(day.date).toLocaleDateString(undefined, { weekday: 'short' })}
              <span className="block text-[17px] font-semibold tabular-nums text-foreground">{parseDateKey(day.date).getDate()}</span>
            </span>
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{day.title}</span>
            <DayStatePill state={dayState(day)} size="sm" />
          </button>
        </li>
      ))}
    </ul>
  );
}
