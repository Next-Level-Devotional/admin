'use client';

import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { parseDateKey } from '@/lib/plan-dates';
import type { PeopleStats } from '@/features/studio/types';
import { Card } from '@/features/studio/studio-ui';

const config = {
  active: { label: 'Used the app', color: 'hsl(var(--primary))' },
  signups: { label: 'Signed up', color: 'hsl(var(--coral))' },
} satisfies ChartConfig;

const dayLabel = (date: string) =>
  parseDateKey(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** Sign-ups and people using the phone app: the last 24 hours, then 30 days. */
export function PeopleCard({ stats }: { stats: PeopleStats }) {
  const data = stats.days.map((day) => ({ ...day, label: dayLabel(day.date) }));
  const empty = stats.days.every((day) => day.signups === 0 && day.active === 0);

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h3 className="text-[17px] font-semibold">People using the app</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign-ups and people who opened the phone app, over the last 30 days.
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-6 sm:gap-10">
          <Stat label="Active in 24 hours" value={stats.activeLast24Hours} />
          <Stat label="New in 24 hours" value={stats.signupsLast24Hours} />
          <Stat label="All members" value={stats.members} />
        </dl>
      </div>

      <div className="mt-6 flex items-center gap-4 text-[13px] text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-primary" /> Used the app
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-coral" /> Signed up
        </span>
      </div>

      {empty ? (
        <p className="mt-4 flex h-[200px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
          No sign-ups or app use in the last 30 days yet.
        </p>
      ) : (
        <ChartContainer
          config={config}
          className="mt-3 aspect-auto h-[220px] w-full [&_.recharts-cartesian-grid_line]:[stroke-dasharray:2_4]"
        >
          <ComposedChart data={data} margin={{ left: -20, right: 4, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
            <ChartTooltip cursor={{ fill: 'hsl(var(--muted))' }} content={<ChartTooltipContent indicator="dot" />} />
            <Bar dataKey="signups" fill="var(--color-signups)" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
            <Line
              dataKey="active"
              type="linear"
              stroke="var(--color-active)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ChartContainer>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-w-0 flex-col justify-between">
      <dt className="text-[13px] leading-snug text-muted-foreground">{label}</dt>
      <dd className="mt-2 text-[28px] font-semibold tabular-nums leading-none">{value.toLocaleString()}</dd>
    </div>
  );
}
