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

export type View = 'overview' | 'plan' | 'team' | 'app-version';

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
