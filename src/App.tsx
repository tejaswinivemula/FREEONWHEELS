import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { DonationChatModal } from './components/DonationChatModal';
import { DonorDashboard } from './components/DonorDashboard';
import { LandingPage } from './components/LandingPage';
import { NgoDashboard } from './components/NgoDashboard';
import { RiderDashboard } from './components/RiderDashboard';
import { SafetyPassportModal } from './components/SafetyPassportModal';
import { SafetyQualityDashboard } from './components/SafetyQualityDashboard';
import { TakeawayMatchDashboard } from './components/TakeawayMatchDashboard';
import { ActiveView, TopBar } from './components/TopBar';
import { ZeroWasteImpactDashboard } from './components/ZeroWasteImpactDashboard';
import { Language } from './shared/i18n';
import {
  AppBootstrapPayload,
  ApprovalStatus,
  Donation,
  QualityGapCategory,
  UserAccount,
  UserRole,
} from './shared/types';

const SNAPSHOT_STORAGE_KEY = 'annadaan_last_live_snapshot_v1';
const BOOTSTRAP_TIMEOUT_MS = 10_000;

interface CachedSnapshot {
  savedAt: string;
  payload: AppBootstrapPayload;
}

function isValidBootstrapPayload(value: unknown): value is AppBootstrapPayload {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<AppBootstrapPayload>;
  return (
    Boolean(candidate.stats && typeof candidate.stats === 'object') &&
    Array.isArray(candidate.donations) &&
    Array.isArray(candidate.offers) &&
    Array.isArray(candidate.ngoSpots) &&
    Array.isArray(candidate.riders) &&
    Array.isArray(candidate.users) &&
    Array.isArray(candidate.impactWall) &&
    Array.isArray(candidate.compostPartners) &&
    Array.isArray(candidate.testimonials)
  );
}

function readCachedSnapshot(): CachedSnapshot | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSnapshot>;
    if (!parsed.savedAt || !isValidBootstrapPayload(parsed.payload)) return null;
    return { savedAt: parsed.savedAt, payload: parsed.payload };
  } catch {
    return null;
  }
}

function saveCachedSnapshot(payload: AppBootstrapPayload): string {
  const savedAt = new Date().toISOString();
  try {
    window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify({ savedAt, payload }));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
  return savedAt;
}

async function parseJsonSafely<T = Record<string, unknown>>(
  res: Response
): Promise<{ ok: boolean; data: T | null; error?: string }> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      data: null,
      error: res.ok
        ? 'The server returned an unexpected response instead of live data.'
        : `Server connection error (${res.status}). Please try again.`,
    };
  }
  try {
    const parsed = (await res.json()) as T;
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, data: null, error: 'Could not read the server response. Please try again.' };
  }
}

function formatFriendlyLoadError(err: unknown): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'You appear to be offline. Check your internet connection and tap Retry.';
  }
  if (err instanceof DOMException && err.name === 'AbortError') {
    return 'The server took too long to respond. It may be waking up — please tap Retry.';
  }
  if (err instanceof TypeError) {
    return 'Could not reach the AnnaDaan Rush server. Check your connection and tap Retry.';
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return 'Could not connect to the server. Please try again.';
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'earlier';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'earlier';
  }
}

