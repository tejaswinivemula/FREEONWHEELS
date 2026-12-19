import React, { useEffect, useState } from 'react';
import {
  Award,
  Camera,
  CheckSquare,
  Clock,
  HelpCircle,
  Leaf,
  MessageCircle,
  Navigation,
  PackageCheck,
  QrCode,
  Send,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { WorkflowStageId } from '../shared/architecture';
import { Language, TRANSLATIONS } from '../shared/i18n';
import {
  ChatMessage,
  DispatchOffer,
  DispatchOfferStatus,
  Donation,
  DonationStatus,
  FoodQualityQuery,
  NgoSpot,
  QualityGapCategory,
  TakeawayRecommendation,
  UserAccount,
  UserRole,
} from '../shared/types';
import { LeafletMap } from './LeafletMap';
import { WorkflowPipelineBar } from './WorkflowPipelineBar';

interface RiderDashboardProps {
  currentUser: UserAccount | null;
  donations: Donation[];
  offers: DispatchOffer[];
  riders: UserAccount[];
  ngoSpots: NgoSpot[];
  qualityQueries: FoodQualityQuery[];
  chatMessages: ChatMessage[];
  takeawayRecommendations: TakeawayRecommendation[];
  language: Language;
  onRequireAuth: () => void;
  onDemoSwitchRider: (riderId?: string) => Promise<void>;
  onRedispatchDonation: (donationId: string) => Promise<void>;
  onToggleOnline: (isOnline: boolean) => Promise<void>;
  onRespondOffer: (offerId: string, action: 'accept' | 'decline') => Promise<void>;
  onConfirmPickup: (
    donationId: string,
    checklist: { temperatureOk: boolean; packagingSealed: boolean; smellFresh: boolean; withinTimeWindow: boolean }
  ) => Promise<void>;
  onConfirmDelivery: (donationId: string, dropoffPhotoUrl: string) => Promise<void>;
  onCompostFallback: (donationId: string) => Promise<void>;
  onAskQualityQuery: (donationId: string, gapCategory: QualityGapCategory, question: string) => Promise<void>;
  onOpenChat: (donation: Donation) => void;
  onOpenPassport: (donation: Donation) => void;
  onSwitchStage?: (stage: WorkflowStageId) => void;
}

export const RiderDashboard: React.FC<RiderDashboardProps> = ({
  currentUser,
  donations,
  offers,
  riders,
  ngoSpots,
  qualityQueries,
  chatMessages,
  takeawayRecommendations,
  language,
  onRequireAuth,
  onDemoSwitchRider,
  onRedispatchDonation,
  onToggleOnline,
  onRespondOffer,
  onConfirmPickup,
  onConfirmDelivery,
  onCompostFallback,
  onAskQualityQuery,
  onOpenChat,
  onOpenPassport,
  onSwitchStage,
}) => {
  const t = TRANSLATIONS[language].rider;
  const [riderTab, setRiderTab] = useState<'all' | 'active' | 'offers' | 'map'>('all');
  const activeRider =
    currentUser?.role === UserRole.RIDER
      ? riders.find((r) => r.id === currentUser.id) ?? currentUser
      : riders[0] ?? null;

  const [nowMs, setNowMs] = useState(Date.now());
  const [tempOk, setTempOk] = useState(true);
  const [sealOk, setSealOk] = useState(true);
  const [smellOk, setSmellOk] = useState(true);
  const [timeOk, setTimeOk] = useState(true);
  const [dropoffPhoto, setDropoffPhoto] = useState('/src/assets/images/rider_lilac_parcel_delivery_1797605428571.jpg');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [openGapDonationId, setOpenGapDonationId] = useState<string | null>(null);
  const [gapCategory, setGapCategory] = useState<QualityGapCategory>('Allergens & Ingredients');
  const [gapQuestion, setGapQuestion] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const isSignedInAsRider = currentUser?.role === UserRole.RIDER || currentUser?.role === UserRole.ADMIN;

  const myPendingOffers = offers.filter(
    (o) =>
      o.status === DispatchOfferStatus.PENDING &&
      (activeRider ? o.riderId === activeRider.id : true)
  );

  const otherPendingOffers = offers.filter(
    (o) => o.status === DispatchOfferStatus.PENDING && (!activeRider || o.riderId !== activeRider.id)
  );

  const myActiveDonations = donations.filter(
    (d) =>
      (d.status === DonationStatus.DISPATCHING ||
        d.status === DonationStatus.ACCEPTED ||
        d.status === DonationStatus.PICKED_UP) &&
      (activeRider ? d.assignedRiderIds.includes(activeRider.id) : d.assignedRiderIds.length > 0)
  );

  const handleDropoffPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDropoffPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const ensureRiderAuth = async (): Promise<boolean> => {
    if (isSignedInAsRider) return true;
    await onDemoSwitchRider();
    return true;
  };

  const renderQualityGapSection = (donationId: string) => {
    const queries = qualityQueries.filter((q) => q.donationId === donationId);
    const isComposerOpen = openGapDonationId === donationId;
    const quickPrompts: Array<{ cat: QualityGapCategory; text: string }> = [
      { cat: 'Cooking Time & Temp', text: 'Was this reheated above 60°C before sealing?' },
      { cat: 'Allergens & Ingredients', text: 'Any nuts, peanuts, or dairy allergens in this batch?' },
      { cat: 'Spice Level (Kids/Elders)', text: 'Is the spice level mild enough for children and elders?' },
      { cat: 'Storage & Packaging', text: 'Are veg and non-veg containers packed separately?' },
    ];

    return (
      <div className="mt-4 rounded-xl border border-violet-200/80 bg-white p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D1530]">
            <HelpCircle className="h-4 w-4 text-fuchsia-700" aria-hidden="true" />
            <span>Food Questions ({queries.length})</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpenGapDonationId(isComposerOpen ? null : donationId);
              setGapQuestion('');
            }}
            className="rounded-lg border border-fuchsia-300 bg-fuchsia-50 px-2.5 py-1 text-xs font-semibold text-fuchsia-900 hover:bg-fuchsia-100 whitespace-nowrap"
          >
            {isComposerOpen ? 'Close' : 'Ask a Food Question'}
          </button>
        </div>

        {queries.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5">
            {queries.map((q) => (
              <div key={q.id} className="rounded-lg bg-[#FAF8FC] px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#5C5272]">
                  <span className="font-semibold text-[#1D1530]">{q.gapCategory}</span>
                  <span className={q.status === 'answered' ? 'font-semibold text-violet-800' : 'font-semibold text-fuchsia-800'}>
                    {q.status === 'answered' ? 'Answered' : 'Waiting for Reply'}
                  </span>
                </div>
                <p className="mt-1 text-[#1D1530]">{q.question}</p>
                {q.donorReply && (
                  <p className="mt-1.5 rounded bg-violet-50 px-2.5 py-1.5 font-medium text-violet-950">
                    Donor Reply: {q.donorReply}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {isComposerOpen && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (gapQuestion.trim().length < 5) return;
              setBusyId(`gap-${donationId}`);
              try {
                await ensureRiderAuth();
                await onAskQualityQuery(donationId, gapCategory, gapQuestion.trim());
                setGapQuestion('');
                setOpenGapDonationId(null);
                setStatusMsg('Question sent to the donor.');
              } finally {
                setBusyId(null);
              }
            }}
            className="mt-3 space-y-2.5 border-t border-slate-200 pt-3"
          >
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((preset) => (
                <button
                  key={preset.cat}
                  type="button"
                  onClick={() => {
                    setGapCategory(preset.cat);
                    setGapQuestion(preset.text);
                  }}
                  className="rounded-md border border-violet-200 bg-violet-50/50 px-2 py-1 text-[11px] text-[#3B3054] hover:bg-violet-100"
                >
                  {preset.cat}
                </button>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-[190px_1fr]">
              <select
                aria-label="Food quality gap category"
                value={gapCategory}
                onChange={(e) => setGapCategory(e.target.value as QualityGapCategory)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800"
              >
                <option value="Cooking Time & Temp">Cooking Time & Temp</option>
                <option value="Allergens & Ingredients">Allergens & Ingredients</option>
                <option value="Spice Level (Kids/Elders)">Spice Level (Kids/Elders)</option>
                <option value="Storage & Packaging">Storage & Packaging</option>
                <option value="Other Hygiene Info">Other Hygiene Info</option>
              </select>
              <input
                type="text"
                required
                minLength={5}
                aria-label="Food quality question for donor"
                value={gapQuestion}
                onChange={(e) => setGapQuestion(e.target.value)}
                placeholder="Ask about heat, nuts, spice for kids, or packing..."
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-violet-700 focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busyId === `gap-${donationId}` || gapQuestion.trim().length < 5}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Send Question to Donor
              </button>
            </div>
          </form>
        )}
      </div>
    );
  };

  const leaderboard = [...riders].sort((a, b) => b.points - a.points);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {onSwitchStage && (
        <WorkflowPipelineBar
          activeStage="rider"
          donations={donations}
          offers={offers}
          ngoSpots={ngoSpots}
          qualityQueries={qualityQueries}
          onSwitchStage={onSwitchStage}
        />
      )}
      {/* Rider Header & Online Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-violet-200/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1D1530]">{t.title}</h1>
          {activeRider && (
            <p className="mt-1 text-sm text-[#5C5272]">
              {activeRider.name} · {activeRider.vehicleType} ({activeRider.capacityKg} kg) ·{' '}
              <span className="font-semibold text-fuchsia-800">{activeRider.badge} Badge</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-[#5C5272]">
            <span>Rider:</span>
            <select
              aria-label="Select active fleet rider"
              value={activeRider?.id ?? ''}
              onChange={(e) => onDemoSwitchRider(e.target.value)}
              className="rounded-lg border border-violet-200 bg-white px-2.5 py-2 text-xs font-semibold text-[#1D1530]"
            >
              {riders
                .filter((r) => r.approvalStatus === 'approved')
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.badge})
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            onClick={async () => {
              await ensureRiderAuth();
              await onToggleOnline(!(activeRider?.isOnline ?? true));
            }}
            className={`min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-colors whitespace-nowrap ${
              activeRider?.isOnline ? 'bg-violet-700 hover:bg-violet-800' : 'bg-slate-600 hover:bg-slate-700'
            }`}
          >
            {activeRider?.isOnline ? t.online : t.offline}
          </button>
        </div>
      </div>

      {/* Rider KPI Strip */}
      {activeRider && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-violet-200/80 bg-white p-4">
            <p className="text-xs text-[#5C5272]">Earnings</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-violet-800">
              ₹{activeRider.earningsInr.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-xl border border-violet-200/80 bg-white p-4">
            <p className="text-xs text-[#5C5272]">Points</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-fuchsia-800">
              {activeRider.points.toLocaleString('en-IN')} pts
            </p>
          </div>
          <div className="rounded-xl border border-violet-200/80 bg-white p-4">
            <p className="text-xs text-[#5C5272]">Badge</p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold text-[#1D1530]">
              <Award className="h-5 w-5 text-purple-700" aria-hidden="true" />
              {activeRider.badge}
            </p>
          </div>
          <div className="rounded-xl border border-violet-200/80 bg-white p-4">
            <p className="text-xs text-[#5C5272]">Deliveries Done</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1D1530]">
              {activeRider.deliveriesCount}
            </p>
          </div>
        </div>
      )}

      {statusMsg && (
        <div role="status" className="mt-5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-medium text-violet-950">
          {statusMsg}
        </div>
      )}

      {/* Organized Console Section Switcher */}
      <div className="mt-6 flex flex-wrap items-center gap-1 rounded-xl border border-violet-200/80 bg-white p-1" role="tablist" aria-label="Rider Console Views">
        <button
          type="button"
          role="tab"
          aria-selected={riderTab === 'all'}
          onClick={() => setRiderTab('all')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
            riderTab === 'all' ? 'bg-violet-700 text-white' : 'text-[#5C5272] hover:text-[#1D1530]'
          }`}
        >
          All
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={riderTab === 'active'}
          onClick={() => setRiderTab('active')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
            riderTab === 'active' ? 'bg-violet-700 text-white' : 'text-[#5C5272] hover:text-[#1D1530]'
          }`}
        >
          1. My Jobs ({myActiveDonations.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={riderTab === 'offers'}
          onClick={() => setRiderTab('offers')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
            riderTab === 'offers' ? 'bg-violet-700 text-white' : 'text-[#5C5272] hover:text-[#1D1530]'
          }`}
        >
          2. New Pickups ({myPendingOffers.length + otherPendingOffers.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={riderTab === 'map'}
          onClick={() => setRiderTab('map')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
            riderTab === 'map' ? 'bg-violet-700 text-white' : 'text-[#5C5272] hover:text-[#1D1530]'
          }`}
        >
          3. Map & Top Riders
        </button>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Left: Ranked Offers & Active Pickup Execution */}
        {riderTab !== 'map' && (
        <div className={`space-y-6 ${riderTab === 'all' ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
          {/* Active Assigned Jobs */}
          {(riderTab === 'all' || riderTab === 'active') && myActiveDonations.map((don) => {
            const targetNgo = ngoSpots.find((s) => s.id === don.targetNgoId);
            const isPendingPickup =
              don.status === DonationStatus.ACCEPTED || don.status === DonationStatus.DISPATCHING;
            const navUrl = isPendingPickup
              ? `https://www.openstreetmap.org/directions?from=${activeRider?.lat ?? 12.9784},${activeRider?.lng ?? 77.6408}&to=${don.lat},${don.lng}`
              : `https://www.openstreetmap.org/directions?from=${don.lat},${don.lng}&to=${targetNgo?.lat ?? 12.961},${targetNgo?.lng ?? 77.6387}`;

            return (
              <div key={don.id} className="rounded-2xl border border-violet-300 bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-violet-700">
                      {isPendingPickup
                        ? 'STEP 1 · PICK UP & CHECK FOOD'
                        : 'STEP 2 · TAKE FOOD TO SHELTER'}
                    </p>
                    <h2 className="mt-1 font-display text-xl font-bold text-[#1D1530]">{don.foodTitle}</h2>
                    <p className="mt-1 text-xs text-[#5C5272]">
                      Pickup: {don.pickupAddress} · {don.quantityKg} kg ({don.platesEstimate} meals)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenChat(don)}
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-600 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Chat with Donor ({chatMessages.filter((m) => m.donationId === don.id).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPassport(don)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      Passport
                    </button>
                    <a
                      href={navUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1D1530] px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-950"
                    >
                      <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                      Navigate
                    </a>
                  </div>
                </div>

                {isPendingPickup ? (
                  <div className="mt-5 rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#1D1530]">
                      <CheckSquare className="h-4 w-4 text-violet-700" aria-hidden="true" />
                      {t.checklistTitle}
                    </h3>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input type="checkbox" checked={tempOk} onChange={(e) => setTempOk(e.target.checked)} className="h-4 w-4" />
                        Hot (&ge;60°C) or Cold (&le;5°C)
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input type="checkbox" checked={sealOk} onChange={(e) => setSealOk(e.target.checked)} className="h-4 w-4" />
                        Clean Sealed Boxes
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input type="checkbox" checked={smellOk} onChange={(e) => setSmellOk(e.target.checked)} className="h-4 w-4" />
                        Smells Fresh
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input type="checkbox" checked={timeOk} onChange={(e) => setTimeOk(e.target.checked)} className="h-4 w-4" />
                        Under 3 Hours Old
                      </label>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={busyId === don.id}
                        onClick={async () => {
                          setBusyId(don.id);
                          try {
                            await ensureRiderAuth();
                            await onConfirmPickup(don.id, {
                              temperatureOk: tempOk,
                              packagingSealed: sealOk,
                              smellFresh: smellOk,
                              withinTimeWindow: timeOk,
                            });
                            setStatusMsg('Safety check done! Please take the food to the shelter.');
                          } catch (err) {
                            setStatusMsg(err instanceof Error ? err.message : 'Unable to confirm pickup');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="min-h-[44px] rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-60"
                      >
                        {t.confirmPickup}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === don.id}
                        onClick={async () => {
                          setBusyId(don.id);
                          await ensureRiderAuth();
                          await onCompostFallback(don.id);
                          setStatusMsg('Food did not pass check. Sent to the nearest compost partner.');
                          setBusyId(null);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-fuchsia-300 bg-fuchsia-50 px-4 py-2.5 text-xs font-semibold text-fuchsia-900 hover:bg-fuchsia-100"
                      >
                        <Leaf className="h-4 w-4" aria-hidden="true" />
                        Unsafe · Send to Compost
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-4 space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-[#5C5272]">Best Shelter to Drop Off</p>
                      <p className="mt-0.5 text-base font-bold text-[#1D1530]">
                        {don.targetNgoName ?? 'Seva Niketan Night Shelter'}
                      </p>
                      {targetNgo && (
                        <p className="text-xs text-[#5C5272]">
                          {targetNgo.address} · Need Level {targetNgo.needLevel}/5 · Contact {targetNgo.contactPhone}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <img
                        src={dropoffPhoto}
                        alt="Distribution proof"
                        referrerPolicy="no-referrer"
                        className="h-14 w-20 rounded-lg border border-violet-200 object-cover"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs font-semibold text-[#1D1530] hover:bg-violet-50">
                        <Camera className="h-4 w-4" aria-hidden="true" />
                        Add Delivery Photo
                        <input type="file" accept="image/*" onChange={handleDropoffPhotoUpload} className="sr-only" />
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === don.id}
                      onClick={async () => {
                        setBusyId(don.id);
                        await ensureRiderAuth();
                        await onConfirmDelivery(don.id, dropoffPhoto);
                        setStatusMsg('Delivery done! Points, pay, and donor certificate are updated.');
                        setBusyId(null);
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-purple-800 px-5 py-3 text-sm font-bold text-white hover:bg-purple-900 disabled:opacity-60"
                    >
                      {t.confirmDropoff}
                    </button>
                  </div>
                )}

                {renderQualityGapSection(don.id)}
              </div>
            );
          })}

          {/* Moved full High-Takeaway Recommendations to Takeaway & Match Lab */}
          {(riderTab === 'all' || riderTab === 'offers') && takeawayRecommendations.length > 0 && onSwitchStage && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200/80 bg-white px-5 py-4">
              <div className="flex items-center gap-3">
                <PackageCheck className="h-5 w-5 text-violet-700" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-[#1D1530]">
                    Best Takeaway Picks ({takeawayRecommendations.length}) & Match Scores
                  </p>
                  <p className="text-xs text-[#5C5272]">
                    Fastest pickup: {takeawayRecommendations[0].foodType} ({takeawayRecommendations[0].uptakeRatePct}% taken)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSwitchStage('takeaway')}
                className="rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
              >
                Takeaway & Match →
              </button>
            </div>
          )}

          {/* Nearby Pending Pickup Requests */}
          {(riderTab === 'all' || riderTab === 'offers') && (
          <div className="rounded-2xl border border-violet-200/80 bg-white p-6">
            <h2 className="font-display text-xl font-bold text-[#1D1530]">{t.nearbyTitle}</h2>
            <p className="mt-1 text-xs text-[#5C5272]">
              Sorted by distance (40%), time left (25%), bag space (20%), and shelter need (15%). Passes to the next rider after 60s.
            </p>

            {myPendingOffers.length === 0 && otherPendingOffers.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-violet-200 bg-[#FAF8FC] p-6 text-center">
                <ShieldAlert className="mx-auto h-6 w-6 text-violet-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium text-[#1D1530]">No pickup requests right now</p>
                <p className="mt-1 text-xs text-[#5C5272]">
                  Post food on the Donate page, or resend a waiting request below.
                </p>
                {donations.some((d) => d.status === DonationStatus.DISPATCHING) && (
                  <button
                    type="button"
                    onClick={async () => {
                      await ensureRiderAuth();
                      const waiting = donations.find((d) => d.status === DonationStatus.DISPATCHING);
                      if (waiting) await onRedispatchDonation(waiting.id);
                    }}
                    className="mt-3 rounded-lg bg-purple-800 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-900"
                  >
                    Alert Riders Again
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {[...myPendingOffers, ...otherPendingOffers].map((offer) => {
                  const don = donations.find((d) => d.id === offer.donationId);
                  if (!don) return null;
                  const secsLeft = Math.max(0, Math.round((new Date(offer.expiresAt).getTime() - nowMs) / 1000));
                  const isMine = activeRider && offer.riderId === activeRider.id;

                  return (
                    <div key={offer.id} className="rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5272]">
                            <span className="font-mono font-semibold text-violet-800">
                              Match Score {offer.matchScore}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{offer.distanceKm} km ({offer.radiusTierKm} km tier)</span>
                            <span aria-hidden="true">·</span>
                            <span>{offer.batchLabel}</span>
                          </div>
                          <h3 className="mt-1 text-base font-bold text-[#1D1530]">{don.foodTitle}</h3>
                          <p className="mt-0.5 text-xs text-[#5C5272]">
                            {don.donorOrg} · {offer.allocatedKg} kg assigned · Drop-off: {don.targetNgoName ?? 'Best NGO'}
                          </p>
                          <p className="mt-1 text-xs text-[#5C5272]">
                            Alerted Rider: <strong className="text-[#1D1530]">{offer.riderName}</strong>
                            {!isMine && ' (Sent to another nearby rider)'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenChat(don)}
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-600 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-900 hover:bg-violet-100 whitespace-nowrap"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Chat with Donor ({chatMessages.filter((m) => m.donationId === don.id).length})
                          </button>
                          <div className="flex items-center gap-1.5 rounded-lg border border-fuchsia-200 bg-fuchsia-50 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-fuchsia-900">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {secsLeft}s
                          </div>
                        </div>
                      </div>

                      {isMine ? (
                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            type="button"
                            disabled={busyId === offer.id}
                            onClick={async () => {
                              setBusyId(offer.id);
                              await ensureRiderAuth();
                              await onRespondOffer(offer.id, 'accept');
                              setStatusMsg(`Accepted ${don.foodTitle}. Complete the Food Safety Checklist at pickup.`);
                              setBusyId(null);
                            }}
                            className="min-h-[44px] flex-1 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-60"
                          >
                            {t.accept}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === offer.id}
                            onClick={async () => {
                              setBusyId(offer.id);
                              await ensureRiderAuth();
                              await onRespondOffer(offer.id, 'decline');
                              setStatusMsg('Skipped — passed to the next closest rider.');
                              setBusyId(null);
                            }}
                            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                          >
                            {t.decline}
                          </button>
                        </div>
                      ) : (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => onDemoSwitchRider(offer.riderId)}
                            className="text-xs font-semibold text-violet-700 underline hover:text-violet-950"
                          >
                            Switch to {offer.riderName} to respond
                          </button>
                        </div>
                      )}

                      {renderQualityGapSection(don.id)}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>
        )}

        {/* Right: Map & Leaderboard */}
        {(riderTab === 'all' || riderTab === 'map') && (
        <div className={`space-y-6 ${riderTab === 'map' ? 'lg:col-span-12' : 'lg:col-span-5'}`}>
          <LeafletMap
            donations={donations}
            riders={riders}
            ngoSpots={ngoSpots}
            heightClass="h-72"
            ariaLabel="Rider Pickup and Hunger Spot Map"
          />

          <div className="rounded-2xl border border-violet-200/80 bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
                  <Trophy className="h-5 w-5 text-purple-700" aria-hidden="true" />
                  Top Riders
                </h2>
                <p className="mt-0.5 text-xs text-[#5C5272]">Top 3 riders · See all on Takeaway & Match</p>
              </div>
              {onSwitchStage && (
                <button
                  type="button"
                  onClick={() => onSwitchStage('takeaway')}
                  className="text-xs font-semibold text-violet-700 hover:text-violet-950 whitespace-nowrap"
                >
                  See All →
                </button>
              )}
            </div>

            <div className="mt-4 divide-y divide-violet-100">
              {leaderboard.slice(0, 3).map((r, idx) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-bold text-[#1D1530]">
                      {idx + 1}. {r.name}
                    </p>
                    <p className="text-xs text-[#5C5272]">
                      {r.badge} · {r.deliveriesCount} rescues
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-violet-800">{r.points} pts</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
