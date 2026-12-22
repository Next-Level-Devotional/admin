'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Loader2, ReceiptText, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { describe } from '@/features/studio/api';
import { useStudio } from '@/features/studio/studio-provider';
import { Card, EmptyState, PageHeader, formatDate } from '@/features/studio/studio-ui';
import type { Payment, PaymentFilter, PaymentPage, PaymentProvider, PaymentStatus } from '@/features/studio/types';

const PAGE_SIZE = 50;
/** The most rows one CSV holds; the API's limit. */
const CSV_LIMIT = 10_000;

const WHERE: Record<PaymentProvider, string> = { novac: 'Website', apple: 'App Store', google: 'Google Play' };

const STATUS: Record<PaymentStatus, { label: string; tone: string }> = {
  successful: { label: 'Paid', tone: 'bg-success-soft text-success' },
  refunded: { label: 'Refunded', tone: 'bg-coral-soft text-coral-strong' },
  pending: { label: 'Not finished', tone: 'bg-muted text-muted-foreground' },
  abandoned: { label: 'Abandoned', tone: 'bg-muted text-muted-foreground' },
  failed: { label: 'Failed', tone: 'bg-muted text-muted-foreground' },
  reversed: { label: 'Reversed', tone: 'bg-muted text-muted-foreground' },
};

const FILTERS: { value: PaymentFilter; label: string }[] = [
  { value: 'paid', label: 'Paid' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'unfinished', label: 'Not finished' },
  { value: 'all', label: 'All' },
];

type Filters = { status: PaymentFilter; provider: PaymentProvider | 'any'; from: string; to: string; q: string };

/** "₦1,000", "$1", "₦1,250.50". */
function money(amountMinor: number, currency: string) {
  const amount = amountMinor / 100;
  try {
    return new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function queryString(filters: Filters, limit: number, offset: number) {
  const params = new URLSearchParams({ status: filters.status, limit: String(limit), offset: String(offset) });
  if (filters.provider !== 'any') params.set('provider', filters.provider);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.q.trim()) params.set('q', filters.q.trim());
  return params.toString();
}

/** A CSV cell: quoted, and never read as a formula by a spreadsheet. */
function cell(value: string | number | boolean | null) {
  let text = value === null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(items: Payment[]) {
  const header = ['Date', 'Name', 'Email', 'Where', 'Status', 'Amount', 'Tax', 'You receive (estimate)', 'Currency', 'Pass starts', 'Pass ends', 'Test', 'Reference'];
  const units = (value: number | null) => (value === null ? null : (value / 100).toFixed(2));
  const rows = items.map((item) => [
    item.at,
    item.member.name,
    item.member.email,
    WHERE[item.provider],
    STATUS[item.status].label,
    units(item.amountMinor),
    units(item.taxMinor),
    units(item.estimatedMinor),
    item.currency,
    item.pass?.startsAt ?? null,
    item.pass?.endsAt ?? null,
    item.test ? 'Yes' : 'No',
    item.reference,
  ]);
  // The byte-order mark makes Excel read ₦ and accented names correctly.
  return `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function Payments() {
  const studio = useStudio();
  const { request } = studio;
  const [filters, setFilters] = useState<Filters>({ status: 'paid', provider: 'any', from: '', to: '', q: '' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState<PaymentPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Typing in the search box waits for a pause before asking again.
  useEffect(() => {
    const timer = setTimeout(() => setFilters((current) => (current.q === search ? current : { ...current, q: search })), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    request<PaymentPage>(`/admin/payments?${queryString(filters, PAGE_SIZE, 0)}`)
      .then((result) => active && setPage(result))
      .catch((reason: unknown) => active && setError(describe(reason, 'Payments could not be loaded.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [filters, request]);

  const loadMore = useCallback(async () => {
    if (!page) return;
    setLoadingMore(true);
    try {
      const next = await request<PaymentPage>(`/admin/payments?${queryString(filters, PAGE_SIZE, page.items.length)}`);
      setPage({ ...next, items: [...page.items, ...next.items] });
    } catch (reason) {
      setError(describe(reason, 'More payments could not be loaded.'));
    } finally {
      setLoadingMore(false);
    }
  }, [filters, page, request]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = await request<PaymentPage>(`/admin/payments?${queryString(filters, CSV_LIMIT, 0)}`);
      download(`nld-payments-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(all.items));
    } catch (reason) {
      setError(describe(reason, 'The CSV could not be made.'));
    } finally {
      setExporting(false);
    }
  };

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setFilters((current) => ({ ...current, [key]: value }));
  const filtered = filters.provider !== 'any' || filters.from || filters.to || filters.q || filters.status !== 'paid';

  return (
    <>
      <PageHeader
        title="Payments"
        description="Everyone who paid for Devotion Premium, on the website or in the app."
        actions={
          <Button variant="outline" onClick={() => void exportCsv()} disabled={exporting || !page || page.total === 0}>
            {exporting ? <Loader2 className="animate-spin" /> : <Download />} Download CSV
          </Button>
        }
      />

      <Totals page={page} />

      <section className="grid gap-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
          <div className="col-span-2 grid gap-1.5 lg:col-span-1">
            <Label htmlFor="payments-search">Member</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="payments-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name or email"
                className="h-10 pl-9"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="payments-status">Status</Label>
            <Select value={filters.status} onValueChange={(value) => set('status', value as PaymentFilter)}>
              <SelectTrigger id="payments-status" className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FILTERS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="payments-where">Where</Label>
            <Select value={filters.provider} onValueChange={(value) => set('provider', value as Filters['provider'])}>
              <SelectTrigger id="payments-where" className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Everywhere</SelectItem>
                {(Object.keys(WHERE) as PaymentProvider[]).map((provider) => (
                  <SelectItem key={provider} value={provider}>
                    {WHERE[provider]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="payments-from">From</Label>
            <Input id="payments-from" type="date" value={filters.from} max={filters.to || undefined} onChange={(event) => set('from', event.target.value)} className="h-10 min-w-0" />
          </div>
          <div className="grid min-w-0 gap-1.5">
            <Label htmlFor="payments-to">To</Label>
            <Input id="payments-to" type="date" value={filters.to} min={filters.from || undefined} onChange={(event) => set('to', event.target.value)} className="h-10 min-w-0" />
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="hidden sm:table-cell">Date</TableHead>
              <TableHead>Member</TableHead>
              <TableHead className="hidden md:table-cell">Where</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="hidden text-right xl:table-cell">You receive</TableHead>
              <TableHead className="hidden lg:table-cell">Premium until</TableHead>
              <TableHead className="hidden sm:table-cell">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !page ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" aria-label="Loading payments" />
                </TableCell>
              </TableRow>
            ) : page && page.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={ReceiptText}
                    title={filtered ? 'No payments match' : 'No payments yet'}
                    description={filtered ? 'Try another status, place or date range.' : 'Payments show here as soon as someone buys Premium.'}
                  />
                </TableCell>
              </TableRow>
            ) : (
              page?.items.map((item) => <PaymentRow key={item.reference} item={item} />)
            )}
          </TableBody>
        </Table>

        {page && page.items.length > 0 && (
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {page.items.length} of {page.total}
            </p>
            {page.items.length < page.total && (
              <Button variant="outline" onClick={() => void loadMore()} disabled={loadingMore}>
                {loadingMore && <Loader2 className="animate-spin" />} Show more
              </Button>
            )}
          </div>
        )}
      </section>
    </>
  );
}

