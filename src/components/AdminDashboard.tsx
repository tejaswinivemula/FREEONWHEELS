import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  HelpCircle,
  LayoutDashboard,
  Leaf,
  MapPin,
  Power,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Slash,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { WorkflowStageId } from '../shared/architecture';
import { Language, TRANSLATIONS } from '../shared/i18n';
import { buildAdminCsvReport, computeAdminCommandMetrics } from '../shared/matching';
import {
  ApprovalStatus,
  CompostPartner,
  DispatchOffer,
  DispatchOfferStatus,
  Donation,
  DonationStatus,
  FoodQualityQuery,
  LivePlatformStats,
  NgoSpot,
  TakeawayRecommendation,
  UserAccount,
  UserRole,
} from '../shared/types';
import { LeafletMap } from './LeafletMap';
import { WorkflowPipelineBar } from './WorkflowPipelineBar';

interface AdminDashboardProps {
  currentUser: UserAccount | null;
  stats: LivePlatformStats;
  donations: Donation[];
  offers: DispatchOffer[];
  users: UserAccount[];
  ngoSpots: NgoSpot[];
  compostPartners: CompostPartner[];
  qualityQueries: FoodQualityQuery[];
  takeawayRecommendations: TakeawayRecommendation[];
  language: Language;
  onDemoSwitchAdmin: () => Promise<void>;
  onSetUserApproval: (userId: string, status: ApprovalStatus) => Promise<void>;
  onToggleRiderOnline: (riderId: string, isOnline: boolean) => Promise<void>;
  onRedispatchDonation: (donationId: string) => Promise<void>;
  onCascadeOffer: (offerId: string) => Promise<void>;
  onCompostFallback: (donationId: string) => Promise<void>;
  onUpdateNgoSpot: (spotId: string, needLevel: number, acceptingDeliveries: boolean) => Promise<void>;
  onReplyQualityQuery: (queryId: string, reply: string) => Promise<void>;
  onOpenPassport: (donation: Donation) => void;
  onSwitchStage?: (stage: WorkflowStageId) => void;
}

type AdminTab = 'overview' | 'people' | 'queue' | 'shelters' | 'orders';

const QUICK_REPLIES = [
  'No nuts, mild spice — safe for kids',
  'Hot and packed in clean sealed boxes',
  'Freshly cooked, veg packed separately',
];

function getShortCode(passportCode: string): string {
  const parts = passportCode.split('-');
  return `#${parts[parts.length - 1] ?? passportCode}`;
}

function getFriendlyOrderStatus(
  status: DonationStatus,
  hasAssignedRider = false
): { label: string; className: string } {
  switch (status) {
    case DonationStatus.DISPATCHING:
      if (hasAssignedRider) {
        return { label: 'Rider Assigned', className: 'bg-violet-100 text-violet-900' };
      }
      return { label: 'Finding Rider', className: 'bg-fuchsia-100 text-fuchsia-900' };
    case DonationStatus.ACCEPTED:
      return { label: 'Rider Coming', className: 'bg-violet-100 text-violet-900' };
    case DonationStatus.PICKED_UP:
      return { label: 'On the Way', className: 'bg-indigo-100 text-indigo-900' };
    case DonationStatus.DELIVERED:
      return { label: 'Delivered', className: 'bg-violet-700 text-white' };
    case DonationStatus.COMPOST_ROUTED:
      return { label: 'Sent to Compost', className: 'bg-purple-100 text-purple-900' };
    case DonationStatus.EXPIRED:
      return { label: 'Time Over', className: 'bg-slate-200 text-slate-800' };
    default:
      return { label: String(status).replace('_', ' '), className: 'bg-violet-100 text-violet-900' };
  }
}

