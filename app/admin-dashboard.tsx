'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'
).replace(/\/$/, '');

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
    prayer: '',
    reflectionPrompt: '',
    releaseAt: '',
  };
}

export default function AdminDashboard() {
  const [token, setToken] = useState<string | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [editions, setEditions] = useState<Edition[]>([]);
  const [products, setProducts] = useState<StoreProduct[]>([]);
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

  const request = useCallback(
    async <T,>(
      path: string,
      options: RequestInit = {},
      accessToken = token,
    ): Promise<T> => {
      const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
          ...(options.body ? { 'content-type': 'application/json' } : {}),
          ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
          ...options.headers,
        },
      });
      const text = await response.text();
      const data = text ? JSON.parse(text) : null;
      if (!response.ok) {
        if (response.status === 401) {
          setToken(null);
          setMember(null);
        }
        throw new Error(
          errorMessage(data, `Request failed (${response.status}).`),
        );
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
      const [currentMember, currentEditions, currentProducts] =
        await Promise.all([
          request<Member>('/auth/me'),
          request<Edition[]>('/admin/editions'),
          request<StoreProduct[]>('/admin/store-products'),
        ]);
      if (
        !currentMember.roles.some((role) =>
          ['content_admin', 'super_admin'].includes(role),
        )
      ) {
        setToken(null);
        setMember(null);
        throw new Error('This account does not have content administration access.');
      }
      setMember(currentMember);
      setEditions(currentEditions);
      setProducts(currentProducts);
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
  }, [request, token]);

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
        accessToken: string;
        member: { id: string; email: string; displayName: string };
      }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password, deviceId: 'nld-admin-web' }),
        },
        null,
      );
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

  async function signOut() {
    if (token) {
      try {
        await request('/auth/logout', { method: 'POST', body: '{}' });
      } catch (error) {
        setFailure(
          error instanceof Error
            ? `Signed out locally, but the API session could not be revoked: ${error.message}`
            : 'Signed out locally, but the API session could not be revoked.',
        );
      }
    }
    setToken(null);
    setMember(null);
    setEditions([]);
    setProducts([]);
    setDetail(null);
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

  if (!token) {
    return (
      <main className="login-shell">
        <section className="login-card">
          <div className="brand-mark">N</div>
          <p className="eyebrow">NEXT LEVEL DEVOTIONAL</p>
          <h1>Welcome back.</h1>
          <p className="muted">
            Sign in with a verified administrator account to manage editions and store products.
          </p>
          {failure && <p className="alert error" role="alert">{failure}</p>}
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
          <p className="small muted">
            Access tokens stay in memory only and are cleared when you sign out or close this page.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="NLD Admin home">
          <span className="brand-mark small-mark">N</span>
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
          <a className="nav-link active" href="#editorial">Editorial</a>
          <a className="nav-link" href="#store-products">Store products</a>
          <div className="sidebar-note">
            <span className="status-dot" />
            <span>Connected to<br /><strong>{API_URL}</strong></span>
          </div>
        </aside>

        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">CONTENT OPERATIONS</p>
              <h1>Editorial studio</h1>
              <p className="muted">Prepare, schedule and publish 30-day devotional editions.</p>
            </div>
            <button className="button secondary" onClick={() => void loadDashboard()} disabled={busy}>
              ↻ <span className="button-label">Refresh data</span>
            </button>
          </div>

          {notice && <p className="alert success" role="status">{notice}</p>}
          {failure && <p className="alert error" role="alert">{failure}</p>}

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
          <footer className="footer-note">NLD STUDIO <span>·</span> Content and commerce operations</footer>
        </div>
      </div>
    </main>
  );
}