export default function App() {
  const [data, setData] = useState<AppBootstrapPayload | null>(null);
  const [dataSource, setDataSource] = useState<'live' | 'snapshot'>('live');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRetrying, setIsRetrying] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState(true);
  const socketRef = useRef<Socket | null>(null);
  const dataRef = useRef<AppBootstrapPayload | null>(null);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const [activeView, setActiveView] = useState<ActiveView>(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view') as ActiveView | null;
    if (v && ['landing', 'donor', 'rider', 'ngo', 'admin', 'safety', 'takeaway', 'impact'].includes(v)) return v;
    if (params.get('autostart') === '1') return 'donor';
    return 'landing';
  });
  const [language, setLanguage] = useState<Language>('en');
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [passportDonation, setPassportDonation] = useState<Donation | null>(null);
  const [chatState, setChatState] = useState<{
    donationId: string;
    perspectiveRole: UserRole.DONOR | UserRole.RIDER;
  } | null>(null);

  const applyLivePayload = useCallback((payload: AppBootstrapPayload) => {
    const savedAt = saveCachedSnapshot(payload);
    setData(payload);
    setDataSource('live');
    setLastSyncedAt(savedAt);
    setLoadError(null);
    setLoading(false);
    setIsRetrying(false);
  }, []);

  const fetchBootstrap = useCallback(
    async (options?: { isRetry?: boolean; autoRetries?: number }) => {
      const isRetry = Boolean(options?.isRetry);
      const maxAttempts = 1 + (options?.autoRetries ?? 0);

      if (isRetry) {
        setIsRetrying(true);
        if (socketRef.current && !socketRef.current.connected) {
          socketRef.current.connect();
        }
      } else if (!dataRef.current) {
        setLoading(true);
      }

      let lastErr: unknown = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), BOOTSTRAP_TIMEOUT_MS);

        try {
          const res = await fetch('/api/bootstrap', {
            cache: 'no-store',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          window.clearTimeout(timeoutId);

          const parsed = await parseJsonSafely<AppBootstrapPayload & { error?: string }>(res);
          if (!res.ok) {
            throw new Error(parsed.data?.error || parsed.error || `Could not load live data (${res.status}).`);
          }
          if (!parsed.ok || !isValidBootstrapPayload(parsed.data)) {
            throw new Error(parsed.error || 'Live data format was incomplete. Please try again.');
          }

          applyLivePayload(parsed.data);
          return;
        } catch (err) {
          window.clearTimeout(timeoutId);
          lastErr = err;
          if (attempt < maxAttempts) {
            await new Promise((resolve) => window.setTimeout(resolve, 1200));
          }
        }
      }

      const friendly = formatFriendlyLoadError(lastErr);
      setLoadError(friendly);

      if (!dataRef.current) {
        const cached = readCachedSnapshot();
        if (cached) {
          setData(cached.payload);
          setDataSource('snapshot');
          setLastSyncedAt(cached.savedAt);
        }
      }

      setLoading(false);
      setIsRetrying(false);
    },
    [applyLivePayload]
  );

  useEffect(() => {
    void fetchBootstrap({ autoRetries: 1 });

    const socket: Socket = io({
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
    });
    socket.on('disconnect', () => {
      setSocketConnected(false);
    });
    socket.on('connect_error', () => {
      setSocketConnected(false);
    });
    socket.on('state:sync', (payload: unknown) => {
      if (isValidBootstrapPayload(payload)) {
        setSocketConnected(true);
        applyLivePayload(payload);
      }
    });
    socket.on('state:error', (payload: { error?: string }) => {
      setLoadError(payload?.error || 'Could not load live data from the server.');
    });

    const handleOnline = () => {
      void fetchBootstrap({ isRetry: true });
    };
    const handleOffline = () => {
      setSocketConnected(false);
      setLoadError('You appear to be offline. Check your internet connection and tap Retry.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [applyLivePayload, fetchBootstrap]);

  const apiRequest = useCallback(
    async (url: string, options: RequestInit = {}, overrideToken?: string) => {
      const activeToken = overrideToken ?? token;
      const headers = new Headers(options.headers);
      headers.set('Content-Type', 'application/json');
      headers.set('Accept', 'application/json');
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      const res = await fetch(url, { ...options, headers, cache: 'no-store' });
      const parsed = await parseJsonSafely<Record<string, unknown> & { error?: string }>(res);
      if (!res.ok) {
        throw new Error(parsed.data?.error || parsed.error || `Request failed (${res.status})`);
      }
      return parsed.data ?? {};
    },
    [token]
  );

  const handleDemoLogin = useCallback(async (role: UserRole): Promise<string> => {
    const res = await fetch('/api/auth/demo-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ role }),
    });
    const parsed = await parseJsonSafely<{ token?: string; user?: UserAccount; error?: string }>(res);
    if (!res.ok || !parsed.data?.token || !parsed.data?.user) {
      throw new Error(parsed.data?.error || parsed.error || 'Demo login failed. Please try again.');
    }
    setToken(parsed.data.token);
    setCurrentUser(parsed.data.user);
    return parsed.data.token;
  }, []);

  const handleCredentialsLogin = async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const parsed = await parseJsonSafely<{ token?: string; user?: UserAccount; error?: string }>(res);
    if (!res.ok || !parsed.data?.token || !parsed.data?.user) {
      throw new Error(parsed.data?.error || parsed.error || 'Wrong email or password. Please try again.');
    }
    setToken(parsed.data.token);
    setCurrentUser(parsed.data.user);
    if (parsed.data.user.role === UserRole.DONOR) setActiveView('donor');
    if (parsed.data.user.role === UserRole.RIDER) setActiveView('rider');
    if (parsed.data.user.role === UserRole.NGO) setActiveView('ngo');
    if (parsed.data.user.role === UserRole.ADMIN) setActiveView('admin');
  };

  const handleRegister = async (payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    organization: string;
    phone: string;
    address: string;
    capacityKg?: number;
  }) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const parsed = await parseJsonSafely<{ token?: string; user?: UserAccount; error?: string }>(res);
    if (!res.ok || !parsed.data?.token || !parsed.data?.user) {
      throw new Error(parsed.data?.error || parsed.error || 'Registration failed. Please try again.');
    }
    setToken(parsed.data.token);
    setCurrentUser(parsed.data.user);
    if (parsed.data.user.role === UserRole.DONOR) setActiveView('donor');
    if (parsed.data.user.role === UserRole.RIDER) setActiveView('rider');
    if (parsed.data.user.role === UserRole.NGO) setActiveView('ngo');
  };

  const handleNavigateWithDemoRole = async (view: ActiveView, role?: UserRole) => {
    if (role && (!currentUser || currentUser.role !== role)) {
      try {
        await handleDemoLogin(role);
      } catch {
        // Allow browsing view even if demo switch fails
      }
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchStage = (stage: ActiveView) => {
    const roleMap: Partial<Record<ActiveView, UserRole>> = {
      donor: UserRole.DONOR,
      rider: UserRole.RIDER,
      ngo: UserRole.NGO,
      admin: UserRole.ADMIN,
    };
    return handleNavigateWithDemoRole(stage, roleMap[stage]);
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8FC] px-4">
        <div className="flex flex-col items-center rounded-2xl border border-violet-200 bg-white px-8 py-7 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
            <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
          </div>
          <p className="mt-3 font-display text-lg font-bold text-violet-900">AnnaDaan Rush</p>
          <p className="mt-1 text-sm text-[#5C5272]">Loading live pickups, riders, and shelters...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8FC] px-4">
        <div className="w-full max-w-md rounded-2xl border border-fuchsia-200 bg-white p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-fuchsia-100 text-fuchsia-800">
            <WifiOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-[#1D1530]">Could not load live data</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5C5272]">
            {loadError || 'We could not reach the server right now.'}
          </p>
          <p className="mt-2 text-xs text-[#5C5272]">
            If the server just started or restarted, wait a few seconds and tap Retry.
          </p>
          <button
            type="button"
            disabled={isRetrying}
            onClick={() => void fetchBootstrap({ isRetry: true })}
            className="mt-5 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-800 disabled:opacity-65"
          >
            <RefreshCw className={`h-4 w-4 ${isRetrying ? 'animate-spin' : ''}`} aria-hidden="true" />
            {isRetrying ? 'Retrying...' : 'Retry'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8FC] text-[#1D1530]">
      <TopBar
        activeView={activeView}
        onNavigate={(v) => {
          setActiveView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        currentUser={currentUser}
        onOpenAuth={() => setAuthOpen(true)}
        language={language}
      />

      {(loadError || dataSource === 'snapshot' || !socketConnected) && (
        <div
          role="alert"
          className="border-b border-fuchsia-200 bg-fuchsia-50/90 px-4 py-2.5 text-xs text-fuchsia-950"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 sm:px-2">
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-fuchsia-700" aria-hidden="true" />
              <span>
                <strong>
                  {dataSource === 'snapshot'
                    ? 'Showing saved data (not live):'
                    : loadError
                      ? 'Could not refresh live data:'
                      : 'Reconnecting to live updates:'}
                </strong>{' '}
                {loadError || `Showing last saved copy from ${formatSyncTime(lastSyncedAt)}.`}
                {dataSource === 'snapshot' && lastSyncedAt && !loadError?.includes('saved')
                  ? ` Last synced at ${formatSyncTime(lastSyncedAt)}.`
                  : ''}
              </span>
            </div>
            <button
              type="button"
              disabled={isRetrying}
              onClick={() => void fetchBootstrap({ isRetry: true })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-65 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} aria-hidden="true" />
              {isRetrying ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        </div>
      )}

      <main>
        {activeView === 'landing' && (
          <LandingPage
            stats={data.stats}
            impactWall={data.impactWall}
            testimonials={data.testimonials}
            takeawayRecommendations={data.takeawayRecommendations ?? []}
            language={language}
            onChangeLanguage={setLanguage}
            onNavigateWithDemoRole={handleNavigateWithDemoRole}
          />
        )}

        {activeView === 'donor' && (
          <DonorDashboard
            currentUser={currentUser}
            donations={data.donations}
            offers={data.offers}
            riders={data.riders}
            ngoSpots={data.ngoSpots}
            qualityQueries={data.qualityQueries ?? []}
            chatMessages={data.chatMessages ?? []}
            takeawayRecommendations={data.takeawayRecommendations ?? []}
            language={language}
            onRequireAuth={() => setAuthOpen(true)}
            onCreateDonation={async (payload) => {
              let useToken = token;
              if (!useToken || (currentUser?.role !== UserRole.DONOR && currentUser?.role !== UserRole.ADMIN)) {
                useToken = await handleDemoLogin(UserRole.DONOR);
              }
              await apiRequest('/api/donations', { method: 'POST', body: JSON.stringify(payload) }, useToken);
              await fetchBootstrap();
            }}
            onCompostFallback={async (donationId) => {
              let useToken = token;
              if (!useToken) useToken = await handleDemoLogin(UserRole.DONOR);
              await apiRequest(`/api/donations/${donationId}/compost-fallback`, { method: 'POST' }, useToken);
              await fetchBootstrap();
            }}
            onSimulateTimeout={async (offerId) => {
              let useToken = token;
              if (!useToken) useToken = await handleDemoLogin(UserRole.DONOR);
              await apiRequest(`/api/offers/${offerId}/simulate-timeout`, { method: 'POST' }, useToken);
              await fetchBootstrap();
            }}
            onReplyQualityQuery={async (queryId, reply) => {
              let useToken = token;
              if (!useToken || (currentUser?.role !== UserRole.DONOR && currentUser?.role !== UserRole.ADMIN)) {
                useToken = await handleDemoLogin(UserRole.DONOR);
              }
              await apiRequest(
                `/api/quality-queries/${queryId}/reply`,
                { method: 'POST', body: JSON.stringify({ reply }) },
                useToken
              );
              await fetchBootstrap();
            }}
            onOpenChat={(don) => setChatState({ donationId: don.id, perspectiveRole: UserRole.DONOR })}
            onOpenPassport={(don) => setPassportDonation(don)}
            onSwitchStage={handleSwitchStage}
          />
        )}

        {activeView === 'rider' && (
          <RiderDashboard
            currentUser={currentUser}
            donations={data.donations}
            offers={data.offers}
            riders={data.riders}
            ngoSpots={data.ngoSpots}
            qualityQueries={data.qualityQueries ?? []}
            chatMessages={data.chatMessages ?? []}
            takeawayRecommendations={data.takeawayRecommendations ?? []}
            language={language}
            onRequireAuth={() => setAuthOpen(true)}
            onDemoSwitchRider={async (riderId?: string) => {
              if (riderId) {
                const res = await fetch(`/api/auth/demo-rider/${riderId}`, {
                  method: 'POST',
                  headers: { Accept: 'application/json' },
                });
                const parsed = await parseJsonSafely<{ token?: string; user?: UserAccount }>(res);
                if (res.ok && parsed.data?.token && parsed.data?.user) {
                  setToken(parsed.data.token);
                  setCurrentUser(parsed.data.user);
                  return;
                }
              }
              await handleDemoLogin(UserRole.RIDER);
            }}
            onRedispatchDonation={async (donationId) => {
              const useToken =
                currentUser?.role === UserRole.RIDER && token
                  ? token
                  : await handleDemoLogin(UserRole.RIDER);
              await apiRequest(`/api/donations/${donationId}/redispatch`, { method: 'POST' }, useToken);
              await fetchBootstrap();
            }}
            onToggleOnline={async (isOnline) => {
              const useToken =
                currentUser?.role === UserRole.RIDER && token
                  ? token
                  : await handleDemoLogin(UserRole.RIDER);
              await apiRequest('/api/rider/toggle-online', {
                method: 'POST',
                body: JSON.stringify({ isOnline }),
              }, useToken);
              await fetchBootstrap();
            }}
            onRespondOffer={async (offerId, action) => {
              const useToken =
                currentUser?.role === UserRole.RIDER && token
                  ? token
                  : await handleDemoLogin(UserRole.RIDER);
              await apiRequest(`/api/offers/${offerId}/respond`, {
                method: 'POST',
                body: JSON.stringify({ action }),
              }, useToken);
              await fetchBootstrap();
            }}
            onConfirmPickup={async (donationId, checklist) => {
              const useToken =
                currentUser?.role === UserRole.RIDER && token
                  ? token
                  : await handleDemoLogin(UserRole.RIDER);
              await apiRequest(`/api/donations/${donationId}/pickup`, {
                method: 'POST',
                body: JSON.stringify(checklist),
              }, useToken);
              await fetchBootstrap();
            }}
            onConfirmDelivery={async (donationId, dropoffPhotoUrl) => {
              const useToken =
                currentUser?.role === UserRole.RIDER && token
                  ? token
                  : await handleDemoLogin(UserRole.RIDER);
              await apiRequest(`/api/donations/${donationId}/deliver`, {
                method: 'POST',
                body: JSON.stringify({ dropoffPhotoUrl }),
              }, useToken);
              await fetchBootstrap();
            }}
            onCompostFallback={async (donationId) => {
              const useToken =
                currentUser?.role === UserRole.RIDER && token
                  ? token
                  : await handleDemoLogin(UserRole.RIDER);
              await apiRequest(`/api/donations/${donationId}/compost-fallback`, { method: 'POST' }, useToken);
              await fetchBootstrap();
            }}
            onAskQualityQuery={async (donationId, gapCategory: QualityGapCategory, question: string) => {
              const useToken =
                currentUser?.role === UserRole.RIDER && token
                  ? token
                  : await handleDemoLogin(UserRole.RIDER);
              await apiRequest(
                `/api/donations/${donationId}/quality-queries`,
                { method: 'POST', body: JSON.stringify({ gapCategory, question }) },
                useToken
              );
              await fetchBootstrap();
            }}
            onOpenChat={(don) => setChatState({ donationId: don.id, perspectiveRole: UserRole.RIDER })}
            onOpenPassport={(don) => setPassportDonation(don)}
            onSwitchStage={handleSwitchStage}
          />
        )}

        {activeView === 'ngo' && (
          <NgoDashboard
            currentUser={currentUser}
            ngoSpots={data.ngoSpots}
            donations={data.donations}
            offers={data.offers}
            riders={data.riders}
            language={language}
            onDemoSwitchNgo={async () => {
              await handleDemoLogin(UserRole.NGO);
            }}
            onRegisterSpot={async (payload) => {
              const useToken =
                currentUser?.role === UserRole.NGO && token
                  ? token
                  : await handleDemoLogin(UserRole.NGO);
              await apiRequest('/api/ngo/spots', { method: 'POST', body: JSON.stringify(payload) }, useToken);
              await fetchBootstrap();
            }}
            onUpdateNeed={async (spotId, needLevel, acceptingDeliveries) => {
              const useToken =
                currentUser?.role === UserRole.NGO && token
                  ? token
                  : await handleDemoLogin(UserRole.NGO);
              await apiRequest(`/api/ngo/spots/${spotId}`, {
                method: 'PATCH',
                body: JSON.stringify({ needLevel, acceptingDeliveries }),
              }, useToken);
              await fetchBootstrap();
            }}
            onRespondIncoming={async (donationId, accept) => {
              const useToken =
                currentUser?.role === UserRole.NGO && token
                  ? token
                  : await handleDemoLogin(UserRole.NGO);
              await apiRequest(`/api/ngo/donations/${donationId}/respond`, {
                method: 'POST',
                body: JSON.stringify({ accept }),
              }, useToken);
              await fetchBootstrap();
            }}
            onSwitchStage={handleSwitchStage}
          />
        )}

        {activeView === 'admin' && (
          <AdminDashboard
            currentUser={currentUser}
            stats={data.stats}
            donations={data.donations}
            offers={data.offers}
            users={data.users}
            ngoSpots={data.ngoSpots}
            compostPartners={data.compostPartners}
            qualityQueries={data.qualityQueries ?? []}
            takeawayRecommendations={data.takeawayRecommendations ?? []}
            language={language}
            onDemoSwitchAdmin={async () => {
              await handleDemoLogin(UserRole.ADMIN);
            }}
            onSetUserApproval={async (userId, status: ApprovalStatus) => {
              const useToken =
                currentUser?.role === UserRole.ADMIN && token
                  ? token
                  : await handleDemoLogin(UserRole.ADMIN);
              await apiRequest(`/api/admin/users/${userId}/approval`, {
                method: 'POST',
                body: JSON.stringify({ status }),
              }, useToken);
              await fetchBootstrap();
            }}
            onToggleRiderOnline={async (riderId, isOnline) => {
              const useToken =
                currentUser?.role === UserRole.ADMIN && token
                  ? token
                  : await handleDemoLogin(UserRole.ADMIN);
              await apiRequest('/api/rider/toggle-online', {
                method: 'POST',
                body: JSON.stringify({ riderId, isOnline }),
              }, useToken);
              await fetchBootstrap();
            }}
            onRedispatchDonation={async (donationId) => {
              const useToken =
                currentUser?.role === UserRole.ADMIN && token
                  ? token
                  : await handleDemoLogin(UserRole.ADMIN);
              await apiRequest(`/api/donations/${donationId}/redispatch`, { method: 'POST' }, useToken);
              await fetchBootstrap();
            }}
            onCascadeOffer={async (offerId) => {
              const useToken =
                currentUser?.role === UserRole.ADMIN && token
                  ? token
                  : await handleDemoLogin(UserRole.ADMIN);
              await apiRequest(`/api/offers/${offerId}/simulate-timeout`, { method: 'POST' }, useToken);
              await fetchBootstrap();
            }}
            onCompostFallback={async (donationId) => {
              const useToken =
                currentUser?.role === UserRole.ADMIN && token
                  ? token
                  : await handleDemoLogin(UserRole.ADMIN);
              await apiRequest(`/api/donations/${donationId}/compost-fallback`, { method: 'POST' }, useToken);
              await fetchBootstrap();
            }}
            onUpdateNgoSpot={async (spotId, needLevel, acceptingDeliveries) => {
              const useToken =
                currentUser?.role === UserRole.ADMIN && token
                  ? token
                  : await handleDemoLogin(UserRole.ADMIN);
              await apiRequest(`/api/ngo/spots/${spotId}`, {
                method: 'PATCH',
                body: JSON.stringify({ needLevel, acceptingDeliveries }),
              }, useToken);
              await fetchBootstrap();
            }}
            onReplyQualityQuery={async (queryId, reply) => {
              const useToken =
                currentUser?.role === UserRole.ADMIN && token
                  ? token
                  : await handleDemoLogin(UserRole.ADMIN);
              await apiRequest(`/api/quality-queries/${queryId}/reply`, {
                method: 'POST',
                body: JSON.stringify({ reply }),
              }, useToken);
              await fetchBootstrap();
            }}
            onOpenPassport={(don) => setPassportDonation(don)}
            onSwitchStage={(stage) =>
              handleNavigateWithDemoRole(
                stage,
                stage === 'donor'
                  ? UserRole.DONOR
                  : stage === 'rider'
                    ? UserRole.RIDER
                    : stage === 'ngo'
                      ? UserRole.NGO
                      : stage === 'admin'
                        ? UserRole.ADMIN
                        : undefined
              )
            }
          />
        )}

        {activeView === 'safety' && (
          <SafetyQualityDashboard
            currentUser={currentUser}
            donations={data.donations}
            offers={data.offers}
            ngoSpots={data.ngoSpots}
            compostPartners={data.compostPartners}
            qualityQueries={data.qualityQueries ?? []}
            chatMessages={data.chatMessages ?? []}
            onAskQualityQuery={async (donationId, gapCategory: QualityGapCategory, question: string) => {
              const useToken =
                currentUser?.role === UserRole.RIDER && token
                  ? token
                  : await handleDemoLogin(UserRole.RIDER);
              await apiRequest(
                `/api/donations/${donationId}/quality-queries`,
                { method: 'POST', body: JSON.stringify({ gapCategory, question }) },
                useToken
              );
              await fetchBootstrap();
            }}
            onReplyQualityQuery={async (queryId, reply) => {
              const useToken =
                (currentUser?.role === UserRole.DONOR || currentUser?.role === UserRole.ADMIN) && token
                  ? token
                  : await handleDemoLogin(UserRole.ADMIN);
              await apiRequest(
                `/api/quality-queries/${queryId}/reply`,
                { method: 'POST', body: JSON.stringify({ reply }) },
                useToken
              );
              await fetchBootstrap();
            }}
            onOpenChat={(don, role) => setChatState({ donationId: don.id, perspectiveRole: role })}
            onOpenPassport={(don) => setPassportDonation(don)}
            onSwitchStage={(stage) =>
              handleNavigateWithDemoRole(
                stage,
                stage === 'donor'
                  ? UserRole.DONOR
                  : stage === 'rider'
                    ? UserRole.RIDER
                    : stage === 'ngo'
                      ? UserRole.NGO
                      : stage === 'admin'
                        ? UserRole.ADMIN
                        : undefined
              )
            }
          />
        )}

        {activeView === 'takeaway' && (
          <TakeawayMatchDashboard
            donations={data.donations}
            offers={data.offers}
            riders={data.riders}
            ngoSpots={data.ngoSpots}
            compostPartners={data.compostPartners}
            qualityQueries={data.qualityQueries ?? []}
            takeawayRecommendations={data.takeawayRecommendations ?? []}
            onSwitchStage={(stage) =>
              handleNavigateWithDemoRole(
                stage,
                stage === 'donor'
                  ? UserRole.DONOR
                  : stage === 'rider'
                    ? UserRole.RIDER
                    : stage === 'ngo'
                      ? UserRole.NGO
                      : stage === 'admin'
                        ? UserRole.ADMIN
                        : undefined
              )
            }
          />
        )}

        {activeView === 'impact' && (
          <ZeroWasteImpactDashboard
            stats={data.stats}
            donations={data.donations}
            offers={data.offers}
            ngoSpots={data.ngoSpots}
            compostPartners={data.compostPartners}
            impactWall={data.impactWall}
            qualityQueries={data.qualityQueries ?? []}
            onCompostFallback={async (donationId) => {
              const useToken =
                currentUser && token ? token : await handleDemoLogin(UserRole.ADMIN);
              await apiRequest(`/api/donations/${donationId}/compost-fallback`, { method: 'POST' }, useToken);
              await fetchBootstrap();
            }}
            onSwitchStage={(stage) =>
              handleNavigateWithDemoRole(
                stage,
                stage === 'donor'
                  ? UserRole.DONOR
                  : stage === 'rider'
                    ? UserRole.RIDER
                    : stage === 'ngo'
                      ? UserRole.NGO
                      : stage === 'admin'
                        ? UserRole.ADMIN
                        : undefined
              )
            }
          />
        )}
      </main>

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        currentUser={currentUser}
        onDemoLogin={async (role) => {
          await handleDemoLogin(role);
          if (role === UserRole.DONOR) setActiveView('donor');
          if (role === UserRole.RIDER) setActiveView('rider');
          if (role === UserRole.NGO) setActiveView('ngo');
          if (role === UserRole.ADMIN) setActiveView('admin');
        }}
        onCredentialsLogin={handleCredentialsLogin}
        onRegister={handleRegister}
        onLogout={() => {
          setToken(null);
          setCurrentUser(null);
        }}
      />

      <SafetyPassportModal
        donation={passportDonation}
        qualityQueries={
          passportDonation
            ? (data.qualityQueries ?? []).filter((q) => q.donationId === passportDonation.id)
            : []
        }
        onClose={() => setPassportDonation(null)}
      />

      <DonationChatModal
        donation={
          chatState
            ? data.donations.find((d) => d.id === chatState.donationId) ?? null
            : null
        }
        messages={
          chatState
            ? (data.chatMessages ?? []).filter((m) => m.donationId === chatState.donationId)
            : []
        }
        perspectiveRole={chatState?.perspectiveRole ?? UserRole.RIDER}
        onSendMessage={async (donationId, message) => {
          const targetRole = chatState?.perspectiveRole ?? UserRole.RIDER;
          let useToken = token;
          if (!useToken || (currentUser?.role !== targetRole && currentUser?.role !== UserRole.ADMIN)) {
            useToken = await handleDemoLogin(targetRole);
          }
          await apiRequest(
            `/api/donations/${donationId}/chat`,
            { method: 'POST', body: JSON.stringify({ message }) },
            useToken
          );
          await fetchBootstrap();
        }}
        onClose={() => setChatState(null)}
      />
    </div>
  );
}