function PaymentRow({ item }: { item: Payment }) {
  const status = STATUS[item.status];
  return (
    <TableRow className={item.status === 'successful' ? undefined : 'text-muted-foreground'}>
      <TableCell className="hidden whitespace-nowrap py-3 tabular-nums sm:table-cell">
        {formatDate(item.at)}
        <p className="text-xs text-muted-foreground">{new Date(item.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</p>
      </TableCell>
      <TableCell className="py-3">
        <p className="max-w-[180px] truncate font-medium sm:max-w-[260px]">{item.member.name || item.member.email}</p>
        <p className="max-w-[180px] truncate text-xs text-muted-foreground sm:max-w-[260px]">
          {item.member.name ? item.member.email : null}
          <span className="md:hidden">{item.member.name ? ', ' : ''}{WHERE[item.provider]}</span>
        </p>
        <p className="text-xs tabular-nums text-muted-foreground sm:hidden">{formatDate(item.at)}</p>
      </TableCell>
      <TableCell className="hidden md:table-cell">{WHERE[item.provider]}</TableCell>
      <TableCell className="whitespace-nowrap text-right tabular-nums">
        {item.amountMinor !== null && item.currency ? money(item.amountMinor, item.currency) : <span className="text-muted-foreground" title="Google has not sent the amount for this order. See Play Console.">Not known yet</span>}
        {item.test && <span className="ml-2 rounded-md border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground" title="A sandbox or tester purchase: no money was paid.">Test</span>}
        <p className="text-xs text-muted-foreground sm:hidden">{status.label}</p>
      </TableCell>
      <TableCell className="hidden whitespace-nowrap text-right tabular-nums text-muted-foreground xl:table-cell">
        {item.estimatedMinor !== null && item.currency ? `≈ ${money(item.estimatedMinor, item.currency)}` : ''}
      </TableCell>
      <TableCell className="hidden whitespace-nowrap tabular-nums text-muted-foreground lg:table-cell">
        {item.pass ? formatDate(item.pass.endsAt) : 'None'}
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <span className={cn('inline-flex h-6 items-center whitespace-nowrap rounded-md px-2 text-xs font-medium', status.tone)}>{status.label}</span>
      </TableCell>
    </TableRow>
  );
}

/**
 * Paid passes in the current filters, the money by currency, and about what
 * reaches us after the stores' fees. Test purchases are left out.
 */
function Totals({ page }: { page: PaymentPage | null }) {
  const totals = page?.totals ?? [];
  const passes = totals.reduce((sum, item) => sum + item.count, 0);
  const unknown = totals.find((item) => item.currency === null);
  const byCurrency = totals.filter((item) => item.currency !== null);
  const fee = page?.storeFeePercent ?? 15;

  return (
    <Card className="p-5 sm:p-6">
      <dl className="grid grid-cols-2 gap-6 sm:flex sm:flex-wrap sm:gap-12">
        <Stat label="Paid passes" value={page ? String(passes) : '…'} />
        {byCurrency.map((item) => (
          <Stat
            key={item.currency}
            label={`Paid in ${item.currency}`}
            value={money(item.amountMinor, item.currency!)}
            detail={`You receive about ${money(item.estimatedMinor, item.currency!)}`}
          />
        ))}
      </dl>
      <p className="mt-4 text-[13px] leading-5 text-muted-foreground">
        “You receive” is an estimate: App Store and Google Play payments less the store’s {fee}% fee (and, for Google Play, the tax on the order). Website payments are counted in full, before Novac’s fee. The exact amounts are in App Store Connect, Play Console and Novac.
      </p>
      {unknown && (
        <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
          {unknown.count} Google Play {unknown.count === 1 ? 'payment is' : 'payments are'} counted without an amount: Google has not sent it yet.
        </p>
      )}
      <p className="mt-1 text-[13px] leading-5 text-muted-foreground">Test purchases are listed but not counted.</p>
    </Card>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div>
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
      {detail && <dd className="mt-0.5 text-[13px] tabular-nums text-muted-foreground">{detail}</dd>}
    </div>
  );
}
