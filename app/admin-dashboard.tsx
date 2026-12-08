'use client';

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Image from 'next/image';

// Requests go through this site's own `/backend` path, which next.config.mjs
// proxies to the API. Keeping them same-origin lets the session's refresh
// token live in an HttpOnly, SameSite=Strict cookie that scripts cannot read.
const API_BASE = '/backend';
const API_DISPLAY_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'
).replace(/\/$/, '');
// Tells the API to use the refresh cookie instead of returning the token.
const CLIENT_HEADERS = { 'x-nld-client': 'web' } as const;
// Renew the 15-minute access token a minute before it expires.
const ACCESS_TOKEN_RENEW_MS = 14 * 60 * 1000;

type TokenResponse = {
  accessToken: string;
  member: { id: string; email: string; displayName: string };
};

type Edition = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: 'draft' | 'scheduled' | 'published' | 'archived';
  startsOn: string | null;
  timezone: string;
  publishedAt: string | null;
  dayCount: number;
};

type Day = {
  id: string;
  dayNumber: number;
  title: string;
  scriptureReference: string | null;
  bodyDocument: Record<string, unknown> | null;
  youtubeUrl: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  prayer: string | null;
  reflectionPrompt: string | null;
  releaseAt: string | null;
};

type EditionDetail = Edition & { days: Day[] };

type StoreProduct = {
  id: string;
  editionId: string;
  editionTitle: string;
  platform: 'apple' | 'google';
  productIdentifier: string;
  active: boolean;
};

type ModerationReport = {
  id: string;
  reporterDisplayName: string;
  targetType: 'question' | 'answer' | 'learning' | 'learning_comment' | 'user';
  targetId: string;
  reasonCode: string;
  details: string | null;
  status: string;
  createdAt: string;
  targetContent: {
    title?: string | null;
    body?: string | null;
    displayName?: string | null;
  };
};

type ModerationLearning = {
  id: string;
  devotionalDayId: string;
  title: string;
  body: string;
  status: string;
  createdAt: string;
  authorDisplayName: string;
};

type Member = {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
};

type DayForm = {
  title: string;
  scriptureReference: string;
  bodyDocument: string;
  youtubeUrl: string;
  imageUrl: string;
  videoUrl: string;
  prayer: string;
  reflectionPrompt: string;
  releaseAt: string;
};

function errorMessage(data: unknown, fallback: string) {
  if (data && typeof data === 'object' && 'message' in data) {
    const message = data.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.join(' ');
  }
  return fallback;
}

