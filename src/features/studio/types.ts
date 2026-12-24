export type Day = {
  id: string;
  dayNumber: number;
  title: string;
  scriptureReference: string | null;
  keyVerse: string | null;
  bodyDocument: Record<string, unknown> | null;
  youtubeUrl: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  prayer: string | null;
  reflectionPrompt: string | null;
  releaseAt: string | null;
};

/** One devotion on one calendar date. */
export type PlanDay = Day & { date: string; status: 'draft' | 'published' | 'scheduled' | 'archived' };

/** A month of the plan: "2026-12". */
export type PlanMonth = {
  month: string;
  title: string;
  status: string;
  timezone: string | null;
  days: PlanDay[];
};

export type MonthSummary = { month: string; title: string; status: string; written: number; published: number };

export type Member = { id: string; email: string; displayName: string; roles: string[] };

export type AdminRole = 'super_admin' | 'admin';

export type TeamMember = {
  id: string;
  email: string;
  displayName: string | null;
  status: string;
  lastLoginAt: string | null;
  roles: AdminRole[];
};

export type Invitation = {
  id: string;
  email: string;
  role: AdminRole;
  expiresAt: string;
  createdAt: string;
  invitedBy: string | null;
  expired: boolean;
};

export type View = 'overview' | 'plan' | 'members' | 'payments' | 'team' | 'app-version';

export type PaymentProvider = 'novac' | 'apple' | 'google';
export type PaymentStatus = 'pending' | 'successful' | 'failed' | 'abandoned' | 'reversed' | 'refunded';
export type PaymentFilter = 'paid' | 'refunded' | 'unfinished' | 'all';

/** One payment for a 30-day pass, on the website (Novac) or in the app. */
export type Payment = {
  reference: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  /** What the member paid, in kobo or cents; null while the store has not said. */
  amountMinor: number | null;
  currency: string | null;
  /** The tax inside the amount, where the store reports it (Google Play). */
  taxMinor: number | null;
  /** About what reaches us: less the store's tax and fee. Website payments count in full. */
  estimatedMinor: number | null;
  /** A sandbox or tester purchase: free, and left out of the totals. */
  test: boolean;
  at: string;
  member: { id: string; email: string; name: string | null };
  pass: { startsAt: string; endsAt: string } | null;
};

export type PaymentPage = {
  total: number;
  limit: number;
  offset: number;
  storeFeePercent: number;
  totals: { currency: string | null; count: number; amountMinor: number; estimatedMinor: number }[];
  items: Payment[];
};

export type MemberAccessFilter = 'all' | 'premium' | 'none';

/** Someone with an account, on the Members page. */
export type AccountMember = {
  id: string;
  email: string;
  name: string | null;
  country: string | null;
  status: string;
  joinedAt: string;
  lastSeenInAppAt: string | null;
  /** Premium now: until when, counting passes lined up after this one. Null without it. */
  access: { until: string; noEnd: boolean } | null;
};

export type MemberPage = { total: number; limit: number; offset: number; items: AccountMember[] };

/** One pass a member has had: bought (where) or given by an admin. */
export type MemberPass = {
  id: string;
  startsAt: string;
  endsAt: string;
  noEnd: boolean;
  source: PaymentProvider | 'given';
  test: boolean;
  givenBy: string | null;
  createdAt: string;
};

/** Members and phone app use, for the overview. Days are UTC, oldest first. */
export type PeopleStats = {
  members: number;
  activeLast24Hours: number;
  signupsLast24Hours: number;
  days: { date: string; signups: number; active: number }[];
};

export type AppPlatform = 'ios' | 'android';

export type AppVersionRequirement = {
  platform: AppPlatform;
  minimumVersion: string | null;
  storeUrl: string | null;
  message: string | null;
  updatedAt: string | null;
};

export type AppVersionInput = {
  minimumVersion: string;
  storeUrl: string;
  message: string;
};

export type DayInput = {
  title: string;
  scriptureReference: string | null;
  keyVerse: string | null;
  bodyDocument: { paragraphs: string[] } | null;
  youtubeUrl: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  prayer: string | null;
  reflectionPrompt: string | null;
};

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super admin',
  admin: 'Admin',
};

export const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  admin: 'Writes and publishes devotions.',
  super_admin: 'Everything an admin can do, plus adding and removing admins.',
};
