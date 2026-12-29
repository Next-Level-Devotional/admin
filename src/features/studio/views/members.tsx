'use client';

import { useCallback, useEffect, useState } from 'react';
import { Gift, Infinity as NoEnd, Loader2, Search, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { describe } from '@/features/studio/api';
import { useStudio } from '@/features/studio/studio-provider';
import { EmptyState, PageHeader, formatDate, timeAgo } from '@/features/studio/studio-ui';
import type { AccountMember, MemberAccessFilter, MemberPage, MemberPass } from '@/features/studio/types';

const PAGE_SIZE = 50;

const ACCESS_FILTERS: { value: MemberAccessFilter; label: string }[] = [
  { value: 'all', label: 'Everyone' },
  { value: 'premium', label: 'Has Premium' },
  { value: 'none', label: 'No Premium' },
];

const SOURCE: Record<MemberPass['source'], string> = {
  novac: 'Bought on the website',
  apple: 'Bought in the App Store',
  google: 'Bought on Google Play',
  given: 'Given',
};

type Filters = { q: string; access: MemberAccessFilter };

function queryString(filters: Filters, offset: number) {
  const params = new URLSearchParams({ access: filters.access, limit: String(PAGE_SIZE), offset: String(offset) });
  if (filters.q.trim()) params.set('q', filters.q.trim());
  return params.toString();
}

/** Premium now, worked out from the member's passes the same way the API does. */
function accessOf(passes: MemberPass[]): AccountMember['access'] {
  const now = Date.now();
  const running = passes.some((pass) => Date.parse(pass.startsAt) <= now && now < Date.parse(pass.endsAt));
  if (!running) return null;
  const last = passes.reduce((latest, pass) => (Date.parse(pass.endsAt) > Date.parse(latest.endsAt) ? pass : latest));
  return { until: last.endsAt, noEnd: last.noEnd };
}

function AccessLabel({ access }: { access: AccountMember['access'] }) {
  if (!access) return <span className="text-muted-foreground">None</span>;
  return (
    <span className="inline-flex h-6 items-center whitespace-nowrap rounded-md bg-success-soft px-2 text-xs font-medium text-success">
      {access.noEnd ? 'No end date' : `Until ${formatDate(access.until)}`}
    </span>
  );
}

export function Members() {
  const { request } = useStudio();
  const [filters, setFilters] = useState<Filters>({ q: '', access: 'all' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState<MemberPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<AccountMember | null>(null);

  // Typing in the search box waits for a pause before asking again.
  useEffect(() => {
    const timer = setTimeout(() => setFilters((current) => (current.q === search ? current : { ...current, q: search })), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    request<MemberPage>(`/admin/members?${queryString(filters, 0)}`)
      .then((result) => active && setPage(result))
      .catch((reason: unknown) => active && setError(describe(reason, 'Members could not be loaded.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [filters, request]);

  const loadMore = useCallback(async () => {
    if (!page) return;
    setLoadingMore(true);
    try {
      const next = await request<MemberPage>(`/admin/members?${queryString(filters, page.items.length)}`);
      setPage({ ...next, items: [...page.items, ...next.items] });
    } catch (reason) {
      setError(describe(reason, 'More members could not be loaded.'));
    } finally {
      setLoadingMore(false);
    }
  }, [filters, page, request]);

  /** After access is given or taken back, the row shows it straight away. */
  const updateAccess = useCallback((id: string, access: AccountMember['access']) => {
    setPage((current) => current && { ...current, items: current.items.map((item) => (item.id === id ? { ...item, access } : item)) });
    setOpen((current) => (current?.id === id ? { ...current, access } : current));
  }, []);

  const filtered = filters.q || filters.access !== 'all';

  return (
    <>
      <PageHeader title="Members" description="Everyone with an account. Open a member to give them Premium without paying." />

      <section className="grid gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="grid gap-1.5">
            <Label htmlFor="members-search">Member</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="members-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name or email"
                className="h-10 pl-9"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="members-access">Premium</Label>
            <Select value={filters.access} onValueChange={(value) => setFilters((current) => ({ ...current, access: value as MemberAccessFilter }))}>
              <SelectTrigger id="members-access" className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ACCESS_FILTERS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
              <TableHead>Member</TableHead>
              <TableHead className="hidden md:table-cell">Country</TableHead>
              <TableHead className="hidden sm:table-cell">Joined</TableHead>
              <TableHead className="hidden lg:table-cell">Last in the app</TableHead>
              <TableHead className="hidden sm:table-cell">Premium</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !page ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" aria-label="Loading members" />
                </TableCell>
              </TableRow>
            ) : page && page.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={UserRound}
                    title={filtered ? 'No members match' : 'No members yet'}
                    description={filtered ? 'Try another name, email or Premium filter.' : 'Members show here as soon as someone signs up.'}
                  />
                </TableCell>
              </TableRow>
            ) : (
              page?.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="py-3">
                    <p className="max-w-[200px] truncate font-medium sm:max-w-[300px]">{item.name || item.email}</p>
                    {item.name && <p className="max-w-[200px] truncate text-xs text-muted-foreground sm:max-w-[300px]">{item.email}</p>}
                    <div className="mt-1.5 sm:hidden">
                      <AccessLabel access={item.access} />
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{item.country ?? ''}</TableCell>
                  <TableCell className="hidden whitespace-nowrap tabular-nums text-muted-foreground sm:table-cell">{formatDate(item.joinedAt)}</TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{item.lastSeenInAppAt ? timeAgo(item.lastSeenInAppAt) : 'Never'}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <AccessLabel access={item.access} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => setOpen(item)}>
                      Open
                    </Button>
                  </TableCell>
                </TableRow>
              ))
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

      <MemberSheet member={open} onClose={() => setOpen(null)} onAccess={updateAccess} />
    </>
  );
}

type Confirm = { kind: 'no_end' } | { kind: 'take_back'; pass: MemberPass };

/** One member: their passes, bought or given, and buttons to give or take back access. */
function MemberSheet({
  member,
  onClose,
  onAccess,
}: {
  member: AccountMember | null;
  onClose: () => void;
  onAccess: (id: string, access: AccountMember['access']) => void;
}) {
  const { request } = useStudio();
  const [passes, setPasses] = useState<MemberPass[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const memberId = member?.id;

  useEffect(() => {
    if (!memberId) return;
    let active = true;
    setPasses(null);
    request<{ items: MemberPass[] }>(`/admin/members/${memberId}/passes`)
      .then((result) => active && setPasses(result.items))
      .catch((reason: unknown) => active && toast.error(describe(reason, 'This member’s Premium could not be loaded.')));
    return () => {
      active = false;
    };
  }, [memberId, request]);

  const change = async (run: () => Promise<{ items: MemberPass[] }>, done: string) => {
    if (!memberId) return;
    setBusy(true);
    try {
      const result = await run();
      setPasses(result.items);
      onAccess(memberId, accessOf(result.items));
      toast.success(done);
    } catch (reason) {
      toast.error(describe(reason, 'That did not work. Try again.'));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const give = (length: 'days' | 'no_end') =>
    change(
      () => request(`/admin/members/${memberId}/passes`, { method: 'POST', body: JSON.stringify({ length }) }),
      length === 'days' ? 'Gave 30 days of Premium.' : 'Gave Premium with no end date.',
    );
  const takeBack = (pass: MemberPass) =>
    change(() => request(`/admin/members/${memberId}/passes/${pass.id}`, { method: 'DELETE' }), 'Took back the given Premium.');

  const noEnd = member?.access?.noEnd ?? false;
  const name = member ? member.name || member.email : '';

  return (
    <Sheet open={member !== null} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="flex w-full flex-col gap-6 overflow-y-auto sm:max-w-md">
        <SheetHeader className="text-left">
          <SheetTitle className="text-lg font-semibold">{name}</SheetTitle>
          <SheetDescription>
            {member?.name ? `${member.email}. ` : ''}
            {member ? `Joined ${formatDate(member.joinedAt)}.` : ''}
          </SheetDescription>
        </SheetHeader>

        <div className="grid gap-2">
          <p className="text-sm font-medium">Premium now</p>
          <div>
            <AccessLabel access={member?.access ?? null} />
          </div>
        </div>

        <div className="grid gap-2">
          <p className="text-sm font-medium">Give Premium</p>
          <p className="text-[13px] leading-5 text-muted-foreground">
            Free for the member. It shows in the app straight away and never appears in Payments.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={() => void give('days')} disabled={busy || noEnd}>
              {busy ? <Loader2 className="animate-spin" /> : <Gift />} Give 30 days
            </Button>
            <Button variant="outline" onClick={() => setConfirm({ kind: 'no_end' })} disabled={busy || noEnd}>
              <NoEnd /> Give with no end date
            </Button>
          </div>
          {noEnd && <p className="text-[13px] leading-5 text-muted-foreground">This member already has Premium with no end date.</p>}
        </div>

        <div className="grid gap-2">
          <p className="text-sm font-medium">History</p>
          {passes === null ? (
            <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading Premium history" />
          ) : passes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No Premium yet.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {passes.map((pass) => (
                <li key={pass.id} className="flex items-start justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium tabular-nums">
                      {formatDate(pass.startsAt)} to {pass.noEnd ? 'no end date' : formatDate(pass.endsAt)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {SOURCE[pass.source]}
                      {pass.source === 'given' && pass.givenBy ? ` by ${pass.givenBy}` : ''}
                      {pass.test ? ' (test)' : ''}
                    </p>
                  </div>
                  {pass.source === 'given' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      disabled={busy}
                      onClick={() => setConfirm({ kind: 'take_back', pass })}
                    >
                      Take back
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>

      <AlertDialog open={confirm !== null} onOpenChange={(next) => !next && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.kind === 'no_end' ? 'Give Premium with no end date?' : 'Take back this Premium?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === 'no_end'
                ? `${name} can read every devotion until you take it back here.`
                : `${name} loses the days it gave, including devotions they already opened with it. Premium they bought stays.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                if (confirm?.kind === 'no_end') void give('no_end');
                else if (confirm) void takeBack(confirm.pass);
              }}
            >
              {busy && <Loader2 className="animate-spin" />}
              {confirm?.kind === 'no_end' ? 'Give with no end date' : 'Take back'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sheet>
  );
}