function getFriendlyApproval(status: ApprovalStatus): { label: string; className: string } {
  switch (status) {
    case ApprovalStatus.APPROVED:
      return { label: 'Approved', className: 'bg-violet-100 text-violet-900' };
    case ApprovalStatus.PENDING:
      return { label: 'Waiting', className: 'bg-fuchsia-100 text-fuchsia-900' };
    case ApprovalStatus.SUSPENDED:
      return { label: 'Paused', className: 'bg-slate-200 text-slate-700' };
    default:
      return { label: String(status), className: 'bg-slate-100 text-slate-700' };
  }
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  stats,
  donations,
  offers,
  users,
  ngoSpots,
  compostPartners,
  qualityQueries,
  takeawayRecommendations,
  language,
  onDemoSwitchAdmin,
  onSetUserApproval,
  onToggleRiderOnline,
  onRedispatchDonation,
  onCascadeOffer,
  onCompostFallback,
  onUpdateNgoSpot,
  onReplyQualityQuery,
  onOpenPassport,
  onSwitchStage,
}) => {
  const t = TRANSLATIONS[language].admin;
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [roleFilter, setRoleFilter] = useState<'all' | 'donor' | 'rider'>('all');
  const [batchSearch, setBatchSearch] = useState('');
  const [batchStatusFilter, setBatchStatusFilter] = useState<'all' | DonationStatus>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isAdmin = currentUser?.role === UserRole.ADMIN;

  const commandMetrics = useMemo(
    () =>
      computeAdminCommandMetrics({
        donations,
        offers,
        ngoSpots,
        qualityQueries,
        users,
        totalKgSaved: stats.totalKgSaved,
      }),
    [donations, offers, ngoSpots, qualityQueries, users, stats.totalKgSaved]
  );

  const approvalCandidates = useMemo(
    () =>
      users
        .filter((u) => {
          if (u.role !== UserRole.DONOR && u.role !== UserRole.RIDER) return false;
          if (roleFilter === 'all') return true;
          return u.role === roleFilter;
        })
        .sort((a, b) => {
          const order = { [ApprovalStatus.PENDING]: 0, [ApprovalStatus.APPROVED]: 1, [ApprovalStatus.SUSPENDED]: 2 };
          return order[a.approvalStatus] - order[b.approvalStatus];
        }),
    [users, roleFilter]
  );

  const pendingOffers = offers.filter((o) => o.status === DispatchOfferStatus.PENDING);
  const openQueries = qualityQueries.filter((q) => q.status === 'open');
  const waitingTasksCount = commandMetrics.pendingApprovalsCount + pendingOffers.length + openQueries.length;

  // Unique City Health score (0–100) for the purple hero ring
  const cityHealthScore = useMemo(() => {
    const queryScore =
      qualityQueries.length === 0
        ? 100
        : Math.round((commandMetrics.resolvedQualityGapsCount / qualityQueries.length) * 100);
    const weighted = Math.round(
      commandMetrics.rescueCompletionPct * 0.45 + commandMetrics.offerAcceptancePct * 0.35 + queryScore * 0.2
    );
    return Math.max(0, Math.min(100, weighted));
  }, [commandMetrics, qualityQueries.length]);

  const cityHealthLabel = cityHealthScore >= 75 ? 'Great' : cityHealthScore >= 50 ? 'Good' : 'Needs Help';

  // SVG circular ring math
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (cityHealthScore / 100) * ringCircumference;

  // Food flow counts for the horizontal stacked breakdown bar
  const flowCounts = useMemo(() => {
    const delivered = donations.filter((d) => d.status === DonationStatus.DELIVERED).length;
    const active = donations.filter(
      (d) =>
        d.status === DonationStatus.DISPATCHING ||
        d.status === DonationStatus.ACCEPTED ||
        d.status === DonationStatus.PICKED_UP
    ).length;
    const compost = donations.filter((d) => d.status === DonationStatus.COMPOST_ROUTED).length;
    const timeOver = donations.filter((d) => d.status === DonationStatus.EXPIRED).length;
    const total = Math.max(1, delivered + active + compost + timeOver);
    return {
      delivered,
      active,
      compost,
      timeOver,
      total,
      deliveredPct: Math.round((delivered / total) * 100),
      activePct: Math.round((active / total) * 100),
      compostPct: Math.round((compost / total) * 100),
      timeOverPct: Math.round((timeOver / total) * 100),
    };
  }, [donations]);

  const filteredDonations = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    return donations.filter((d) => {
      if (batchStatusFilter !== 'all' && d.status !== batchStatusFilter) return false;
      if (!q) return true;
      return (
        d.foodTitle.toLowerCase().includes(q) ||
        d.donorOrg.toLowerCase().includes(q) ||
        d.passportCode.toLowerCase().includes(q) ||
        (d.targetNgoName ?? '').toLowerCase().includes(q)
      );
    });
  }, [donations, batchSearch, batchStatusFilter]);

  const handleExportCsv = () => {
    const csv = buildAdminCsvReport(filteredDonations);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `annadaan-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setNotice(`Downloaded ${filteredDonations.length} food orders as a report (CSV).`);
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" /> },
    {
      id: 'people',
      label: 'People & Riders',
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
      badge: commandMetrics.pendingApprovalsCount || undefined,
    },
    {
      id: 'queue',
      label: 'Pickups & Q&A',
      icon: <HelpCircle className="h-4 w-4" aria-hidden="true" />,
      badge: pendingOffers.length + openQueries.length || undefined,
    },
    { id: 'shelters', label: 'Shelters', icon: <Building2 className="h-4 w-4" aria-hidden="true" /> },
    {
      id: 'orders',
      label: `All Orders (${donations.length})`,
      icon: <ClipboardList className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {onSwitchStage && (
        <WorkflowPipelineBar
          activeStage="admin"
          donations={donations}
          offers={offers}
          ngoSpots={ngoSpots}
          qualityQueries={qualityQueries}
          compostPartnersCount={compostPartners.length}
          onSwitchStage={onSwitchStage}
        />
      )}

      {/* Clean Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-violet-200/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1D1530]">{t.title}</h1>
          <p className="mt-1 text-sm text-[#5C5272]">
            See the whole city in one place, help waiting pickups, and keep food moving safely.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-900 transition-colors hover:bg-violet-100 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download Report (CSV)
          </button>
          {!isAdmin && (
            <button
              type="button"
              onClick={onDemoSwitchAdmin}
              className="rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-800 whitespace-nowrap"
            >
              Sign In as Admin
            </button>
          )}
        </div>
      </div>

      {/* Unique Centerpiece: Purple-Lilac City Health Banner */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-violet-300/60 bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#701A75] text-white">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center gap-5 p-6 lg:col-span-9 sm:flex-row sm:items-center">
            {/* Circular City Health Ring */}
            <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:gap-2 sm:pr-5 sm:border-r sm:border-white/15">
              <div className="relative h-24 w-24">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                  <circle
                    cx="48"
                    cy="48"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={ringRadius}
                    fill="none"
                    stroke="#F0ABFC"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-bold tabular-nums leading-none text-white">
                    {cityHealthScore}
                  </span>
                  <span className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-fuchsia-200 leading-none">
                    {cityHealthLabel}
                  </span>
                </div>
              </div>
              <div className="sm:text-center">
                <p className="text-xs font-bold text-white">City Health</p>
                <p className="text-[11px] text-violet-200/85">Out of 100</p>
              </div>
            </div>

            {/* 4 Live Summary Boxes */}
            <div className="flex-1 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-200">
                  <Sparkles className="h-4 w-4 text-fuchsia-300" aria-hidden="true" />
                  <span>Live City Summary</span>
                </div>
                <span className="font-mono text-xs text-fuchsia-200">
                  CO2 Saved: {commandMetrics.co2AvoidedKg.toLocaleString('en-IN')} kg
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                  <p className="text-[11px] text-violet-200">Delivered</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                    {commandMetrics.rescueCompletionPct}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-violet-200/80">Of all food posts</p>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                  <p className="text-[11px] text-violet-200">Riders Said Yes</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-fuchsia-200">
                    {commandMetrics.offerAcceptancePct}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-violet-200/80">Fast rider replies</p>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                  <p className="text-[11px] text-violet-200">Shelter Space</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                    {commandMetrics.shelterUtilizationPct}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-violet-200/80">Across {ngoSpots.length} shelters</p>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                  <p className="text-[11px] text-violet-200">Waiting Tasks</p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-fuchsia-200">
                    {waitingTasksCount}
                  </p>
                  <p className="mt-0.5 text-[11px] text-violet-200/80">
                    {waitingTasksCount === 0 ? 'All caught up' : 'Need your help'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative hidden min-h-[170px] bg-purple-950 lg:col-span-3 lg:block">
            <img
              src="/src/assets/images/feature_lilac_rider_dispatch_1797606082377.jpg"
              alt="Rider carrying a purple warm food box"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-transparent via-[#2E1065]/30 to-[#2E1065]" />
          </div>
        </div>
      </section>

      {/* Simple 5-Card Number Strip */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-violet-200/80 bg-white px-4 py-3.5">
          <p className="text-xs text-[#5C5272]">Meals Shared</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-violet-800">
            {stats.totalMealsRescued.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-violet-200/80 bg-white px-4 py-3.5">
          <p className="text-xs text-[#5C5272]">Food Saved</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-fuchsia-800">
            {stats.totalKgSaved.toLocaleString('en-IN')} kg
          </p>
        </div>
        <div className="rounded-xl border border-violet-200/80 bg-white px-4 py-3.5">
          <p className="text-xs text-[#5C5272]">Riders Online</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1D1530]">{stats.activeRiders}</p>
        </div>
        <div className="rounded-xl border border-violet-200/80 bg-white px-4 py-3.5">
          <p className="text-xs text-[#5C5272]">Avg Pickup Time</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1D1530]">
            {stats.averageRescueMinutes} min
          </p>
        </div>
        <div className="col-span-2 rounded-xl border border-violet-200/80 bg-white px-4 py-3.5 lg:col-span-1">
          <p className="text-xs text-[#5C5272]">Sent to Compost</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-purple-800">
            {stats.zeroWasteKgDiverted} kg
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-medium text-violet-950"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Close message"
            className="rounded-lg p-1 text-violet-700 hover:bg-violet-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Organized 5-Tab Workspace Navigation */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="mt-6 flex flex-wrap items-center gap-1.5 rounded-2xl border border-violet-200/80 bg-white p-1.5"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-violet-700 text-white shadow-sm'
                  : 'text-[#5C5272] hover:bg-violet-50 hover:text-violet-950'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-fuchsia-100 text-fuchsia-900'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW (Map + To-Do Checklist + Food Flow Breakdown) */}
      {activeTab === 'overview' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <section className="space-y-3 rounded-2xl border border-violet-200/80 bg-white p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-violet-700" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[#1D1530]">{t.heatmapTitle}</h2>
              </div>
              <span className="text-xs text-[#5C5272]">Bigger circle = higher hunger need</span>
            </div>
            <LeafletMap
              donations={donations}
              riders={users.filter((u) => u.role === UserRole.RIDER)}
              ngoSpots={ngoSpots}
              compostPartners={compostPartners}
              showHeatmap
              heightClass="h-[370px]"
              ariaLabel="Admin Food and Shelter Needs Map"
            />
          </section>

          <div className="space-y-6 lg:col-span-5">
            {/* Interactive To-Do Right Now Checklist */}
            <section className="rounded-2xl border border-violet-200/80 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#1D1530]">To-Do Right Now</h2>
                <span className="font-mono text-xs font-semibold text-violet-800">
                  {waitingTasksCount === 0 ? 'All clear' : `${waitingTasksCount} waiting`}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#5C5272]">Tap any item to jump straight to it.</p>

              <div className="mt-4 space-y-2.5">
                {[
                  {
                    id: 'people' as AdminTab,
                    title: 'People Waiting Approval',
                    subtitle: 'New donors or riders to verify',
                    count: commandMetrics.pendingApprovalsCount,
                  },
                  {
                    id: 'queue' as AdminTab,
                    title: 'Rider Requests Waiting',
                    subtitle: '60-second timer active right now',
                    count: pendingOffers.length,
                  },
                  {
                    id: 'queue' as AdminTab,
                    title: 'Open Food Questions',
                    subtitle: 'Riders waiting for kitchen answers',
                    count: openQueries.length,
                  },
                ].map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                      item.count > 0
                        ? 'border-fuchsia-200 bg-fuchsia-50/70 hover:border-fuchsia-400'
                        : 'border-violet-100 bg-[#FAF8FC] hover:border-violet-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {item.count > 0 ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-fuchsia-200/70 font-mono text-xs font-bold text-fuchsia-950">
                          {item.count}
                        </span>
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                      <div>
                        <p className="text-xs font-bold text-[#1D1530]">{item.title}</p>
                        <p className="text-[11px] text-[#5C5272]">{item.subtitle}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#5C5272]" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>

            {/* Unique Visual Breakdown: Where Every Food Order Went */}
            <section className="rounded-2xl border border-violet-200/80 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#1D1530]">Where Food Went</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="text-xs font-semibold text-violet-700 hover:text-violet-950"
                >
                  See all →
                </button>
              </div>
              <p className="mt-0.5 text-xs text-[#5C5272]">Live split across all {donations.length} food orders.</p>

              <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-violet-100">
                {flowCounts.delivered > 0 && (
                  <div
                    className="h-full bg-violet-700"
                    style={{ width: `${(flowCounts.delivered / flowCounts.total) * 100}%` }}
                    title={`Delivered: ${flowCounts.delivered}`}
                  />
                )}
                {flowCounts.active > 0 && (
                  <div
                    className="h-full bg-fuchsia-500"
                    style={{ width: `${(flowCounts.active / flowCounts.total) * 100}%` }}
                    title={`Active: ${flowCounts.active}`}
                  />
                )}
                {flowCounts.compost > 0 && (
                  <div
                    className="h-full bg-purple-400"
                    style={{ width: `${(flowCounts.compost / flowCounts.total) * 100}%` }}
                    title={`Compost: ${flowCounts.compost}`}
                  />
                )}
                {flowCounts.timeOver > 0 && (
                  <div
                    className="h-full bg-slate-300"
                    style={{ width: `${(flowCounts.timeOver / flowCounts.total) * 100}%` }}
                    title={`Time Over: ${flowCounts.timeOver}`}
                  />
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-[#FAF8FC] px-3 py-2">
                  <span className="flex items-center gap-2 text-[#3B3054]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-violet-700" />
                    Delivered
                  </span>
                  <span className="font-mono font-bold text-[#1D1530]">{flowCounts.delivered}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#FAF8FC] px-3 py-2">
                  <span className="flex items-center gap-2 text-[#3B3054]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-fuchsia-500" />
                    Active
                  </span>
                  <span className="font-mono font-bold text-[#1D1530]">{flowCounts.active}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#FAF8FC] px-3 py-2">
                  <span className="flex items-center gap-2 text-[#3B3054]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-purple-400" />
                    Compost
                  </span>
                  <span className="font-mono font-bold text-[#1D1530]">{flowCounts.compost}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#FAF8FC] px-3 py-2">
                  <span className="flex items-center gap-2 text-[#3B3054]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
                    Time Over
                  </span>
                  <span className="font-mono font-bold text-[#1D1530]">{flowCounts.timeOver}</span>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: PEOPLE & RIDERS */}
      {activeTab === 'people' && (
        <section className="mt-6 rounded-2xl border border-violet-200/80 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#1D1530]">
                <ShieldCheck className="h-5 w-5 text-violet-700" aria-hidden="true" />
                {t.approvalsTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5272]">Approve new partners or turn a rider online or offline.</p>
            </div>
            <div className="flex rounded-xl bg-violet-50 p-1 text-xs">
              {([
                { id: 'all', label: 'All' },
                { id: 'donor', label: 'Donors' },
                { id: 'rider', label: 'Riders' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRoleFilter(f.id)}
                  className={`rounded-lg px-3 py-1.5 font-semibold ${
                    roleFilter === f.id ? 'bg-white text-violet-900 shadow-sm' : 'text-[#5C5272] hover:text-[#1D1530]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {approvalCandidates.map((u) => {
              const statusBadge = getFriendlyApproval(u.approvalStatus);
              return (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#1D1530]">{u.name}</p>
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusBadge.className}`}>
                        {statusBadge.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#5C5272]">
                      {u.role === UserRole.DONOR ? 'Donor' : 'Rider'} · {u.organization}
                    </p>
                    {u.role === UserRole.RIDER && (
                      <p className="mt-1 text-[11px] font-semibold text-indigo-800">
                        {u.isOnline ? 'Online right now' : 'Offline'}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {u.role === UserRole.RIDER && u.approvalStatus === ApprovalStatus.APPROVED && (
                      <button
                        type="button"
                        disabled={busyKey === `toggle-${u.id}`}
                        onClick={async () => {
                          setBusyKey(`toggle-${u.id}`);
                          try {
                            if (!isAdmin) await onDemoSwitchAdmin();
                            await onToggleRiderOnline(u.id, !u.isOnline);
                            setNotice(`${u.name} is now ${!u.isOnline ? 'Online' : 'Offline'}.`);
                          } finally {
                            setBusyKey(null);
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                          u.isOnline
                            ? 'border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
                            : 'border-violet-200 bg-white text-[#5C5272] hover:bg-violet-50'
                        }`}
                      >
                        <Power className="h-3 w-3" aria-hidden="true" />
                        {u.isOnline ? 'Set Offline' : 'Set Online'}
                      </button>
                    )}

                    {u.approvalStatus !== ApprovalStatus.APPROVED && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!isAdmin) await onDemoSwitchAdmin();
                          await onSetUserApproval(u.id, ApprovalStatus.APPROVED);
                          setNotice(`Approved ${u.name}.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-800"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Approve
                      </button>
                    )}
                    {u.approvalStatus !== ApprovalStatus.SUSPENDED && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!isAdmin) await onDemoSwitchAdmin();
                          await onSetUserApproval(u.id, ApprovalStatus.SUSPENDED);
                          setNotice(`Paused ${u.name}.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Slash className="h-3.5 w-3.5" aria-hidden="true" />
                        Pause
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: PICKUPS & FOOD QUESTIONS */}
      {activeTab === 'queue' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-violet-200/80 bg-white p-6">
            <div className="flex items-center justify-between gap-2 border-b border-violet-100 pb-3.5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1D1530]">Waiting Rider Requests</h2>
                <p className="mt-0.5 text-xs text-[#5C5272]">If a rider is busy, move the pickup to the next closest one.</p>
              </div>
              <span className="rounded-md bg-violet-100 px-2 py-0.5 font-mono text-xs font-semibold text-violet-900">
                {pendingOffers.length} waiting
              </span>
            </div>

            {pendingOffers.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-violet-200 p-6 text-center text-xs text-[#5C5272]">
                No rider requests are waiting right now.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {pendingOffers.map((off) => {
                  const don = donations.find((d) => d.id === off.donationId);
                  return (
                    <div
                      key={off.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-3.5 text-xs"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#1D1530]">{don?.foodTitle ?? 'Food Pickup'}</p>
                        <p className="mt-0.5 text-[#5C5272]">
                          Asked <strong className="text-[#1D1530]">{off.riderName}</strong> · {off.radiusTierKm} km away · Match {off.matchScore}/100
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyKey === off.id}
                        onClick={async () => {
                          setBusyKey(off.id);
                          try {
                            if (!isAdmin) await onDemoSwitchAdmin();
                            await onCascadeOffer(off.id);
                            setNotice(`Moved ${don?.foodTitle ?? off.batchLabel} to the next closest rider.`);
                          } finally {
                            setBusyKey(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-300 bg-fuchsia-50 px-3 py-1.5 text-xs font-semibold text-fuchsia-900 hover:bg-fuchsia-100 whitespace-nowrap"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Ask Next Rider
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-violet-200/80 bg-white p-6">
            <div className="flex items-center justify-between gap-2 border-b border-violet-100 pb-3.5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1D1530]">Open Food Questions</h2>
                <p className="mt-0.5 text-xs text-[#5C5272]">Help answer rider questions about spice, nuts, or packing.</p>
              </div>
              <span className="rounded-md bg-fuchsia-100 px-2 py-0.5 font-mono text-xs font-semibold text-fuchsia-900">
                {openQueries.length} open
              </span>
            </div>

            {openQueries.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-violet-200 p-6 text-center text-xs text-[#5C5272]">
                All rider food questions are answered ({commandMetrics.resolvedQualityGapsCount} total).
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {openQueries.map((q) => {
                  const don = donations.find((d) => d.id === q.donationId);
                  return (
                    <div key={q.id} className="rounded-xl border border-fuchsia-200 bg-fuchsia-50/60 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C5272]">
                        <span>
                          <strong className="text-[#1D1530]">{q.riderName}</strong> asked about{' '}
                          <strong className="text-violet-900">{don?.foodTitle ?? getShortCode(q.donationId)}</strong>
                        </span>
                        <span className="font-semibold text-fuchsia-800">Needs Answer</span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-[#1D1530]">{q.question}</p>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {QUICK_REPLIES.map((quick) => (
                          <button
                            key={quick}
                            type="button"
                            onClick={() => setReplyDrafts((prev) => ({ ...prev, [q.id]: quick }))}
                            className="rounded-md border border-violet-200 bg-white px-2 py-1 text-[11px] text-[#3B3054] hover:bg-violet-50"
                          >
                            {quick}
                          </button>
                        ))}
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <input
                          type="text"
                          aria-label={`Admin reply for ${q.id}`}
                          value={replyDrafts[q.id] ?? ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="Type a simple answer..."
                          className="min-w-[180px] flex-1 rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs focus:border-violet-700 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busyKey === q.id || (replyDrafts[q.id] ?? '').trim().length < 2}
                          onClick={async () => {
                            const reply = (replyDrafts[q.id] ?? '').trim();
                            if (reply.length < 2) return;
                            setBusyKey(q.id);
                            try {
                              if (!isAdmin) await onDemoSwitchAdmin();
                              await onReplyQualityQuery(q.id, reply);
                              setReplyDrafts((prev) => ({ ...prev, [q.id]: '' }));
                              setNotice('Answer saved and sent to the rider.');
                            } finally {
                              setBusyKey(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50 whitespace-nowrap"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          Send Reply
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: SHELTERS */}
      {activeTab === 'shelters' && (
        <section className="mt-6 rounded-2xl border border-violet-200/80 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-100 pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#1D1530]">
                <Building2 className="h-5 w-5 text-violet-700" aria-hidden="true" />
                Shelter Need & Space Controls
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5272]">Choose which shelters need food most urgently or pause full ones.</p>
            </div>
            <span className="rounded-lg bg-violet-100 px-3 py-1 font-mono text-xs font-semibold text-violet-900">
              {commandMetrics.shelterUtilizationPct}% Full Overall
            </span>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {ngoSpots.map((spot) => {
              const pct = Math.min(100, Math.round((spot.currentOccupancy / Math.max(1, spot.capacityMeals)) * 100));
              return (
                <div key={spot.id} className="rounded-2xl border border-violet-200/80 bg-[#FAF8FC] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#1D1530]">{spot.name}</p>
                      <p className="mt-0.5 text-xs text-[#5C5272]">
                        {spot.category} · {spot.currentOccupancy} of {spot.capacityMeals} meals used ({pct}%)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!isAdmin) await onDemoSwitchAdmin();
                        await onUpdateNgoSpot(spot.id, spot.needLevel, !spot.acceptingDeliveries);
                        setNotice(
                          `${spot.name} is now ${!spot.acceptingDeliveries ? 'accepting' : 'pausing'} food deliveries.`
                        );
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                        spot.acceptingDeliveries
                          ? 'bg-violet-700 text-white hover:bg-violet-800'
                          : 'border border-fuchsia-300 bg-fuchsia-50 text-fuchsia-900 hover:bg-fuchsia-100'
                      }`}
                    >
                      {spot.acceptingDeliveries ? 'Accepting Food' : 'Paused'}
                    </button>
                  </div>

                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-violet-200/70">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#5C5272]">Food Need Level</span>
                    <select
                      aria-label={`Admin need priority for ${spot.name}`}
                      value={spot.needLevel}
                      onChange={async (e) => {
                        if (!isAdmin) await onDemoSwitchAdmin();
                        await onUpdateNgoSpot(spot.id, Number(e.target.value), spot.acceptingDeliveries);
                        setNotice(`Updated food need for ${spot.name} to ${e.target.value}/5.`);
                      }}
                      className="rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#1D1530]"
                    >
                      <option value={5}>Need 5 · Urgent</option>
                      <option value={4}>Need 4 · High</option>
                      <option value={3}>Need 3 · Medium</option>
                      <option value={2}>Need 2 · Low</option>
                      <option value={1}>Need 1 · Full</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 5: ALL ORDERS */}
      {activeTab === 'orders' && (
        <section className="mt-6 rounded-2xl border border-violet-200/80 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1D1530]">All Food Orders</h2>
              <p className="mt-0.5 text-xs text-[#5C5272]">Search any order, alert riders again, or send to compost.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-52 sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5C5272]" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Search food orders"
                  value={batchSearch}
                  onChange={(e) => setBatchSearch(e.target.value)}
                  placeholder="Search food, donor, code..."
                  className="w-full rounded-lg border border-violet-200 bg-[#FAF8FC] py-1.5 pl-8 pr-3 text-xs text-[#1D1530] focus:border-violet-700 focus:outline-none"
                />
              </div>
              <select
                aria-label="Filter orders by status"
                value={batchStatusFilter}
                onChange={(e) => setBatchStatusFilter(e.target.value as 'all' | DonationStatus)}
                className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1D1530]"
              >
                <option value="all">All Statuses</option>
                <option value={DonationStatus.DISPATCHING}>Finding Rider</option>
                <option value={DonationStatus.ACCEPTED}>Rider Coming</option>
                <option value={DonationStatus.PICKED_UP}>On the Way</option>
                <option value={DonationStatus.DELIVERED}>Delivered</option>
                <option value={DonationStatus.COMPOST_ROUTED}>Sent to Compost</option>
                <option value={DonationStatus.EXPIRED}>Time Over</option>
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-violet-200/80 text-xs text-[#5C5272]">
                  <th className="py-2.5 pr-4 font-semibold">Code</th>
                  <th className="py-2.5 pr-4 font-semibold">Food Item</th>
                  <th className="py-2.5 pr-4 font-semibold">Donor</th>
                  <th className="py-2.5 pr-4 text-right font-semibold">Amount</th>
                  <th className="py-2.5 pr-4 text-right font-semibold">Meals</th>
                  <th className="py-2.5 pr-4 font-semibold">Going To</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-100">
                {filteredDonations.map((d) => {
                  const statusBadge = getFriendlyOrderStatus(d.status, d.assignedRiderNames.length > 0);
                  return (
                    <tr key={d.id} className="hover:bg-violet-50/40">
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-violet-800 whitespace-nowrap">
                        {getShortCode(d.passportCode)}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[#1D1530]">{d.foodTitle}</td>
                      <td className="py-3 pr-4 text-xs text-[#5C5272]">{d.isAnonymous ? 'Anonymous' : d.donorOrg}</td>
                      <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {d.quantityKg} kg
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {d.platesEstimate}
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#5C5272]">
                        {d.targetNgoName ?? d.compostPartnerName ?? 'Nearest Shelter'}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusBadge.className}`}>
                          {statusBadge.label}
                        </span>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                          {d.status === DonationStatus.DISPATCHING && (
                            <button
                              type="button"
                              disabled={busyKey === `ping-${d.id}`}
                              onClick={async () => {
                                setBusyKey(`ping-${d.id}`);
                                try {
                                  if (!isAdmin) await onDemoSwitchAdmin();
                                  await onRedispatchDonation(d.id);
                                  setNotice(`Alerted nearby riders again for ${d.foodTitle}.`);
                                } finally {
                                  setBusyKey(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-fuchsia-300 bg-fuchsia-50 px-2.5 py-1 text-xs font-semibold text-fuchsia-900 hover:bg-fuchsia-100 whitespace-nowrap"
                            >
                              <RefreshCw className="h-3 w-3 shrink-0" aria-hidden="true" />
                              Ask Again
                            </button>
                          )}
                          {(d.status === DonationStatus.DISPATCHING || d.status === DonationStatus.ACCEPTED) && (
                            <button
                              type="button"
                              disabled={busyKey === `comp-${d.id}`}
                              onClick={async () => {
                                setBusyKey(`comp-${d.id}`);
                                try {
                                  if (!isAdmin) await onDemoSwitchAdmin();
                                  await onCompostFallback(d.id);
                                  setNotice(`Sent ${d.foodTitle} safely to a compost partner.`);
                                } finally {
                                  setBusyKey(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-violet-200 px-2.5 py-1 text-xs font-medium text-violet-900 hover:bg-violet-50 whitespace-nowrap"
                            >
                              <Leaf className="h-3 w-3 shrink-0 text-purple-700" aria-hidden="true" />
                              Compost
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenPassport(d)}
                            className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#1D1530] hover:bg-violet-50 whitespace-nowrap"
                          >
                            <QrCode className="h-3 w-3 shrink-0" aria-hidden="true" />
                            QR Safety
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredDonations.length === 0 && (
              <p className="mt-4 rounded-xl border border-dashed border-violet-200 p-6 text-center text-sm text-[#5C5272]">
                No food orders match your search.
              </p>
            )}
          </div>
        </section>
      )}

      {/* Bottom Helpful Pages Strip */}
      {onSwitchStage && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200/80 bg-white px-5 py-4 text-xs">
          <span className="text-[#5C5272]">
            <strong className="text-[#1D1530]">More helpful pages:</strong> Open safety checks, takeaway picks, or compost hubs.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSwitchStage('safety')}
              className="rounded-lg border border-fuchsia-200 bg-fuchsia-50 px-3 py-1.5 font-semibold text-fuchsia-900 hover:bg-fuchsia-100 whitespace-nowrap"
            >
              Safety & Chat ({commandMetrics.openQualityGapsCount} open) →
            </button>
            <button
              type="button"
              onClick={() => onSwitchStage('takeaway')}
              className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 font-semibold text-violet-900 hover:bg-violet-100 whitespace-nowrap"
            >
              Takeaway & Match ({takeawayRecommendations.length}) →
            </button>
            <button
              type="button"
              onClick={() => onSwitchStage('impact')}
              className="rounded-lg border border-violet-200 bg-white px-3 py-1.5 font-semibold text-[#1D1530] hover:bg-violet-50 whitespace-nowrap"
            >
              Compost & Impact ({compostPartners.length} hubs) →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
