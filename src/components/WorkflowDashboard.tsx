'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  REQUEST_STATUSES,
  USER_ROLES,
  type RequestAction,
  type RequestRecord,
  type RequestStatus,
  type UserRole,
} from '@/lib/types';
import { getAllowedActions } from '@/lib/workflow';

interface ToastState {
  kind: 'success' | 'error';
  title: string;
  message: string;
  code?: string;
}

const STATUS_META: Record<
  RequestStatus,
  { badge: string; dot: string; label: string }
> = {
  Draft: {
    badge: 'border-slate-600/70 bg-slate-800/70 text-slate-200',
    dot: 'bg-slate-400',
    label: 'Draft',
  },
  Submitted: {
    badge: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    dot: 'bg-sky-400',
    label: 'In Review',
  },
  Approved: {
    badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
    label: 'Approved',
  },
  Rejected: {
    badge: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
    dot: 'bg-rose-400',
    label: 'Rejected',
  },
  Cancelled: {
    badge: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
    label: 'Cancelled',
  },
};

const ACTION_META: Record<
  RequestAction,
  { label: string; style: string }
> = {
  SUBMIT: {
    label: 'Submit',
    style:
      'border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25',
  },
  APPROVE: {
    label: 'Approve',
    style:
      'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25',
  },
  REJECT: {
    label: 'Reject',
    style:
      'border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25',
  },
  CANCEL: {
    label: 'Cancel',
    style:
      'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25',
  },
};

