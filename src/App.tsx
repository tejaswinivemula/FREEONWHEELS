import React, { useCallback, useEffect, useState } from 'react';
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

export default function App() {
  const [data, setData] = useState<AppBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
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

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Could not load AnnaDaan Rush data');
      const payload = (await res.json()) as AppBootstrapPayload;
      setData(payload);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not connect to the server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();

    const socket: Socket = io({
      transports: ['websocket', 'polling'],
    });
    socket.on('state:sync', (payload: AppBootstrapPayload) => {
      setData(payload);
      setLoading(false);
    });
    return () => {
      socket.disconnect();
    };
  }, [fetchBootstrap]);

  const apiRequest = useCallback(
    async (url: string, options: RequestInit = {}, overrideToken?: string) => {
      const activeToken = overrideToken ?? token;
      const headers = new Headers(options.headers);
      headers.set('Content-Type', 'application/json');
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      const res = await fetch(url, { ...options, headers });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || `Request failed (${res.status})`);
      }
      return body;
    },
    [token]
  );

  const handleDemoLogin = useCallback(async (role: UserRole): Promise<string> => {
    const res = await fetch('/api/auth/demo-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Demo login failed');
    setToken(body.token);
    setCurrentUser(body.user);
    return body.token as string;
  }, []);

  const handleCredentialsLogin = async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Wrong email or password. Please try again.');
    setToken(body.token);
    setCurrentUser(body.user);
    if (body.user.role === UserRole.DONOR) setActiveView('donor');
    if (body.user.role === UserRole.RIDER) setActiveView('rider');
    if (body.user.role === UserRole.NGO) setActiveView('ngo');
    if (body.user.role === UserRole.ADMIN) setActiveView('admin');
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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Registration failed');
    setToken(body.token);
    setCurrentUser(body.user);
    if (body.user.role === UserRole.DONOR) setActiveView('donor');
    if (body.user.role === UserRole.RIDER) setActiveView('rider');
    if (body.user.role === UserRole.NGO) setActiveView('ngo');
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
        <div className="rounded-2xl border border-violet-200 bg-white px-8 py-6 text-center">
          <p className="font-display text-lg font-bold text-violet-800">AnnaDaan Rush</p>
          <p className="mt-1 text-sm text-[#5C5272]">Connecting to AnnaDaan Rush...</p>
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8FC] px-4">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-[#1D1530]">Could not load live data</h1>
          <p className="mt-2 text-sm text-[#5C5272]">{loadError || 'Connection lost'}</p>
          <button
            type="button"
            onClick={fetchBootstrap}
            className="mt-4 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800"
          >
            Try Again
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
                const res = await fetch(`/api/auth/demo-rider/${riderId}`, { method: 'POST' });
                const body = await res.json();
                if (res.ok) {
                  setToken(body.token);
                  setCurrentUser(body.user);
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