function localDateTime(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function emptyDay(): DayForm {
  return {
    title: '',
    scriptureReference: '',
    bodyDocument: '{\n  "paragraphs": [""]\n}',
    youtubeUrl: '',
    imageUrl: '',
    videoUrl: '',
    prayer: '',
    reflectionPrompt: '',
    releaseAt: '',
  };
}

export default function AdminDashboard() {
  const [token, setToken] = useState<string | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);
  const refreshInFlight = useRef<Promise<string | null> | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [mfaSetupRequired, setMfaSetupRequired] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState<string | null>(null);
  const [enrollmentChallenge, setEnrollmentChallenge] = useState<string | null>(
    null,
  );
  const [enrollmentSecret, setEnrollmentSecret] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  // Freshly issued codes, shown once after enrollment or regeneration.
  const [issuedRecoveryCodes, setIssuedRecoveryCodes] = useState<
    string[] | null
  >(null);
  const [recoveryPanelOpen, setRecoveryPanelOpen] = useState(false);
  const [recoveryRemaining, setRecoveryRemaining] = useState<number | null>(
    null,
  );
  const [regenerateCode, setRegenerateCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState<'image' | 'video' | null>(
    null,
  );
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [editions, setEditions] = useState<Edition[]>([]);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [moderationReports, setModerationReports] = useState<
    ModerationReport[]
  >([]);
  const [moderationLearnings, setModerationLearnings] = useState<
    ModerationLearning[]
  >([]);
  const [activeWorkspace, setActiveWorkspace] = useState<
    'content' | 'moderation'
  >('content');
  const [reportFilter, setReportFilter] = useState('open');
  const [learningFilter, setLearningFilter] = useState('pending_review');
  const [moderationReason, setModerationReason] = useState('');
  const [selectedEditionId, setSelectedEditionId] = useState('');
  const [detail, setDetail] = useState<EditionDetail | null>(null);
  const [selectedDayNumber, setSelectedDayNumber] = useState(1);
  const [dayForm, setDayForm] = useState<DayForm>(emptyDay());
  const [publishAt, setPublishAt] = useState('');
  const [editionForm, setEditionForm] = useState({
    title: '',
    slug: '',
    description: '',
    startsOn: '',
    timezone: 'UTC',
  });
  const [productForm, setProductForm] = useState({
    editionId: '',
    platform: 'apple' as 'apple' | 'google',
    productIdentifier: '',
  });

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
          const data = (await response.json()) as TokenResponse;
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
    async <T,>(
      path: string,
      options: RequestInit = {},
      accessToken = token,
    ): Promise<T> => {
      const send = (bearer: string | null) =>
        fetch(`${API_BASE}${path}`, {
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
      const text = await response.text();
      const data = text ? JSON.parse(text) : null;
      if (!response.ok) {
        const message = errorMessage(data, `Request failed (${response.status}).`);
        if (
          accessToken &&
          (response.status === 401 ||
            message.includes('Recent administrator MFA verification required'))
        ) {
          setToken(null);
          setMember(null);
        }
        throw new Error(message);
      }
      return data as T;
    },
    [token],
  );

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setFailure('');
    try {
      const currentMember = await request<Member>('/auth/me');
      const canManageContent = currentMember.roles.some((role) =>
        ['content_admin', 'super_admin'].includes(role),
      );
      const canModerate = currentMember.roles.some((role) =>
        ['moderator', 'super_admin'].includes(role),
      );
      if (!canManageContent && !canModerate) {
        // Revoke the member session so its cookie can't restore it on reload.
        await request('/auth/logout', { method: 'POST', body: '{}' }, null).catch(
          () => undefined,
        );
        setToken(null);
        setMember(null);
        throw new Error('This account does not have administration access.');
      }
      let currentEditions: Edition[] = [];
      let currentProducts: StoreProduct[] = [];
      let currentReports: ModerationReport[] = [];
      let currentLearnings: ModerationLearning[] = [];
      if (canManageContent) {
        [currentEditions, currentProducts] = await Promise.all([
          request<Edition[]>('/admin/editions'),
          request<StoreProduct[]>('/admin/store-products'),
        ]);
      }
      if (canModerate) {
        [currentReports, currentLearnings] = await Promise.all([
          request<ModerationReport[]>(
            `/community/moderation/reports?status=${reportFilter}`,
          ),
          request<ModerationLearning[]>(
            `/community/moderation/learnings?status=${learningFilter}`,
          ),
        ]);
      }
      setMember(currentMember);
      setEditions(currentEditions);
      setProducts(currentProducts);
      setModerationReports(currentReports);
      setModerationLearnings(currentLearnings);
      setActiveWorkspace((current) =>
        current === 'moderation' && canModerate
          ? 'moderation'
          : canManageContent
            ? 'content'
            : 'moderation',
      );
      setSelectedEditionId((current) => {
        const match = currentEditions.find((edition) => edition.id === current);
        return match?.id ?? currentEditions[0]?.id ?? '';
      });
      setProductForm((current) => ({
        ...current,
        editionId:
          currentEditions.find((edition) => edition.id === current.editionId)
            ?.id ?? currentEditions[0]?.id ?? '',
      }));
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to load administration data.',
      );
    } finally {
      setBusy(false);
    }
  }, [learningFilter, reportFilter, request, token]);

  // Restore the session from the refresh cookie after a page load.
  useEffect(() => {
    void refreshSession().finally(() => setRestoringSession(false));
  }, [refreshSession]);

  // Renew the access token before it expires while the dashboard is open.
  useEffect(() => {
    if (!token) return;
    const timer = window.setTimeout(() => {
      void refreshSession().then((renewed) => {
        if (!renewed) {
          setToken(null);
          setMember(null);
          setNotice('Your session ended. Sign in again.');
        }
      });
    }, ACCESS_TOKEN_RENEW_MS);
    return () => window.clearTimeout(timer);
  }, [refreshSession, token]);

  useEffect(() => {
    if (token) void loadDashboard();
  }, [loadDashboard, token]);

  useEffect(() => {
    if (!token || !selectedEditionId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setFailure('');
    request<EditionDetail>(`/admin/editions/${selectedEditionId}`)
      .then((edition) => {
        if (!cancelled) setDetail(edition);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setFailure(
            error instanceof Error ? error.message : 'Unable to load this edition.',
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [request, selectedEditionId, token]);

  useEffect(() => {
    const savedDay = detail?.days.find(
      (day) => day.dayNumber === selectedDayNumber,
    );
    setDayForm(
      savedDay
        ? {
            title: savedDay.title,
            scriptureReference: savedDay.scriptureReference ?? '',
            bodyDocument: JSON.stringify(savedDay.bodyDocument ?? {}, null, 2),
            youtubeUrl: savedDay.youtubeUrl ?? '',
            imageUrl: savedDay.imageUrl ?? '',
            videoUrl: savedDay.videoUrl ?? '',
            prayer: savedDay.prayer ?? '',
            reflectionPrompt: savedDay.reflectionPrompt ?? '',
            releaseAt: localDateTime(savedDay.releaseAt),
          }
        : emptyDay(),
    );
  }, [detail, selectedDayNumber]);

  const selectedEdition = useMemo(
    () => editions.find((edition) => edition.id === selectedEditionId),
    [editions, selectedEditionId],
  );

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginBusy(true);
    setFailure('');
    try {
      const result = await request<{
        accessToken?: string;
        mfaRequired?: boolean;
        mfaSetupRequired?: boolean;
        challengeToken?: string;
        member: { id: string; email: string; displayName: string };
      }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password, deviceId: 'nld-admin-web' }),
        },
        null,
      );
      if (result.mfaSetupRequired) {
        setMfaSetupRequired(true);
        setNotice('Set up an authenticator app to secure administrator access.');
        return;
      }
      if (result.mfaRequired && result.challengeToken) {
        setMfaChallenge(result.challengeToken);
        setNotice('Enter the current code from your authenticator app.');
        return;
      }
      if (!result.accessToken) {
        throw new Error('The sign-in response did not include an access token.');
      }
      setToken(result.accessToken);
      setMember({
        ...result.member,
        roles: [],
      });
      setPassword('');
      setNotice(`Signed in as ${result.member.email}.`);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to sign in.');
    } finally {
      setLoginBusy(false);
    }
  }

  async function beginMfaEnrollment() {
    setLoginBusy(true);
    setFailure('');
    setNotice('');
    try {
      const result = await request<{
        challengeToken: string;
        secret: string;
        otpauthUri: string;
        expiresAt: string;
      }>(
        '/auth/admin-mfa/enroll',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        },
        null,
      );
      setEnrollmentChallenge(result.challengeToken);
      setEnrollmentSecret(result.secret);
      setNotice('Add this secret to your authenticator app, then verify a code.');
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to start MFA setup.',
      );
    } finally {
      setLoginBusy(false);
    }
  }

  async function confirmMfaEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enrollmentChallenge) return;
    setLoginBusy(true);
    setFailure('');
    try {
      const confirmed = await request<{ recoveryCodes: string[] }>(
        '/auth/admin-mfa/confirm',
        {
          method: 'POST',
          body: JSON.stringify({
            challengeToken: enrollmentChallenge,
            code: mfaCode,
          }),
        },
        null,
      );
      setMfaSetupRequired(false);
      setEnrollmentChallenge(null);
      setEnrollmentSecret(null);
      setMfaCode('');
      setPassword('');
      setIssuedRecoveryCodes(confirmed.recoveryCodes);
      setNotice('MFA enabled. Save your recovery codes, then sign in again.');
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to confirm MFA.',
      );
    } finally {
      setLoginBusy(false);
    }
  }

  async function verifyMfaLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mfaChallenge) return;
    setLoginBusy(true);
    setFailure('');
    try {
      const result = await request<
        TokenResponse & { recoveryCodesRemaining?: number }
      >(
        '/auth/admin-mfa/verify',
        {
          method: 'POST',
          body: JSON.stringify(
            useRecoveryCode
              ? { challengeToken: mfaChallenge, recoveryCode: recoveryCodeInput }
              : { challengeToken: mfaChallenge, code: mfaCode },
          ),
        },
        null,
      );
      setToken(result.accessToken);
      setMember({ ...result.member, roles: [] });
      setMfaChallenge(null);
      setMfaCode('');
      setRecoveryCodeInput('');
      setUseRecoveryCode(false);
      setPassword('');
      if (result.recoveryCodesRemaining !== undefined) {
        setRecoveryRemaining(result.recoveryCodesRemaining);
        setRecoveryPanelOpen(true);
        setNotice(
          `Signed in with a recovery code. ${result.recoveryCodesRemaining} left. Generate new codes if you are running low.`,
        );
      } else {
        setNotice(`Signed in as ${result.member.email}.`);
      }
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to verify MFA code.',
      );
    } finally {
      setLoginBusy(false);
    }
  }

  async function openRecoveryPanel() {
    setRecoveryPanelOpen(true);
    setFailure('');
    try {
      const status = await request<{ remaining: number }>(
        '/auth/admin-mfa/recovery-codes',
      );
      setRecoveryRemaining(status.remaining);
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to load recovery codes.',
      );
    }
  }

  async function regenerateRecoveryCodes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      const result = await request<{ recoveryCodes: string[] }>(
        '/auth/admin-mfa/recovery-codes',
        { method: 'POST', body: JSON.stringify({ code: regenerateCode }) },
      );
      setIssuedRecoveryCodes(result.recoveryCodes);
      setRecoveryRemaining(result.recoveryCodes.length);
      setRegenerateCode('');
      setNotice('New recovery codes generated. Your old codes no longer work.');
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to generate recovery codes.',
      );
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
      setFailure(
        error instanceof Error
          ? `Signed out locally, but the API session could not be revoked: ${error.message}`
          : 'Signed out locally, but the API session could not be revoked.',
      );
    }
    setToken(null);
    setMember(null);
    setEditions([]);
    setProducts([]);
    setDetail(null);
    setIssuedRecoveryCodes(null);
    setRecoveryPanelOpen(false);
    setRecoveryRemaining(null);
    setNotice('Signed out.');
  }

  async function createEdition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      const created = await request<Edition>('/admin/editions', {
        method: 'POST',
        body: JSON.stringify({
          ...editionForm,
          startsOn: editionForm.startsOn || undefined,
          description: editionForm.description || undefined,
        }),
      });
      setEditionForm({
        title: '',
        slug: '',
        description: '',
        startsOn: '',
        timezone: 'UTC',
      });
      setSelectedEditionId(created.id);
      setNotice(`Draft edition “${created.title}” created.`);
      await loadDashboard();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to create edition.');
    } finally {
      setBusy(false);
    }
  }

  async function uploadDayMedia(kind: 'image' | 'video', file?: File) {
    if (!file || !detail || detail.status !== 'draft') return;
    setUploadingMedia(kind);
    setFailure('');
    setNotice('');
    try {
      const form = new FormData();
      form.append('file', file);
      const uploaded = await request<{ secureUrl: string }>('/admin/media/upload', {
        method: 'POST',
        body: form,
      });
      setDayForm((current) => ({
        ...current,
        ...(kind === 'image'
          ? { imageUrl: uploaded.secureUrl }
          : { videoUrl: uploaded.secureUrl }),
      }));
      setNotice(
        `${kind === 'image' ? 'Image' : 'Video'} uploaded. Save the day to keep it.`,
      );
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to upload this file.',
      );
    } finally {
      setUploadingMedia(null);
    }
  }

  async function saveDay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || !selectedEdition || selectedEdition.status !== 'draft') return;
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      let bodyDocument: Record<string, unknown> | null = null;
      if (dayForm.bodyDocument.trim()) {
        const parsed: unknown = JSON.parse(dayForm.bodyDocument);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Body content must be a JSON object.');
        }
        bodyDocument = parsed as Record<string, unknown>;
      }
      const saved = await request<Day>(
        `/admin/editions/${detail.id}/days/${selectedDayNumber}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            title: dayForm.title,
            scriptureReference: dayForm.scriptureReference || null,
            bodyDocument,
            youtubeUrl: dayForm.youtubeUrl.trim() || null,
            imageUrl: dayForm.imageUrl.trim() || null,
            videoUrl: dayForm.videoUrl.trim() || null,
            prayer: dayForm.prayer || null,
            reflectionPrompt: dayForm.reflectionPrompt || null,
            releaseAt: dayForm.releaseAt
              ? new Date(dayForm.releaseAt).toISOString()
              : null,
          }),
        },
      );
      setDetail((current) =>
        current
          ? {
              ...current,
              days: [
                ...current.days.filter(
                  (day) => day.dayNumber !== saved.dayNumber,
                ),
                saved,
              ].sort((left, right) => left.dayNumber - right.dayNumber),
            }
          : current,
      );
      setEditions((current) =>
        current.map((edition) =>
          edition.id === detail.id
            ? { ...edition, dayCount: Math.max(edition.dayCount, detail.days.length + (detail.days.some((day) => day.dayNumber === selectedDayNumber) ? 0 : 1)) }
            : edition,
        ),
      );
      setNotice(`Day ${selectedDayNumber} saved.`);
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to save this devotional day.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function publishEdition() {
    if (!detail) return;
    if (
      !window.confirm(
        `Publish “${detail.title}”? This requires all 30 day entries and cannot be undone through this dashboard.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      const published = await request<Edition>(
        `/admin/editions/${detail.id}/publish`,
        {
          method: 'POST',
          body: JSON.stringify({
            publishAt: publishAt ? new Date(publishAt).toISOString() : undefined,
          }),
        },
      );
      setNotice(
        publishAt && new Date(publishAt).getTime() > Date.now()
          ? `“${published.title}” is scheduled for publication.`
          : `“${published.title}” has been published.`,
      );
      setPublishAt('');
      await loadDashboard();
      setSelectedEditionId(published.id);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to publish edition.');
    } finally {
      setBusy(false);
    }
  }

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await request('/admin/store-products', {
        method: 'POST',
        body: JSON.stringify(productForm),
      });
      setProductForm((current) => ({ ...current, productIdentifier: '' }));
      setNotice('Store product mapping created.');
      await loadDashboard();
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to create store mapping.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleProduct(product: StoreProduct) {
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await request(`/admin/store-products/${product.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !product.active }),
      });
      setProducts((current) =>
        current.map((item) =>
          item.id === product.id ? { ...item, active: !product.active } : item,
        ),
      );
      setNotice(
        `${product.productIdentifier} ${product.active ? 'disabled' : 'enabled'}.`,
      );
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'Unable to update this mapping.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function updateReportStatus(
    reportId: string,
    status: 'triaged' | 'investigating' | 'dismissed',
  ) {
    if (moderationReason.trim().length < 5) {
      setFailure('Add a moderation reason of at least five characters.');
      return;
    }
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await request(`/community/moderation/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason: moderationReason.trim() }),
      });
      setModerationReason('');
      setNotice(`Report marked ${status}.`);
      await loadDashboard();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to update report.');
    } finally {
      setBusy(false);
    }
  }

  async function applyReportAction(
    report: ModerationReport,
    actionType: 'hide' | 'remove' | 'restore' | 'warn',
  ) {
    if (moderationReason.trim().length < 5) {
      setFailure('Add a moderation reason of at least five characters.');
      return;
    }
    if (
      actionType === 'remove' &&
      !window.confirm('Remove this reported content? This action is audited.')
    ) {
      return;
    }
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await request(
        `/community/moderation/reports/${report.id}/action`,
        {
          method: 'POST',
          body: JSON.stringify({
            actionType,
            reason: moderationReason.trim(),
          }),
        },
      );
      setModerationReason('');
      setNotice(`Moderation action “${actionType}” applied.`);
      await loadDashboard();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to apply action.');
    } finally {
      setBusy(false);
    }
  }

  async function moderateLearning(
    learningId: string,
    actionType: 'publish' | 'hide' | 'remove' | 'restore',
  ) {
    if (moderationReason.trim().length < 5) {
      setFailure('Add a moderation reason of at least five characters.');
      return;
    }
    if (
      actionType === 'remove' &&
      !window.confirm('Remove this reflection? This action is audited.')
    ) {
      return;
    }
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await request(
        `/community/moderation/learnings/${learningId}/action`,
        {
          method: 'POST',
          body: JSON.stringify({
            actionType,
            reason: moderationReason.trim(),
          }),
        },
      );
      setModerationReason('');
      setNotice(`Reflection ${actionType === 'publish' ? 'published' : actionType + 'd'}.`);
      await loadDashboard();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to moderate reflection.');
    } finally {
      setBusy(false);
    }
  }

  if (!token && restoringSession) {
    return <main className="login-shell" aria-busy="true" />;
  }

  if (!token) {
    return (
      <main className="login-shell">
        <section className="login-card">
          <Image
            className="brand-mark"
            src="/brand/nld-icon-mark.svg"
            alt="NXT LEVEL"
            width={46}
            height={46}
            priority
          />
          <p className="eyebrow">NEXT LEVEL DEVOTIONAL</p>
          <h1>
            {mfaSetupRequired
              ? 'Secure your administrator account.'
              : mfaChallenge
                ? 'Verify it’s you.'
                : 'Welcome back.'}
          </h1>
          <p className="muted">
            {mfaSetupRequired
              ? 'An authenticator app is required before administrator access is enabled.'
              : mfaChallenge
                ? 'Enter the current six-digit code from your authenticator app.'
                : 'Sign in with a verified administrator account to manage editions and store products.'}
          </p>
          {failure && <p className="alert error" role="alert">{failure}</p>}
          {issuedRecoveryCodes ? (
            <div className="stack-form">
              <RecoveryCodeList codes={issuedRecoveryCodes} />
              <button
                className="button primary wide"
                onClick={() => setIssuedRecoveryCodes(null)}
              >
                I’ve saved my codes
              </button>
            </div>
          ) : mfaSetupRequired ? (
            enrollmentChallenge ? (
              <form className="stack-form" onSubmit={confirmMfaEnrollment}>
                <p className="small">
                  Enter this setup key in your authenticator app:
                  <br />
                  <strong>{enrollmentSecret}</strong>
                </p>
                <label>
                  Six-digit authenticator code
                  <input
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={mfaCode}
                    onChange={(event) =>
                      setMfaCode(event.target.value.replace(/\D/g, ''))
                    }
                    required
                  />
                </label>
                <button className="button primary wide" disabled={loginBusy}>
                  {loginBusy ? 'Verifying…' : 'Enable MFA'}
                </button>
              </form>
            ) : (
              <div className="stack-form">
                <p className="small muted">
                  Sign-in verified. We’ll provide a one-time setup key for
                  Google Authenticator, Microsoft Authenticator, or another
                  TOTP-compatible app.
                </p>
                <button
                  className="button primary wide"
                  disabled={loginBusy}
                  onClick={() => void beginMfaEnrollment()}
                >
                  {loginBusy ? 'Preparing setup…' : 'Set up authenticator'}
                </button>
              </div>
            )
          ) : mfaChallenge ? (
            <form className="stack-form" onSubmit={verifyMfaLogin}>
              {useRecoveryCode ? (
                <label>
                  Recovery code
                  <input
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="XXXXX-XXXXX"
                    maxLength={20}
                    value={recoveryCodeInput}
                    onChange={(event) => setRecoveryCodeInput(event.target.value)}
                    required
                  />
                </label>
              ) : (
                <label>
                  Six-digit authenticator code
                  <input
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={mfaCode}
                    onChange={(event) =>
                      setMfaCode(event.target.value.replace(/\D/g, ''))
                    }
                    required
                  />
                </label>
              )}
              <button className="button primary wide" disabled={loginBusy}>
                {loginBusy ? 'Verifying…' : 'Verify and sign in'}
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setUseRecoveryCode((current) => !current);
                  setFailure('');
                }}
              >
                {useRecoveryCode
                  ? 'Use my authenticator app instead'
                  : 'Lost your authenticator? Use a recovery code'}
              </button>
            </form>
          ) : (
            <form className="stack-form" onSubmit={handleLogin}>
              <label>
                Email address
                <input
                  autoComplete="username"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
              <label>
                Password
                <input
                  autoComplete="current-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              <button className="button primary wide" disabled={loginBusy}>
                {loginBusy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="NLD Admin home">
          <Image
            className="brand-mark small-mark"
            src="/brand/nld-icon-mark.svg"
            alt=""
            width={34}
            height={34}
          />
          <span>NLD <span className="wordmark-light">STUDIO</span></span>
        </a>
        <div className="account">
          <div>
            <strong>{member?.displayName || member?.email}</strong>
            <span>{member?.roles.join(' · ') || 'Administrator'}</span>
          </div>
          <button className="button quiet" onClick={() => void signOut()}>Sign out</button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <p className="eyebrow">WORKSPACE</p>
          {member?.roles.some((role) =>
            ['content_admin', 'super_admin'].includes(role),
          ) && (
            <>
              <button
                className={`nav-link ${activeWorkspace === 'content' ? 'active' : ''}`}
                onClick={() => setActiveWorkspace('content')}
              >
                Editorial
              </button>
              <a className="nav-link" href="#store-products">Store products</a>
            </>
          )}
          {member?.roles.some((role) =>
            ['moderator', 'super_admin'].includes(role),
          ) && (
            <button
              className={`nav-link ${activeWorkspace === 'moderation' ? 'active' : ''}`}
              onClick={() => setActiveWorkspace('moderation')}
            >
              Community moderation
            </button>
          )}
          <button
            className={`nav-link ${recoveryPanelOpen ? 'active' : ''}`}
            onClick={() => void openRecoveryPanel()}
          >
            Recovery codes
          </button>
          <div className="sidebar-note">
            <span className="status-dot" />
            <span>Connected to<br /><strong>{API_DISPLAY_URL}</strong></span>
          </div>
        </aside>

        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                {activeWorkspace === 'content'
                  ? 'CONTENT OPERATIONS'
                  : 'COMMUNITY SAFETY'}
              </p>
              <h1>
                {activeWorkspace === 'content'
                  ? 'Editorial studio'
                  : 'Moderation queue'}
              </h1>
              <p className="muted">
                {activeWorkspace === 'content'
                  ? 'Prepare, schedule and publish 30-day devotional editions.'
                  : 'Review reports and member reflections. Every decision is recorded with your reason.'}
              </p>
            </div>
            <button className="button secondary" onClick={() => void loadDashboard()} disabled={busy}>
              ↻ <span className="button-label">Refresh data</span>
            </button>
          </div>

          {notice && <p className="alert success" role="status">{notice}</p>}
          {failure && <p className="alert error" role="alert">{failure}</p>}

          {recoveryPanelOpen && (
            <section className="panel" id="recovery-codes">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">ACCOUNT SECURITY</p>
                  <h2>MFA recovery codes</h2>
                </div>
                {recoveryRemaining !== null && (
                  <span className="count-pill">{recoveryRemaining} left</span>
                )}
              </div>
              <p className="muted">
                Each code signs you in once if you lose your authenticator app.
                Generating new codes invalidates the old ones.
              </p>
              {issuedRecoveryCodes ? (
                <div className="stack-form">
                  <RecoveryCodeList codes={issuedRecoveryCodes} />
                  <button
                    className="button primary"
                    onClick={() => setIssuedRecoveryCodes(null)}
                  >
                    I’ve saved my codes
                  </button>
                </div>
              ) : (
                <form className="stack-form" onSubmit={regenerateRecoveryCodes}>
                  <label>
                    Current authenticator code
                    <input
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      maxLength={6}
                      pattern="[0-9]{6}"
                      value={regenerateCode}
                      onChange={(event) =>
                        setRegenerateCode(event.target.value.replace(/\D/g, ''))
                      }
                      required
                    />
                  </label>
                  <div>
                    <button className="button primary" disabled={busy}>
                      Generate new codes
                    </button>{' '}
                    <button
                      type="button"
                      className="button quiet"
                      onClick={() => setRecoveryPanelOpen(false)}
                    >
                      Close
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {activeWorkspace === 'content' ? (
            <>
          <section className="panel" id="editorial">
            <div className="section-heading">
              <div>
                <p className="eyebrow">01 / EDITIONS</p>
                <h2>Edition library</h2>
              </div>
              <span className="count-pill">{editions.length} total</span>
            </div>
            <div className="edition-layout">
              <div className="edition-list">
                {editions.length === 0 ? (
                  <p className="empty-state">No editions yet. Create a draft to begin.</p>
                ) : editions.map((edition) => (
                  <button
                    className={`edition-row ${selectedEditionId === edition.id ? 'selected' : ''}`}
                    key={edition.id}
                    onClick={() => setSelectedEditionId(edition.id)}
                  >
                    <span className="edition-row-copy">
                      <strong>{edition.title}</strong>
                      <small>{edition.slug} · {edition.dayCount}/30 days</small>
                    </span>
                    <span className={`badge ${edition.status}`}>{edition.status}</span>
                  </button>
                ))}
              </div>
              <form className="create-edition-form" onSubmit={createEdition}>
                <h3>Start an edition</h3>
                <label>
                  Edition title
                  <input
                    value={editionForm.title}
                    onChange={(event) => setEditionForm({ ...editionForm, title: event.target.value })}
                    maxLength={160}
                    required
                  />
                </label>
                <label>
                  URL slug
                  <input
                    value={editionForm.slug}
                    onChange={(event) => setEditionForm({ ...editionForm, slug: event.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') })}
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                    maxLength={160}
                    required
                  />
                </label>
                <label>
                  Description <span className="optional">Optional</span>
                  <textarea
                    rows={2}
                    value={editionForm.description}
                    onChange={(event) => setEditionForm({ ...editionForm, description: event.target.value })}
                  />
                </label>
                <div className="form-grid">
                  <label>
                    Start date <span className="optional">Optional</span>
                    <input
                      type="date"
                      value={editionForm.startsOn}
                      onChange={(event) => setEditionForm({ ...editionForm, startsOn: event.target.value })}
                    />
                  </label>
                  <label>
                    Time zone
                    <input
                      value={editionForm.timezone}
                      onChange={(event) => setEditionForm({ ...editionForm, timezone: event.target.value })}
                      placeholder="America/New_York"
                    />
                  </label>
                </div>
                <button className="button primary" disabled={busy}>Create draft</button>
              </form>
            </div>
          </section>

          {detail && selectedEdition && (
            <section className="panel editor-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">02 / DAY CONTENT</p>
                  <h2>{detail.title}</h2>
                  <p className="muted">
                    {detail.status === 'draft'
                      ? 'Draft changes are private until the full edition is published.'
                      : 'This edition is published and locked for editing.'}
                  </p>
                </div>
                <div className="editor-actions">
                  <span className="count-pill">{detail.days.length}/30 complete</span>
                  {detail.status === 'draft' && (
                    <>
                      <label className="publish-time">
                        Publish at <span className="optional">Optional</span>
                        <input
                          type="datetime-local"
                          value={publishAt}
                          onChange={(event) => setPublishAt(event.target.value)}
                          disabled={busy}
                          aria-label="Schedule publication time"
                        />
                      </label>
                      <button className="button primary" onClick={() => void publishEdition()} disabled={busy}>
                        {publishAt && new Date(publishAt).getTime() > Date.now()
                          ? 'Schedule publication'
                          : 'Publish edition'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="day-editor">
                <nav className="day-picker" aria-label="Select devotional day">
                  {Array.from({ length: 30 }, (_, index) => index + 1).map((dayNumber) => {
                    const saved = detail.days.some((day) => day.dayNumber === dayNumber);
                    return (
                      <button
                        type="button"
                        key={dayNumber}
                        className={`day-chip ${selectedDayNumber === dayNumber ? 'active' : ''} ${saved ? 'saved' : ''}`}
                        aria-label={`Day ${dayNumber}${saved ? ', saved' : ', empty'}`}
                        onClick={() => setSelectedDayNumber(dayNumber)}
                      >
                        {dayNumber}
                      </button>
                    );
                  })}
                </nav>
                <form className="day-form" onSubmit={saveDay}>
                  <div className="day-form-title">
                    <div>
                      <p className="eyebrow">DAY {String(selectedDayNumber).padStart(2, '0')}</p>
                      <h3>{selectedDayNumber <= 2 ? 'Free preview' : 'Premium day'}</h3>
                    </div>
                    {detail.days.some((day) => day.dayNumber === selectedDayNumber) && (
                      <span className="badge saved-badge">Saved</span>
                    )}
                  </div>
                  <div className="form-grid">
                    <label className="span-two">
                      Day title
                      <input
                        value={dayForm.title}
                        onChange={(event) => setDayForm({ ...dayForm, title: event.target.value })}
                        maxLength={200}
                        disabled={detail.status !== 'draft'}
                        required
                      />
                    </label>
                    <label>
                      Scripture reference
                      <input
                        value={dayForm.scriptureReference}
                        onChange={(event) => setDayForm({ ...dayForm, scriptureReference: event.target.value })}
                        maxLength={300}
                        disabled={detail.status !== 'draft'}
                        placeholder="e.g. Psalm 23:1–6"
                      />
                    </label>
                    <label className="span-two">
                      YouTube video link <span className="optional">Optional</span>
                      <input
                        type="url"
                        inputMode="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        value={dayForm.youtubeUrl}
                        onChange={(event) => setDayForm({ ...dayForm, youtubeUrl: event.target.value })}
                        maxLength={2048}
                        disabled={detail.status !== 'draft'}
                        placeholder="https://www.youtube.com/watch?v=…"
                      />
                      <span className="optional">
                        Opens in the YouTube app when available, otherwise in your browser.
                      </span>
                    </label>
                    <label className="span-two">
                      Cover image <span className="optional">Optional</span>
                      <input
                        type="url"
                        inputMode="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        value={dayForm.imageUrl}
                        onChange={(event) => setDayForm({ ...dayForm, imageUrl: event.target.value })}
                        maxLength={2048}
                        disabled={detail.status !== 'draft'}
                        placeholder="https://res.cloudinary.com/…"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        disabled={detail.status !== 'draft' || uploadingMedia !== null}
                        onChange={(event) => {
                          void uploadDayMedia('image', event.target.files?.[0]);
                          event.target.value = '';
                        }}
                      />
                      <span className="optional">
                        {uploadingMedia === 'image'
                          ? 'Uploading image…'
                          : 'Upload an image to Cloudinary or paste an HTTPS image URL.'}
                      </span>
                      {dayForm.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          className="media-preview"
                          src={dayForm.imageUrl}
                          alt="Devotional day cover preview"
                        />
                      ) : null}
                    </label>
                    <label className="span-two">
                      Devotional video <span className="optional">Optional</span>
                      <input
                        type="url"
                        inputMode="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        value={dayForm.videoUrl}
                        onChange={(event) => setDayForm({ ...dayForm, videoUrl: event.target.value })}
                        maxLength={2048}
                        disabled={detail.status !== 'draft'}
                        placeholder="https://res.cloudinary.com/…"
                      />
                      <input
                        type="file"
                        accept="video/*"
                        disabled={detail.status !== 'draft' || uploadingMedia !== null}
                        onChange={(event) => {
                          void uploadDayMedia('video', event.target.files?.[0]);
                          event.target.value = '';
                        }}
                      />
                      <span className="optional">
                        {uploadingMedia === 'video'
                          ? 'Uploading video…'
                          : 'Upload a video to Cloudinary or paste an HTTPS video URL.'}
                      </span>
                      {dayForm.videoUrl ? (
                        <video
                          className="media-preview"
                          src={dayForm.videoUrl}
                          controls
                          preload="metadata"
                        />
                      ) : null}
                    </label>
                    <label>
                      Release at <span className="optional">Optional</span>
                      <input
                        type="datetime-local"
                        value={dayForm.releaseAt}
                        onChange={(event) => setDayForm({ ...dayForm, releaseAt: event.target.value })}
                        disabled={detail.status !== 'draft'}
                      />
                    </label>
                    <label className="span-two">
                      Devotional content <span className="optional">JSON object</span>
                      <textarea
                        className="code-input"
                        rows={7}
                        value={dayForm.bodyDocument}
                        onChange={(event) => setDayForm({ ...dayForm, bodyDocument: event.target.value })}
                        disabled={detail.status !== 'draft'}
                        spellCheck={false}
                      />
                    </label>
                    <label>
                      Prayer
                      <textarea
                        rows={4}
                        value={dayForm.prayer}
                        onChange={(event) => setDayForm({ ...dayForm, prayer: event.target.value })}
                        maxLength={10000}
                        disabled={detail.status !== 'draft'}
                      />
                    </label>
                    <label>
                      Reflection prompt
                      <textarea
                        rows={4}
                        value={dayForm.reflectionPrompt}
                        onChange={(event) => setDayForm({ ...dayForm, reflectionPrompt: event.target.value })}
                        maxLength={2000}
                        disabled={detail.status !== 'draft'}
                      />
                    </label>
                  </div>
                  {detail.status === 'draft' && (
                    <button className="button primary" disabled={busy}>
                      Save day {selectedDayNumber}
                    </button>
                  )}
                </form>
              </div>
            </section>
          )}

          <section className="panel" id="store-products">
            <div className="section-heading">
              <div>
                <p className="eyebrow">03 / COMMERCE</p>
                <h2>Store product mappings</h2>
                <p className="muted">Connect live store product IDs to the edition they unlock.</p>
              </div>
              <span className="count-pill">{products.length} configured</span>
            </div>
            <div className="product-layout">
              <form className="product-form" onSubmit={createProduct}>
                <h3>Add a product</h3>
                <label>
                  Edition
                  <select
                    value={productForm.editionId}
                    onChange={(event) => setProductForm({ ...productForm, editionId: event.target.value })}
                    required
                  >
                    <option value="" disabled>Select edition</option>
                    {editions.map((edition) => (
                      <option key={edition.id} value={edition.id}>{edition.title}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Store
                  <select
                    value={productForm.platform}
                    onChange={(event) => setProductForm({ ...productForm, platform: event.target.value as 'apple' | 'google' })}
                  >
                    <option value="apple">Apple App Store</option>
                    <option value="google">Google Play</option>
                  </select>
                </label>
                <label>
                  Exact store product ID
                  <input
                    value={productForm.productIdentifier}
                    onChange={(event) => setProductForm({ ...productForm, productIdentifier: event.target.value })}
                    pattern="[A-Za-z0-9][A-Za-z0-9._-]*"
                    maxLength={200}
                    placeholder="com.example.edition"
                    required
                  />
                </label>
                <button className="button primary" disabled={busy || editions.length === 0}>Add mapping</button>
                <p className="small muted">Use the exact identifier configured in the store console.</p>
              </form>
              <div className="product-table-wrap">
                {products.length === 0 ? (
                  <p className="empty-state">No store products configured.</p>
                ) : (
                  <table>
                    <thead>
                      <tr><th>Product</th><th>Edition</th><th>Store</th><th>Status</th><th /></tr>
                    </thead>
                    <tbody>
                      {products.map((product) => (
                        <tr key={product.id}>
                          <td><code>{product.productIdentifier}</code></td>
                          <td>{product.editionTitle}</td>
                          <td>{product.platform === 'apple' ? 'Apple' : 'Google'}</td>
                          <td><span className={`badge ${product.active ? 'published' : 'archived'}`}>{product.active ? 'Active' : 'Disabled'}</span></td>
                          <td>
                            <button className="text-button" onClick={() => void toggleProduct(product)} disabled={busy}>
                              {product.active ? 'Disable' : 'Enable'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </section>
            </>
          ) : (
            <section className="panel moderation-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">01 / MEMBER SAFETY</p>
                  <h2>Reported content and accounts</h2>
                </div>
                <label>
                  Filter reports
                  <select
                    value={reportFilter}
                    onChange={(event) => setReportFilter(event.target.value)}
                  >
                    <option value="open">Open</option>
                    <option value="triaged">Triaged</option>
                    <option value="investigating">Investigating</option>
                    <option value="resolved">Resolved</option>
                    <option value="dismissed">Dismissed</option>
                  </select>
                </label>
              </div>
              <label className="moderation-reason">
                Audit reason for the next action
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={moderationReason}
                  onChange={(event) => setModerationReason(event.target.value)}
                  placeholder="Explain the policy basis for this decision (at least five characters)."
                />
              </label>
              {moderationReports.length === 0 ? (
                <p className="empty-state">No reports match this filter.</p>
              ) : (
                <div className="moderation-list">
                  {moderationReports.map((report) => (
                    <article className="moderation-card" key={report.id}>
                      <div className="section-heading">
                        <div>
                          <p className="eyebrow">
                            {report.targetType} · {report.reasonCode.replaceAll('_', ' ')}
                          </p>
                          <h3>
                            {report.targetContent.title ||
                              report.targetContent.displayName ||
                              `Reported ${report.targetType}`}
                          </h3>
                        </div>
                        <span className={`badge ${report.status}`}>
                          {report.status}
                        </span>
                      </div>
                      <p className="small muted">
                        Reported by {report.reporterDisplayName} ·{' '}
                        {new Date(report.createdAt).toLocaleString()}
                      </p>
                      {report.targetContent.body ? (
                        <blockquote>{report.targetContent.body}</blockquote>
                      ) : null}
                      {report.details ? (
                        <p><strong>Reporter notes:</strong> {report.details}</p>
                      ) : null}
                      <div className="moderation-actions">
                        {report.status === 'open' && (
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() =>
                              void updateReportStatus(report.id, 'triaged')
                            }
                          >
                            Mark triaged
                          </button>
                        )}
                        {!['resolved', 'dismissed'].includes(report.status) && (
                          <>
                            <button
                              className="button secondary"
                              disabled={busy}
                              onClick={() =>
                                void updateReportStatus(
                                  report.id,
                                  'investigating',
                                )
                              }
                            >
                              Investigate
                            </button>
                            <button
                              className="button quiet"
                              disabled={busy}
                              onClick={() =>
                                void updateReportStatus(report.id, 'dismissed')
                              }
                            >
                              Dismiss
                            </button>
                            {report.targetType === 'user' ? (
                              <button
                                className="button primary"
                                disabled={busy}
                                onClick={() =>
                                  void applyReportAction(report, 'warn')
                                }
                              >
                                Warn account
                              </button>
                            ) : (
                              <>
                                <button
                                  className="button secondary"
                                  disabled={busy}
                                  onClick={() =>
                                    void applyReportAction(report, 'hide')
                                  }
                                >
                                  Hide content
                                </button>
                                <button
                                  className="button primary"
                                  disabled={busy}
                                  onClick={() =>
                                    void applyReportAction(report, 'remove')
                                  }
                                >
                                  Remove content
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <div className="section-heading moderation-learning-heading">
                <div>
                  <p className="eyebrow">02 / REFLECTIONS</p>
                  <h2>Member learning submissions</h2>
                </div>
                <label>
                  Filter reflections
                  <select
                    value={learningFilter}
                    onChange={(event) => setLearningFilter(event.target.value)}
                  >
                    <option value="pending_review">Pending review</option>
                    <option value="published">Published</option>
                    <option value="hidden">Hidden</option>
                    <option value="removed">Removed</option>
                  </select>
                </label>
              </div>
              {moderationLearnings.length === 0 ? (
                <p className="empty-state">No reflections match this filter.</p>
              ) : (
                <div className="moderation-list">
                  {moderationLearnings.map((learning) => (
                    <article className="moderation-card" key={learning.id}>
                      <div className="section-heading">
                        <div>
                          <p className="eyebrow">
                            {learning.authorDisplayName} · day reflection
                          </p>
                          <h3>{learning.title}</h3>
                        </div>
                        <span className={`badge ${learning.status}`}>
                          {learning.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p>{learning.body}</p>
                      <div className="moderation-actions">
                        {learning.status !== 'published' && (
                          <button
                            className="button primary"
                            disabled={busy}
                            onClick={() =>
                              void moderateLearning(learning.id, 'publish')
                            }
                          >
                            Publish
                          </button>
                        )}
                        {learning.status !== 'hidden' &&
                          learning.status !== 'removed' && (
                            <button
                              className="button secondary"
                              disabled={busy}
                              onClick={() =>
                                void moderateLearning(learning.id, 'hide')
                              }
                            >
                              Hide
                            </button>
                          )}
                        {learning.status !== 'removed' && (
                          <button
                            className="button quiet"
                            disabled={busy}
                            onClick={() =>
                              void moderateLearning(learning.id, 'remove')
                            }
                          >
                            Remove
                          </button>
                        )}
                        {(learning.status === 'hidden' ||
                          learning.status === 'removed') && (
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() =>
                              void moderateLearning(learning.id, 'restore')
                            }
                          >
                            Restore
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
          <footer className="footer-note">NLD STUDIO <span>·</span> Content and commerce operations</footer>
        </div>
      </div>
    </main>
  );
}

/** Shows freshly issued recovery codes once, with copy and download. */
function RecoveryCodeList({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  const text = codes.join('\n');
  return (
    <div className="stack-form">
      <p className="small">
        <strong>Save these recovery codes somewhere safe.</strong> Each one
        signs you in once if you lose your authenticator app. They won’t be
        shown again.
      </p>
      <pre className="recovery-codes">{text}</pre>
      <div>
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            void navigator.clipboard.writeText(text).then(() => setCopied(true));
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>{' '}
        <a
          className="button secondary"
          download="nld-recovery-codes.txt"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(text + '\n')}`}
        >
          Download
        </a>
      </div>
    </div>
  );
}
