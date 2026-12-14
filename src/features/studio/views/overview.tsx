'use client';

import { useState } from 'react';
import { CalendarDays, ChevronDown, ChevronRight, Download, PenLine, Plus, Search, Table2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { addDays, addMonths, daysInMonth, dayState, monthLabel, monthOf, parseDateKey, todayKey } from '@/lib/plan-dates';
import { useStudio } from '@/features/studio/studio-provider';
import { ROLE_LABELS, type MonthSummary, type View } from '@/features/studio/types';
import { Card, EmptyState, Gauge, greeting, initials, timeAgo } from '@/features/studio/studio-ui';
import { PeopleCard } from '@/features/studio/views/people-card';
import { DayStatePill } from '@/features/studio/views/plan-ui';

const chartConfig = {
  published: { label: 'Published', color: 'hsl(var(--primary))' },
  drafts: { label: 'Drafts', color: 'hsl(var(--primary) / 0.28)' },
} satisfies ChartConfig;

type TableView = 'months' | 'team';

const TABLE_VIEWS: Record<TableView, string> = {
  months: 'Months',
  team: 'Team and invitations',
};

export function Overview() {
  const studio = useStudio();
  const [tableView, setTableView] = useState<TableView>('months');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  // A shared account such as 'NDL Super Admin' gets a plain greeting.
  const displayName = studio.member?.displayName || '';
  const firstName = /admin/i.test(displayName) ? '' : displayName.split(' ')[0];
  const firstLoad = studio.loading && studio.months.length === 0 && studio.team.length === 0;

  const today = todayKey();
  const thisMonth = monthOf(today);
  const summary = (month: string): MonthSummary =>
    studio.months.find((item) => item.month === month) ?? { month, title: monthLabel(month), status: 'draft', written: 0, published: 0 };
  const current = summary(thisMonth);
  const lowerQuery = query.trim().toLowerCase();

  const go = (view: View) => () => studio.setView(view);
  const openMonth = (month: string) => {
    studio.setView('plan');
    studio.setPlanMonth(month);
  };

  // Two months back to three ahead, so the chart always shows what is coming.
  const chartData = Array.from({ length: 6 }, (_, index) => {
    const month = summary(addMonths(thisMonth, index - 2));
    return {
      month: month.month,
      label: monthLabel(month.month, 'short').replace(/\s\d{4}$/, ''),
      published: month.published,
      drafts: month.written - month.published,
    };
  });
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index));
  const byDate = new Map(studio.upcoming.map((day) => [day.date, day]));
  const todayDay = byDate.get(today);

  const months = [...studio.months].reverse().filter((month) => month.title.toLowerCase().includes(lowerQuery));
  const people = studio.team.filter((person) => `${person.displayName} ${person.email}`.toLowerCase().includes(lowerQuery));
  const invites = studio.invitations.filter((invitation) => invitation.email.toLowerCase().includes(lowerQuery));

  const exportCsv = () => {
    const rows = [
      ['Month', 'Days in month', 'Written', 'Published'],
      ...studio.months.map((month) => [month.title, String(daysInMonth(month.month)), String(month.written), String(month.published)]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = 'ndl-plan.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  if (firstLoad) {
    return (
      <>
        <Skeleton className="h-20 w-full max-w-lg" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </>
    );
  }

  return (
    <>
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-0.02em] sm:text-[32px] sm:leading-tight">
            {firstName ? `${greeting()}, ${firstName}` : greeting()}
          </h2>
          {todayDay ? (
            <button
              onClick={() => studio.openDay(today)}
              className="mt-3 flex max-w-full items-center gap-2.5 rounded-lg text-left text-[15px] hover:text-foreground/80"
            >
              <DayStatePill state={dayState(todayDay)} size="sm" />
              <span className="text-muted-foreground">Today:</span>
              <span className="truncate font-medium">{todayDay.title}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-3 text-[15px]">
              <span className="text-muted-foreground">There is no devotion for today yet.</span>
              <Button variant="brand" size="sm" onClick={() => studio.openDay(today)}>
                <PenLine /> Write today
              </Button>
            </div>
          )}
        </div>
        <div className="flex gap-6 sm:gap-8">
          <Gauge label={`Written in ${monthLabel(thisMonth, 'short').replace(/\s\d{4}$/, '')}`} value={current.written} max={daysInMonth(thisMonth)} />
          <Gauge label="Published" value={current.published} max={daysInMonth(thisMonth)} tone="success" />
        </div>
      </header>

      {studio.people && <PeopleCard stats={studio.people} />}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-[17px] font-semibold">Days written by month</h3>
            <p className="mt-1 text-sm text-muted-foreground">Select a month to open it.</p>
          </div>
          <div className="flex items-center gap-4 text-[13px] text-muted-foreground">
            <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-primary" /> Published</span>
            <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-primary/30" /> Drafts</span>
          </div>
        </div>
        <ChartContainer config={chartConfig} className="mt-4 aspect-auto h-[220px] w-full [&_.recharts-cartesian-grid_line]:[stroke-dasharray:2_4]">
          <BarChart data={chartData} margin={{ left: -20, right: 4, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis domain={[0, 31]} ticks={[0, 10, 20, 31]} tickLine={false} axisLine={false} />
            <ChartTooltip cursor={{ fill: 'hsl(var(--muted))' }} content={<ChartTooltipContent indicator="dot" />} />
            {(['published', 'drafts'] as const).map((key) => (
              <Bar
                key={key}
                dataKey={key}
                stackId="days"
                fill={key === 'published' ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.28)'}
                radius={key === 'drafts' ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                maxBarSize={44}
                isAnimationActive={false}
                className="cursor-pointer"
                onClick={(entry: { month?: string }) => entry.month && openMonth(entry.month)}
              />
            ))}
          </BarChart>
        </ChartContainer>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[17px] font-semibold">The next 7 days</h3>
            <p className="mt-1 text-sm text-muted-foreground">What members will read, starting today.</p>
          </div>
          <Button variant="ghost" onClick={() => openMonth(thisMonth)} className="-mr-2 shrink-0">
            <CalendarDays /> <span className="hidden sm:inline">Open the plan</span>
          </Button>
        </div>
        <ol className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-7">
          {week.map((date) => {
            const day = byDate.get(date);
            const state = dayState(day);
            return (
              <li key={date} className="min-w-0">
                <button
                  onClick={() => studio.openDay(date)}
                  className={cn(
                    'flex h-full w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 sm:flex-col sm:items-stretch sm:gap-2',
                    !day && 'border-dashed',
                    date === today && 'border-coral/40 bg-coral-soft/40 hover:bg-coral-soft/60',
                  )}
                >
                  <span className="w-11 shrink-0 text-[12px] leading-tight text-muted-foreground sm:w-auto">
                    {date === today ? 'Today' : parseDateKey(date).toLocaleDateString(undefined, { weekday: 'short' })}
                    <span className="block text-[20px] font-semibold tabular-nums text-foreground">{parseDateKey(date).getDate()}</span>
                  </span>
                  <span className={cn('line-clamp-2 min-w-0 flex-1 text-[13px] leading-snug', day ? 'font-medium' : 'text-muted-foreground')}>
                    {day ? day.title : (
                      <span className="inline-flex items-center gap-1"><Plus className="size-3.5" /> Write</span>
                    )}
                  </span>
                  {day && <DayStatePill state={state} size="sm" className="self-center sm:self-start" />}
                </button>
              </li>
            );
          })}
        </ol>
      </Card>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="-ml-2 gap-2 px-2 text-[15px]">
                <Table2 className="text-muted-foreground" />
                {TABLE_VIEWS[tableView]}
                <ChevronDown className="text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuRadioGroup value={tableView} onValueChange={(value) => setTableView(value as TableView)}>
                {(Object.keys(TABLE_VIEWS) as TableView[]).map((view) => (
                  <DropdownMenuRadioItem key={view} value={view}>
                    {TABLE_VIEWS[view]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="ml-auto flex items-center gap-2">
            {searching ? (
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onBlur={() => !query && setSearching(false)}
                placeholder="Search this table"
                aria-label="Search this table"
                className="raised h-9 w-40 rounded-lg px-3 text-sm outline-none focus:border-foreground/30 sm:w-56"
              />
            ) : (
              <Button variant="ghost" onClick={() => setSearching(true)}>
                <Search /> Search
              </Button>
            )}
            <Button variant="outline" onClick={exportCsv} className="hidden sm:inline-flex">
              <Download /> Export
            </Button>
            <Button variant="brand" onClick={() => studio.openDay(today)}>
              <PenLine /> Write today
            </Button>
          </div>
        </div>

        {tableView === 'months' && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="hidden md:table-cell">Written</TableHead>
                <TableHead>Published</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Drafts</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {months.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="p-0">
                    <EmptyState
                      icon={CalendarDays}
                      title={studio.months.length ? 'No months match.' : 'Nothing planned yet'}
                      description={studio.months.length ? undefined : 'Pick a date on the plan and write its devotion. Each day appears in the app on its date.'}
                      className="py-10 sm:py-12"
                    >
                      {!studio.months.length && (
                        <Button variant="brand" onClick={() => openMonth(thisMonth)}>
                          <CalendarDays /> Open the plan
                        </Button>
                      )}
                    </EmptyState>
                  </TableCell>
                </TableRow>
              ) : (
                months.map((month) => {
                  const length = daysInMonth(month.month);
                  return (
                    <TableRow key={month.month} className="cursor-pointer" onClick={() => openMonth(month.month)}>
                      <TableCell className="font-medium">
                        {month.title}
                        {month.month === thisMonth && <span className="ml-2 text-[13px] font-normal text-muted-foreground">This month</span>}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex items-center gap-3">
                          <MonthBar written={month.written} published={month.published} length={length} />
                          <span className="tabular-nums text-muted-foreground">{month.written}/{length}</span>
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">{month.published}</TableCell>
                      <TableCell className="hidden text-right tabular-nums text-muted-foreground sm:table-cell">{month.written - month.published}</TableCell>
                      <TableCell>
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        )}

        {tableView === 'team' && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Person</TableHead>
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Last active</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.map((person) => (
                <TableRow key={person.id} className="cursor-pointer" onClick={go('team')}>
                  <TableCell>
                    <Person name={person.displayName || person.email} dark />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{person.email}</TableCell>
                  <TableCell>
                    <span className="inline-flex h-7 items-center rounded-full border px-2.5 text-[13px] font-medium">
                      {person.roles.map((role) => ROLE_LABELS[role]).join(', ')}
                    </span>
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums text-muted-foreground sm:table-cell">
                    {person.lastLoginAt ? timeAgo(person.lastLoginAt) : 'Never'}
                  </TableCell>
                </TableRow>
              ))}
              {invites.map((invitation) => (
                <TableRow key={invitation.id} className="cursor-pointer" onClick={go('team')}>
                  <TableCell className="text-muted-foreground">Invited</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{invitation.email}</TableCell>
                  <TableCell>
                    <span className="inline-flex h-7 items-center rounded-full border border-dashed px-2.5 text-[13px] font-medium text-muted-foreground">
                      {ROLE_LABELS[invitation.role]}
                    </span>
                  </TableCell>
                  <TableCell className={cn('hidden text-right sm:table-cell', invitation.expired ? 'text-destructive' : 'text-muted-foreground')}>
                    {invitation.expired ? 'Link expired' : `Sent ${timeAgo(invitation.createdAt)}`}
                  </TableCell>
                </TableRow>
              ))}
              {people.length + invites.length === 0 && <EmptyRow span={4} text="No one matches." />}
            </TableBody>
          </Table>
        )}
      </section>
    </>
  );
}

/** Written days as a bar: published solid, drafts light, the rest empty. */
function MonthBar({ written, published, length }: { written: number; published: number; length: number }) {
  return (
    <span aria-hidden="true" className="flex h-2 w-40 overflow-hidden rounded-full bg-selected">
      <span className="h-full bg-primary" style={{ width: `${(published / length) * 100}%` }} />
      <span className="h-full bg-primary/30" style={{ width: `${((written - published) / length) * 100}%` }} />
    </span>
  );
}

/** A person as an outline pill with their initials. */
export function Person({ name, dark }: { name: string; dark?: boolean }) {
  return (
    <span className="inline-flex h-8 max-w-full items-center gap-2 rounded-full border bg-background pl-1 pr-3 text-sm">
      <Avatar className="size-6">
        <AvatarFallback className={cn('text-[10px] font-semibold', dark ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{initials(name)}</AvatarFallback>
      </Avatar>
      <span className="truncate font-medium">{name}</span>
    </span>
  );
}

function EmptyRow({ span, text }: { span: number; text: string }) {
  return (
    <TableRow>
      <TableCell colSpan={span} className="h-24 text-center text-muted-foreground">
        {text}
      </TableCell>
    </TableRow>
  );
}
