'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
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
import { buttonVariants } from '@/components/ui/button';
import {
  ACCESS_TOKEN_RENEW_MS,
  API_BASE,
  CLIENT_HEADERS,
  describe,
  errorMessage,
  fetchApi,
  readResponse,
} from '@/features/studio/api';
import type {
  AppVersionInput,
  AppVersionRequirement,
  PeopleStats,
  DayInput,
  Invitation,
  Member,
  MonthSummary,
  PlanDay,
  PlanMonth,
  TeamMember,
  View,
} from '@/features/studio/types';
import { VIEW_PATHS, viewForPath } from '@/features/studio/routes';
import type { DayPayload } from '@/lib/devotion-import';
import { addDays, dateLabel, monthLabel, monthOf, todayKey } from '@/lib/plan-dates';

type ConfirmOptions = {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
};

/** The writer's time zone; a new month opens its days at midnight here. */
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

function useStudioState() {
  const [token, setToken] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(true);
  const refreshInFlight = useRef<Promise<string | null> | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [signInError, setSignInError] = useState('');

  // The section comes from the page address: each section is its own page.
  const router = useRouter();
  const view = viewForPath(usePathname());
  const [months, setMonths] = useState<MonthSummary[]>([]);
  /** Today and the six days after it, for the overview. */
  const [upcoming, setUpcoming] = useState<PlanDay[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [appVersions, setAppVersions] = useState<AppVersionRequirement[]>([]);
  const [people, setPeople] = useState<PeopleStats | null>(null);

  const [planMonth, setPlanMonth] = useState(() => monthOf(todayKey()));
  const [plan, setPlan] = useState<PlanMonth | null>(null);
  const [openDate, setOpenDate] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<
    (ConfirmOptions & { resolve: (ok: boolean) => void }) | null
  >(null);

  const endSession = useCallback(() => {
    setToken(null);
    setMember(null);
    setPlan(null);
    setOpenDate(null);
  }, []);

  /**
   * Exchanges the refresh cookie for a new access token. Concurrent callers
   * share one request, because each refresh rotates the cookie and a second
   * use of the old one would be treated as token theft.
   */
  const refreshSession = useCallback((): Promise<string | null> => {
    if (!refreshInFlight.current) {
      refreshInFlight.current = (async () => {
        try {
          const response = await fetch(`${API_BASE}/auth/refresh`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json', ...CLIENT_HEADERS },
            body: '{}',
          });
          if (!response.ok) return null;
          const data = (await response.json()) as { accessToken: string };
          setToken(data.accessToken);
          return data.accessToken;
        } catch {
          return null;
        } finally {
          refreshInFlight.current = null;
        }
      })();
    }
    return refreshInFlight.current;
  }, []);

  const request = useCallback(
    async <T,>(path: string, options: RequestInit = {}, accessToken = token): Promise<T> => {
      const send = (bearer: string | null) =>
        fetchApi(`${API_BASE}${path}`, {
          ...options,
          credentials: 'same-origin',
          headers: {
            ...(options.body && !(options.body instanceof FormData)
              ? { 'content-type': 'application/json' }
              : {}),
            ...CLIENT_HEADERS,
            ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
            ...options.headers,
          },
        });
      let response = await send(accessToken);
      // An expired access token gets one silent renewal and retry.
      if (response.status === 401 && accessToken) {
        const renewed = await refreshSession();
        if (renewed) response = await send(renewed);
      }
      const data = await readResponse(response);
      if (!response.ok) {
        const message = errorMessage(
          data,
          `Request failed (${response.status} ${response.statusText}).`.replace(' )', ')'),
        );
        if (
          accessToken &&
          (response.status === 401 || message.includes('Administrator session expired'))
        ) {
          endSession();
        }
        throw new Error(message);
      }
      return data as T;
    },
    [endSession, refreshSession, token],
  );

  const roles = useMemo(() => member?.roles ?? [], [member]);
  const isAdmin = roles.includes('admin');

  const loadMonths = useCallback(async () => {
    try {
      const first = todayKey();
      const last = addDays(first, 6);
      const spanned = [...new Set([monthOf(first), monthOf(last)])];
      const [nextMonths, ...plans] = await Promise.all([
        request<MonthSummary[]>('/admin/plan/months'),
        ...spanned.map((month) => request<PlanMonth>(`/admin/plan?month=${month}`)),
      ]);
      setMonths(nextMonths);
      setUpcoming(plans.flatMap((item) => item.days).filter((day) => day.date >= first && day.date <= last));
    } catch {
      // The overview keeps the counts it has.
    }
  }, [request]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const me = await request<Member>('/auth/me');
      if (!me.roles.includes('admin')) {
        // Revoke the member session so its cookie can't restore it on reload.
        await request('/auth/logout', { method: 'POST', body: '{}' }, null).catch(() => undefined);
        endSession();
        setSignInError('This account does not have admin access.');
        return;
      }
      const [, nextTeam, nextInvites, nextVersions, nextPeople] =
        await Promise.all([
          loadMonths(),
          request<{ items: TeamMember[] }>('/admin/team'),
          request<{ items: Invitation[] }>('/admin/team/invitations'),
          request<AppVersionRequirement[]>('/admin/app-versions'),
          request<PeopleStats>('/admin/stats/people'),
        ]);
      setMember(me);
      setTeam(nextTeam.items);
      setInvitations(nextInvites.items);
      setAppVersions(nextVersions);
      setPeople(nextPeople);
    } catch (error) {
      toast.error(describe(error, 'Unable to load the dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [endSession, loadMonths, request, token]);

  // Restore the session from the refresh cookie after a page load.
  useEffect(() => {
    void refreshSession().finally(() => setRestoring(false));
  }, [refreshSession]);

  // Renew the access token before it expires while the dashboard is open.
  useEffect(() => {
    if (!token) return;
    const timer = window.setTimeout(() => {
      void refreshSession().then((renewed) => {
        if (!renewed) {
          endSession();
          setSignInError('Your session ended. Sign in again.');
        }
      });
    }, ACCESS_TOKEN_RENEW_MS);
    return () => window.clearTimeout(timer);
  }, [endSession, refreshSession, token]);

  useEffect(() => {
    if (token) void load();
  }, [load, token]);

  const monthRef = useRef(planMonth);
  monthRef.current = planMonth;
  const loadPlan = useCallback(
    async (month: string) => {
      try {
        const next = await request<PlanMonth>(`/admin/plan?month=${month}`);
        // Ignore a slow answer for a month the writer has already left.
        if (month === monthRef.current) setPlan(next);
      } catch (error) {
        toast.error(describe(error, 'Unable to load this month.'));
      }
    },
    [request],
  );


  useEffect(() => {
    if (token) void loadPlan(planMonth);
  }, [loadPlan, planMonth, token]);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setConfirmState({ ...options, resolve })),
    [],
  );

  /** Runs an action with the busy flag; reports failures as a toast. */
  const run = useCallback(
    async <T,>(fallback: string, action: () => Promise<T>): Promise<T | undefined> => {
      setBusy(true);
      try {
        return await action();
      } catch (error) {
        toast.error(describe(error, fallback));
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const setView = useCallback(
    (next: View) => {
      setOpenDate(null);
      router.push(VIEW_PATHS[next]);
    },
    [router],
  );

  /** Opens the plan on a date's month, with that day's editor open. */
  const openDay = useCallback(
    (date: string | null) => {
      if (view !== 'plan') router.push(VIEW_PATHS.plan);
      if (date) setPlanMonth(monthOf(date));
      setOpenDate(date);
    },
    [router, view],
  );

  async function signIn(email: string, password: string) {
    setSignInError('');
    setBusy(true);
    try {
      const result = await request<{ accessToken?: string; member: Member }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password, deviceId: 'nld-admin-web' }),
        },
        null,
      );
      if (!result.accessToken) throw new Error('The sign-in response did not include an access token.');
      setMember({ ...result.member, roles: [] });
      setToken(result.accessToken);
      return true;
    } catch (error) {
      setSignInError(describe(error, 'Unable to sign in.'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      // The refresh cookie identifies the session, so sign-out works even
      // after the access token has expired. The API also clears the cookie.
      await request('/auth/logout', { method: 'POST', body: '{}' }, null);
    } catch (error) {
      toast.error(`Signed out here, but the server session could not be ended: ${describe(error, '')}`);
    }
    endSession();
    setMonths([]);
  }

  /** Puts saved days into the open month, if they belong to it. */
  const mergeDays = (saved: PlanDay[]) =>
    setPlan((current) => {
      if (!current) return current;
      const mine = saved.filter((day) => monthOf(day.date) === current.month);
      if (!mine.length) return current;
      const dates = new Set(mine.map((day) => day.date));
      const days = [...current.days.filter((day) => !dates.has(day.date)), ...mine].sort((a, b) => a.date.localeCompare(b.date));
      return { ...current, days };
    });

  const saveDay = (date: string, input: DayInput) =>
    run('Unable to save this day.', async () => {
      const saved = await request<PlanDay>(`/admin/plan/days/${date}`, {
        method: 'PUT',
        body: JSON.stringify({ ...input, timezone: timeZone() }),
      });
      mergeDays([saved]);
      void loadMonths();
      toast.success(saved.status === 'published' ? `${dateLabel(date, 'short')} saved and updated in the app` : `${dateLabel(date, 'short')} saved`);
      return saved;
    });

  const deleteDay = async (date: string) => {
    const ok = await confirm({
      title: `Delete the devotion for ${dateLabel(date)}?`,
      description: 'Its text and media links are removed. If it is in the app, it disappears from there too.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return false;
    const done = await run('Unable to delete this day.', async () => {
      await request(`/admin/plan/days/${date}`, { method: 'DELETE' });
      setPlan((current) => (current ? { ...current, days: current.days.filter((day) => day.date !== date) } : current));
      void loadMonths();
      toast.success(`${dateLabel(date, 'short')} deleted`);
      return true;
    });
    return Boolean(done);
  };

  /** Sends days to the app; each one opens on its own date. */
  const publishDays = async (dates: string[], { ask = true } = {}) => {
    if (!dates.length) return false;
    const one = dates.length === 1;
    if (
      ask &&
      !(await confirm({
        title: one ? `Publish ${dateLabel(dates[0])}?` : `Publish ${dates.length} days?`,
        description: one
          ? 'It appears in the app on its date. You can still edit it afterwards.'
          : 'Each day appears in the app on its own date. You can still edit them afterwards.',
        confirmLabel: 'Publish',
      }))
    ) {
      return false;
    }
    const done = await run('Unable to publish.', async () => {
      const changed = await request<PlanDay[]>('/admin/plan/publish', { method: 'POST', body: JSON.stringify({ dates }) });
      mergeDays(changed);
      void loadMonths();
      toast.success(one ? `${dateLabel(dates[0], 'short')} is published` : `${dates.length} days published`);
      return true;
    });
    return Boolean(done);
  };

  const unpublishDays = async (dates: string[]) => {
    const ok = await confirm({
      title: dates.length === 1 ? `Take ${dateLabel(dates[0])} out of the app?` : `Take ${dates.length} days out of the app?`,
      description: 'Members stop seeing it. It stays here as a draft.',
      confirmLabel: 'Unpublish',
    });
    if (!ok) return false;
    const done = await run('Unable to unpublish.', async () => {
      const changed = await request<PlanDay[]>('/admin/plan/unpublish', { method: 'POST', body: JSON.stringify({ dates }) });
      mergeDays(changed);
      void loadMonths();
      toast.success('Moved back to drafts');
      return true;
    });
    return Boolean(done);
  };

  const uploadMedia = (file: File) =>
    run('Unable to upload this file.', async () => {
      const form = new FormData();
      form.append('file', file);
      const uploaded = await request<{ secureUrl: string }>('/admin/media/upload', {
        method: 'POST',
        body: form,
      });
      return uploaded.secureUrl;
    });

  const importDays = (days: DayPayload[]) =>
    run('Unable to import these days.', async () => {
      const saved = await request<PlanDay[]>('/admin/plan/days', {
        method: 'PUT',
        body: JSON.stringify({ days, timezone: timeZone() }),
      });
      mergeDays(saved);
      void loadMonths();
      const months = new Set(days.map((day) => monthOf(day.date)));
      toast.success(`Imported ${days.length} day${days.length === 1 ? '' : 's'}`, {
        description: months.size > 1 ? `Across ${[...months].sort().map((month) => monthLabel(month, 'short')).join(', ')}.` : undefined,
      });
      return true;
    });

  const invite = (email: string, resend = false) =>
    run('Unable to send the invitation.', async () => {
      await request('/admin/team/invitations', { method: 'POST', body: JSON.stringify({ email }) });
      toast.success(resend ? 'New invitation sent' : `Invitation sent to ${email}`, {
        description: resend ? 'The previous link no longer works.' : 'The link works once and expires in 7 days.',
      });
      await load();
      return true;
    });

  const cancelInvitation = async (invitation: Invitation) => {
    if (
      !(await confirm({
        title: 'Cancel this invitation?',
        description: `The link sent to ${invitation.email} will stop working.`,
        confirmLabel: 'Cancel invitation',
        destructive: true,
      }))
    ) {
      return;
    }
    await run('Unable to cancel the invitation.', async () => {
      await request(`/admin/team/invitations/${invitation.id}`, { method: 'DELETE' });
      toast.success('Invitation cancelled');
      await load();
    });
  };

  const saveAppVersion = (platform: AppVersionRequirement['platform'], input: AppVersionInput) =>
    run('Unable to save the app version.', async () => {
      const saved = await request<AppVersionRequirement>(`/admin/app-versions/${platform}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      });
      setAppVersions((current) => current.map((item) => (item.platform === platform ? saved : item)));
      toast.success(
        saved.minimumVersion
          ? `Versions older than ${saved.minimumVersion} must now update`
          : 'Every version can open the app again',
      );
      return true;
    });

  const removeAdmin = async (person: TeamMember) => {
    const name = person.displayName || person.email;
    if (
      !(await confirm({
        title: `Remove ${name} from the team?`,
        description: 'They can no longer use the dashboard. Their member account stays.',
        confirmLabel: 'Remove',
        destructive: true,
      }))
    ) {
      return;
    }
    await run('Unable to remove this admin.', async () => {
      await request(`/admin/team/${person.id}`, { method: 'DELETE' });
      toast.success(`${name} removed from the team`);
      await load();
    });
  };

  const sendPasswordReset = async (person: TeamMember) => {
    const name = person.displayName || person.email;
    if (
      !(await confirm({
        title: `Send ${name} a password reset link?`,
        description: `We'll email ${person.email} a link to choose a new password. It works once and expires in 24 hours. Their current password keeps working until they use it.`,
        confirmLabel: 'Send link',
      }))
    ) {
      return;
    }
    await run('Unable to send the reset link.', async () => {
      await request(`/admin/team/${person.id}/password-reset`, { method: 'POST' });
      toast.success(`Reset link sent to ${person.email}`);
    });
  };

  const confirmDialog = (
    <AlertDialog
      open={Boolean(confirmState)}
      onOpenChange={(open) => {
        if (!open && confirmState) {
          confirmState.resolve(false);
          setConfirmState(null);
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirmState?.title}</AlertDialogTitle>
          <AlertDialogDescription>{confirmState?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Go back</AlertDialogCancel>
          <AlertDialogAction
            className={confirmState?.destructive ? buttonVariants({ variant: 'destructive' }) : undefined}
            onClick={() => {
              confirmState?.resolve(true);
              setConfirmState(null);
            }}
          >
            {confirmState?.confirmLabel ?? 'Continue'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return {
    token,
    restoring,
    member,
    roles,
    isAdmin,
    busy,
    loading,
    signInError,
    setSignInError,
    request,
    view,
    setView,
    months,
    upcoming,
    team,
    invitations,
    appVersions,
    saveAppVersion,
    people,
    planMonth,
    setPlanMonth,
    plan,
    openDate,
    setOpenDate,
    openDay,
    load,
    signIn,
    signOut,
    saveDay,
    deleteDay,
    publishDays,
    unpublishDays,
    uploadMedia,
    importDays,
    invite,
    cancelInvitation,
    removeAdmin,
    sendPasswordReset,
    confirm,
    confirmDialog,
  };
}

export type Studio = ReturnType<typeof useStudioState>;

const StudioContext = createContext<Studio | null>(null);

export function StudioProvider({ children }: { children: ReactNode }) {
  const studio = useStudioState();
  return (
    <StudioContext.Provider value={studio}>
      {children}
      {studio.confirmDialog}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const studio = useContext(StudioContext);
  if (!studio) throw new Error('useStudio must be used inside StudioProvider');
  return studio;
}