export function WorkflowDashboard() {
  const [role, setRole] = useState<UserRole>('Creator');
  const [userId, setUserId] = useState<string>('user-creator-1');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RequestStatus>('ALL');
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [allRequests, setAllRequests] = useState<RequestRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [dbHealthy, setDbHealthy] = useState<boolean | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const [aiPrompt, setAiPrompt] = useState('');
  const [extracting, setExtracting] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const actorHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      'x-user-id': userId.trim() || (role === 'Creator' ? 'user-creator-1' : 'user-reviewer-1'),
      'x-user-role': role,
    }),
    [role, userId],
  );

  const switchRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setUserId(nextRole === 'Creator' ? 'user-creator-1' : 'user-reviewer-1');
  };

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const qs =
        statusFilter === 'ALL' ? '' : `?status=${encodeURIComponent(statusFilter)}`;
      const res = await fetch(`/api/requests${qs}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'Failed to load requests');
      }
      setRequests(data.requests ?? []);
      const allRes = await fetch('/api/requests', { cache: 'no-store' });
      if (allRes.ok) {
        const allData = await allRes.json();
        setAllRequests(allData.requests ?? []);
      }
    } catch (err) {
      setToast({
        kind: 'error',
        title: 'Load failed',
        message: err instanceof Error ? err.message : 'Unable to fetch requests.',
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      setDbHealthy(res.ok);
    } catch {
      setDbHealthy(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/health', { cache: 'no-store' })
      .then((res) => {
        if (active) setDbHealthy(res.ok);
      })
      .catch(() => {
        if (active) setDbHealthy(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const qs =
      statusFilter === 'ALL' ? '' : `?status=${encodeURIComponent(statusFilter)}`;

    Promise.resolve().then(() => {
      if (active) setLoading(true);
    });

    fetch(`/api/requests${qs}`, { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setToast({
            kind: 'error',
            title: 'Load failed',
            message: data?.error?.message || 'Failed to load requests',
          });
          return;
        }
        setRequests(data.requests ?? []);
        const allRes = await fetch('/api/requests', { cache: 'no-store' });
        if (allRes.ok) {
         const allData = await allRes.json();
         setAllRequests(allData.requests ?? []);
        }
      })
      .catch((err) => {
        if (!active) return;
        setToast({
          kind: 'error',
          title: 'Network error',
          message: err instanceof Error ? err.message : 'Unable to fetch requests.',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter]);

  const counts = useMemo(() => {
    const base: Record<RequestStatus, number> = {
      Draft: 0,
      Submitted: 0,
      Approved: 0,
      Rejected: 0,
      Cancelled: 0,
    };
    for (const r of allRequests) base[r.status] += 1;
    return base;
  }, [allRequests]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedId) ?? requests[0] ?? null,
    [requests, selectedId],
  );

  async function handleExtractDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setExtracting(true);
    setToast(null);
    try {
      const res = await fetch('/api/requests/extract', {
        method: 'POST',
        headers: actorHeaders,
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({
          kind: 'error',
          title: 'Extraction blocked',
          code: data?.error?.code,
          message: data?.error?.message || 'Could not extract draft.',
        });
        return;
      }
      setTitle(data.draft.title);
      setDescription(data.draft.description);
      setToast({
        kind: 'success',
        title: 'Draft populated',
        message: 'Review the extracted fields below, then save as Draft.',
      });
    } catch (err) {
      setToast({
        kind: 'error',
        title: 'Network error',
        message: err instanceof Error ? err.message : 'Extraction request failed.',
      });
    } finally {
      setExtracting(false);
    }
  }

  async function handleCreateDraft(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setToast(null);
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: actorHeaders,
        body: JSON.stringify({ title, description }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({
          kind: 'error',
          title: 'Create rejected',
          code: data?.error?.code,
          message: data?.error?.message || 'Validation or role check failed.',
        });
        return;
      }
      setTitle('');
      setDescription('');
      setAiPrompt('');
      setSelectedId(data.request.id);
      setToast({
        kind: 'success',
        title: 'Draft created',
        message: `${data.request.id} saved with status Draft.`,
      });
      await fetchRequests();
    } catch (err) {
      setToast({
        kind: 'error',
        title: 'Network error',
        message: err instanceof Error ? err.message : 'Failed to create request.',
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleTransition(id: string, action: RequestAction) {
    setBusyId(id);
    setToast(null);
    try {
      const res = await fetch(`/api/requests/${encodeURIComponent(id)}/transition`, {
        method: 'POST',
        headers: actorHeaders,
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({
          kind: 'error',
          title: 'Transition rejected',
          code: data?.error?.code,
          message: data?.error?.message || 'Workflow rule rejected this transition.',
        });
        return;
      }
      setToast({
        kind: 'success',
        title: 'Status updated',
        message: `${data.request.id} is now ${data.request.status}.`,
      });
      await fetchRequests();
    } catch (err) {
      setToast({
        kind: 'error',
        title: 'Network error',
        message: err instanceof Error ? err.message : 'Failed to transition request.',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <header className="flex flex-col gap-5 border-b border-slate-800/90 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 font-mono text-xs text-amber-300">
            <span
              className={`h-2 w-2 rounded-full ${
                dbHealthy === null
                  ? 'bg-slate-400 animate-pulse'
                  : dbHealthy
                    ? 'bg-emerald-400'
                    : 'bg-rose-400'
              }`}
            />
            {dbHealthy === null
              ? 'CHECKING DB'
              : dbHealthy
                ? 'POSTGRES CONNECTED'
                : 'DB OFFLINE'}
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Workflow Command
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Backend-enforced request lifecycle governance with role-based permissions,
            atomic PostgreSQL transitions, and Groq structured draft extraction.
          </p>
        </div>

        {/* Role Switcher */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-2.5 backdrop-blur">
          <div className="flex rounded-xl bg-slate-950/90 p-1">
            {USER_ROLES.map((r) => {
              const active = role === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => switchRole(r)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 px-1 text-xs text-slate-400">
            <span className="font-mono">Actor</span>
            <input
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="w-36 rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-amber-400"
              placeholder="user-creator-1"
            />
          </label>
        </div>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`mt-5 flex items-start justify-between gap-4 rounded-xl border px-4 py-3 text-sm ${
            toast.kind === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <div>
            <div className="flex items-center gap-2 font-medium">
              <span>{toast.title}</span>
              {toast.code && (
                <span className="rounded bg-black/35 px-1.5 py-0.5 font-mono text-[11px]">
                  {toast.code}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs opacity-90">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded px-2 py-0.5 text-xs opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`rounded-2xl border p-4 text-left transition ${
            statusFilter === 'ALL'
              ? 'border-amber-400/60 bg-slate-900'
              : 'border-slate-800/90 bg-slate-900/50 hover:border-slate-700'
          }`}
        >
          <div className="font-mono text-[11px] uppercase text-slate-400">Total</div>
          <div className="mt-1 text-2xl font-semibold text-white">{allRequests.length}</div>
        </button>
        {REQUEST_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-2xl border p-4 text-left transition ${
              statusFilter === st
                ? 'border-amber-400/60 bg-slate-900'
                : 'border-slate-800/90 bg-slate-900/50 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase text-slate-400">
              <span className={`h-1.5 w-1.5 rounded-full ${STATUS_META[st].dot}`} />
              {st}
            </div>
            <div className="mt-1 text-2xl font-semibold text-white">{counts[st]}</div>
          </button>
        ))}
      </section>

      {/* Main Split Workspace */}
      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Queue & Controls */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', ...REQUEST_STATUSES] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    statusFilter === tab
                      ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void fetchRequests()}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-32 animate-pulse rounded-2xl border border-slate-800/80 bg-slate-900/50"
                />
              ))}
            </div>
          ) : requests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
              <p className="text-sm font-medium text-slate-300">No requests match this filter.</p>
              <p className="mt-1 text-xs text-slate-500">
                Switch status filters or create a new draft as a Creator.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => {
                const isSelected = selectedRequest?.id === req.id;
                const actions = getAllowedActions(req.status, role);
                const meta = STATUS_META[req.status];

                return (
                  <article
                    key={req.id}
                    onClick={() => setSelectedId(req.id)}
                    className={`cursor-pointer rounded-2xl border p-5 transition ${
                      isSelected
                        ? 'border-amber-400/55 bg-slate-900/95 shadow-lg shadow-black/30'
                        : 'border-slate-800/90 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-400">{req.id}</span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                            {meta.label}
                          </span>
                        </div>
                        <h2 className="mt-2 text-base font-semibold text-white">
                          {req.title}
                        </h2>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">
                        by {req.createdBy}
                      </span>
                    </div>

                    <p className="mt-2 line-clamp-2 text-sm text-slate-300/90">
                      {req.description}
                    </p>

                    <div
                      className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="font-mono text-[11px] text-slate-500">
                        Updated {new Date(req.updatedAt).toLocaleString()}
                      </span>

                      <div className="flex flex-wrap gap-2">
                        {actions.length === 0 ? (
                          <span className="font-mono text-[11px] text-slate-500">
                            No actions for {role}
                          </span>
                        ) : (
                          actions.map((act) => (
                            <button
                              key={act}
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => void handleTransition(req.id, act)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 ${ACTION_META[act].style}`}
                            >
                              {busyId === req.id ? 'Updating...' : ACTION_META[act].label}
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Composer + Inspector */}
        <aside className="space-y-6 lg:col-span-5">
          {/* AI Extraction */}
          <form
            onSubmit={handleExtractDraft}
            className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 backdrop-blur"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Groq Draft Extractor
              </h2>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                ZOD + JSON
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Paste rough notes; server-side Groq extracts a validated title & description.
            </p>
            <textarea
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              rows={3}
              placeholder="e.g., Need approval to rotate production webhook secrets and add read-only analytics replica."
              className="mt-3 w-full rounded-xl border border-slate-700/80 bg-slate-950 p-3 text-sm text-slate-100 outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={extracting || role !== 'Creator'}
              className="mt-3 w-full rounded-xl border border-amber-400/50 bg-amber-400/15 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {role !== 'Creator'
                ? 'Switch to Creator to Extract'
                : extracting
                  ? 'Extracting...'
                  : 'Extract Draft with Groq'}
            </button>
          </form>

          {/* Manual Create */}
          <form
            onSubmit={handleCreateDraft}
            className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 backdrop-blur"
          >
            <h2 className="text-sm font-semibold text-white">Create Draft Request</h2>
            <p className="mt-1 text-xs text-slate-400">
              Always starts in <span className="font-mono text-slate-200">Draft</span>.
              Backend rejects non-Creator roles with 403.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block font-mono text-[11px] uppercase text-slate-400">
                  Title
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={3}
                  maxLength={160}
                  placeholder="Short, actionable title"
                  className="mt-1 w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-slate-400">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  minLength={5}
                  maxLength={4000}
                  rows={4}
                  placeholder="Context, scope, and acceptance notes"
                  className="mt-1 w-full rounded-xl border border-slate-700/80 bg-slate-950 p-3 text-sm text-slate-100 outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creating || role !== 'Creator'}
              className="mt-4 w-full rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {role !== 'Creator'
                ? 'Creator Role Required'
                : creating
                  ? 'Saving Draft...'
                  : 'Create Draft'}
            </button>
          </form>

          {/* Selected Request Inspector */}
          {selectedRequest && (
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Request Inspector</h2>
                <span className="font-mono text-xs text-slate-400">
                  {selectedRequest.id}
                </span>
              </div>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Status</dt>
                  <dd className="font-mono text-slate-100">{selectedRequest.status}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Created By</dt>
                  <dd className="font-mono text-slate-100">{selectedRequest.createdBy}</dd>
                </div>
                <div className="pt-1">
                  <dt className="text-slate-400">Full Description</dt>
                  <dd className="mt-1 whitespace-pre-wrap rounded-xl bg-slate-950/80 p-3 text-slate-200">
                    {selectedRequest.description}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}