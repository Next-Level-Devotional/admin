import type { View } from '@/features/studio/types';

/**
 * Each studio section is its own page. These are the addresses on the admin
 * site, where the middleware serves /plan from /admin/plan.
 */
export const VIEW_PATHS: Record<View, string> = {
  overview: '/',
  plan: '/plan',
  members: '/members',
  payments: '/payments',
  team: '/team',
  'app-version': '/app-version',
};

/** The section a page address shows, with or without the /admin prefix. */
export function viewForPath(pathname: string | null): View {
  const path = (pathname ?? '/').replace(/^\/admin(?=\/|$)/, '').replace(/\/+$/, '') || '/';
  const match = (Object.entries(VIEW_PATHS) as [View, string][]).find(([, value]) => value === path);
  return match ? match[0] : 'overview';
}
