import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  HelpCircle,
  Leaf,
  LocateFixed,
  MapPin,
  MessageCircle,
  PackageCheck,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { WorkflowStageId } from '../shared/architecture';
import { Language, TRANSLATIONS } from '../shared/i18n';
import { calculateRiderSplitForBulk, PLATES_PER_KG } from '../shared/matching';
import {
  ChatMessage,
  DietaryType,
  DispatchOffer,
  DispatchOfferStatus,
  Donation,
  DonationStatus,
  FoodQualityQuery,
  NgoSpot,
  TakeawayRecommendation,
  UserAccount,
} from '../shared/types';
import { downloadImpactCertificatePdf } from '../utils/certificatePdf';
import { LeafletMap } from './LeafletMap';
import { WorkflowPipelineBar } from './WorkflowPipelineBar';

interface DonorDashboardProps {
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
  onCreateDonation: (payload: Record<string, unknown>) => Promise<void>;
  onCompostFallback: (donationId: string) => Promise<void>;
  onSimulateTimeout: (offerId: string) => Promise<void>;
  onReplyQualityQuery: (queryId: string, reply: string) => Promise<void>;
  onOpenChat: (donation: Donation) => void;
  onOpenPassport: (donation: Donation) => void;
  onSwitchStage?: (stage: WorkflowStageId) => void;
}

const LOCATION_PRESETS = [
  { label: 'Royal Orchid Mandap, Indiranagar', lat: 12.9784, lng: 77.6408 },
  { label: 'Dakshin Spice Kitchen, Koramangala', lat: 12.9352, lng: 77.6245 },
  { label: 'Lotus Heritage Hall, Jayanagar', lat: 12.9299, lng: 77.5824 },
];

const FOOD_NAME_PRESETS = ['Veg Pulao & Paneer', 'Veg Biryani & Dal', 'Idli & Sambar', 'Chapati & Curry'];

const PHOTO_PRESETS = [
  { label: 'Wedding Boxes', url: '/src/assets/images/wedding_lilac_banquet_parcels_1797605427684.jpg' },
  { label: 'Takeaway Packs', url: '/src/assets/images/feature_lilac_takeaway_boxes_1797606085547.jpg' },
  { label: 'Safety Label', url: '/src/assets/images/feature_lilac_safety_passport_1797606080998.jpg' },
  { label: 'Compost', url: '/src/assets/images/compost_lilac_zero_waste_1797605429106.jpg' },
];

function getFriendlyStatus(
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

function getProgressStep(status: DonationStatus, hasAssignedRider = false): number {
  switch (status) {
    case DonationStatus.DISPATCHING:
      return hasAssignedRider ? 2 : 1;
    case DonationStatus.ACCEPTED:
      return 2;
    case DonationStatus.PICKED_UP:
      return 3;
    case DonationStatus.DELIVERED:
      return 4;
    default:
      return 0;
  }
}

function getShortCode(passportCode: string): string {
  const parts = passportCode.split('-');
  return `#${parts[parts.length - 1] ?? passportCode}`;
}

function getNowText(don: Donation, pendingOffer?: DispatchOffer): string {
  if (don.status === DonationStatus.DELIVERED) {
    return `All done! Delivered in ${don.rescueMinutes ?? 22} min with photo proof.`;
  }
  if (don.status === DonationStatus.COMPOST_ROUTED) {
    return `Sent safely to ${don.compostPartnerName ?? 'compost farm'}.`;
  }
  if (don.status === DonationStatus.EXPIRED) {
    return '3-hour safe time ended. Please keep food fresh or send to compost.';
  }
  if (don.status === DonationStatus.PICKED_UP) {
    return `Rider picked up the food and is heading to ${don.targetNgoName ?? 'the shelter'}.`;
  }
  if (don.status === DonationStatus.ACCEPTED) {
    const who = don.assignedRiderNames.length > 0 ? don.assignedRiderNames.join(', ') : 'Your rider';
    return `${who} is on the way to pick up your food.`;
  }
  if (pendingOffer) {
    return `Asking ${pendingOffer.riderName} (${pendingOffer.distanceKm} km away) right now.`;
  }
  if (don.assignedRiderNames.length > 0) {
    return `${don.assignedRiderNames.join(', ')} is assigned. Waiting for pickup.`;
  }
  return 'Looking for the closest free rider nearby.';
}

export const DonorDashboard: React.FC<DonorDashboardProps> = ({
  currentUser,
  donations,
  offers,
  riders,
  ngoSpots,
  qualityQueries,
  chatMessages,
  language,
  onRequireAuth,
  onCreateDonation,
  onCompostFallback,
  onSimulateTimeout,
  onReplyQualityQuery,
  onOpenChat,
  onOpenPassport,
  onSwitchStage,
}) => {
  const t = TRANSLATIONS[language].donor;
  const [donorTab, setDonorTab] = useState<'all' | 'post' | 'track'>('all');
  const [trackFilter, setTrackFilter] = useState<'all' | 'active' | 'delivered' | 'compost'>('all');
  const [trackSearch, setTrackSearch] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  const [foodTitle, setFoodTitle] = useState('Veg Pulao & Paneer');
  const [foodType, setFoodType] = useState('Wedding Banquet');
  const [dietaryType, setDietaryType] = useState<DietaryType>(DietaryType.VEG);
  const [unit, setUnit] = useState<'kg' | 'plates'>('kg');
  const [quantityValue, setQuantityValue] = useState<number>(65);
  const [prepOffsetMins, setPrepOffsetMins] = useState<number>(15);
  const [pickupAddress, setPickupAddress] = useState(LOCATION_PRESETS[0].label);
  const [lat, setLat] = useState(LOCATION_PRESETS[0].lat);
  const [lng, setLng] = useState(LOCATION_PRESETS[0].lng);
  const [photoUrl, setPhotoUrl] = useState(PHOTO_PRESETS[0].url);
  const [isEventMode, setIsEventMode] = useState<boolean>(true);
  const [eventDate, setEventDate] = useState('2026-12-18');
  const [eventEndTime, setEventEndTime] = useState('22:30');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isInedibleFallback, setIsInedibleFallback] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [selectedDonationId, setSelectedDonationId] = useState<string | null>(null);

  const quantityKg = unit === 'kg' ? quantityValue : Math.max(1, Math.round((quantityValue / PLATES_PER_KG) * 10) / 10);
  const estimatedMeals = Math.round(quantityKg * PLATES_PER_KG);
  const splitPreview = useMemo(
    () => calculateRiderSplitForBulk(quantityKg, isEventMode, 30),
    [quantityKg, isEventMode]
  );

  const openQueriesCount = qualityQueries.filter((q) => q.status === 'open').length;
  const activeDonationsCount = donations.filter(
    (d) =>
      d.status === DonationStatus.DISPATCHING ||
      d.status === DonationStatus.ACCEPTED ||
      d.status === DonationStatus.PICKED_UP
  ).length;
  const deliveredDonations = donations.filter((d) => d.status === DonationStatus.DELIVERED);
  const deliveredMealsTotal = deliveredDonations.reduce((acc, d) => acc + d.platesEstimate, 0);

  const compostCount = donations.filter((d) => d.status === DonationStatus.COMPOST_ROUTED).length;

  const filteredDonations = useMemo(() => {
    const q = trackSearch.trim().toLowerCase();
    return donations.filter((d) => {
      if (trackFilter === 'active') {
        if (
          d.status !== DonationStatus.DISPATCHING &&
          d.status !== DonationStatus.ACCEPTED &&
          d.status !== DonationStatus.PICKED_UP
        ) {
          return false;
        }
      } else if (trackFilter === 'delivered') {
        if (d.status !== DonationStatus.DELIVERED) return false;
      } else if (trackFilter === 'compost') {
        if (d.status !== DonationStatus.COMPOST_ROUTED) return false;
      }

      if (!q) return true;
      return (
        d.foodTitle.toLowerCase().includes(q) ||
        d.passportCode.toLowerCase().includes(q) ||
        d.assignedRiderNames.some((n) => n.toLowerCase().includes(q)) ||
        (d.targetNgoName ?? '').toLowerCase().includes(q)
      );
    });
  }, [donations, trackFilter, trackSearch]);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setPickupAddress(LOCATION_PRESETS[0].label);
      setLat(LOCATION_PRESETS[0].lat);
      setLng(LOCATION_PRESETS[0].lng);
      setFeedback({ type: 'ok', msg: 'Location set to Indiranagar, Bengaluru.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(5)));
        setLng(Number(pos.coords.longitude.toFixed(5)));
        setPickupAddress(`GPS Pin (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
        setFeedback({ type: 'ok', msg: 'Your live location is saved for pickup.' });
      },
      () => {
        setPickupAddress(LOCATION_PRESETS[0].label);
        setLat(LOCATION_PRESETS[0].lat);
        setLng(LOCATION_PRESETS[0].lng);
        setFeedback({ type: 'ok', msg: 'Location not available — using Indiranagar, Bengaluru.' });
      },
      { timeout: 3500 }
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!foodTitle.trim() || !pickupAddress.trim() || quantityKg <= 0) {
      setFeedback({ type: 'err', msg: 'Please fill in food name, amount, and pickup address.' });
      return;
    }

    setSubmitting(true);
    try {
      const preparedAt = new Date(Date.now() - prepOffsetMins * 60_000).toISOString();
      await onCreateDonation({
        foodTitle: foodTitle.trim(),
        foodType,
        dietaryType,
        quantityKg,
        preparedAt,
        safeHours: 3,
        pickupAddress: pickupAddress.trim(),
        lat,
        lng,
        photoUrl,
        isEventMode,
        eventDate: isEventMode ? eventDate : undefined,
        eventEndTime: isEventMode ? eventEndTime : undefined,
        isAnonymous,
        isInedibleFallback,
      });
      setFeedback({
        type: 'ok',
        msg: isInedibleFallback
          ? 'Sent to the nearest compost partner.'
          : isEventMode
            ? `Wedding Mode is ON: we are asking ${splitPreview.requiredRiders} riders together.`
            : 'Food posted! We are alerting the nearest rider.',
      });
      if (donorTab === 'post') setDonorTab('track');
    } catch (err) {
      setFeedback({ type: 'err', msg: err instanceof Error ? err.message : 'Could not post food. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const submitLabel = isInedibleFallback
    ? 'Send to Compost Partner'
    : isEventMode
      ? `Book Wedding Pickup (${splitPreview.requiredRiders} Riders)`
      : 'Share Food & Find Nearest Rider';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {onSwitchStage && (
        <WorkflowPipelineBar
          activeStage="donor"
          donations={donations}
          offers={offers}
          ngoSpots={ngoSpots}
          qualityQueries={qualityQueries}
          onSwitchStage={onSwitchStage}
        />
      )}

      {/* Header + View Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-violet-200/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1D1530]">{t.title}</h1>
          <p className="mt-1 text-sm text-[#5C5272]">
            Share extra food in 3 simple steps, then watch riders pick it up and deliver it live.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl border border-violet-200/80 bg-white p-1" role="tablist" aria-label="Donor Page Views">
            <button
              type="button"
              role="tab"
              aria-selected={donorTab === 'all'}
              onClick={() => setDonorTab('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                donorTab === 'all' ? 'bg-violet-700 text-white' : 'text-[#5C5272] hover:text-[#1D1530]'
              }`}
            >
              Side by Side
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={donorTab === 'post'}
              onClick={() => setDonorTab('post')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                donorTab === 'post' ? 'bg-violet-700 text-white' : 'text-[#5C5272] hover:text-[#1D1530]'
              }`}
            >
              1. Post Food
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={donorTab === 'track'}
              onClick={() => setDonorTab('track')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                donorTab === 'track' ? 'bg-violet-700 text-white' : 'text-[#5C5272] hover:text-[#1D1530]'
              }`}
            >
              2. Track ({donations.length})
            </button>
          </div>
          {!currentUser && (
            <button
              type="button"
              onClick={onRequireAuth}
              className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      {/* Simple 3-Card Summary Strip */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            setDonorTab('track');
            setTrackFilter('active');
          }}
          className="flex items-center justify-between rounded-2xl border border-violet-200/80 bg-white px-5 py-4 text-left transition-colors hover:border-violet-400"
        >
          <div>
            <p className="text-xs font-medium text-[#5C5272]">Active Pickups</p>
            <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-violet-800">{activeDonationsCount}</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-800">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setDonorTab('track');
            setTrackFilter('delivered');
          }}
          className="flex items-center justify-between rounded-2xl border border-violet-200/80 bg-white px-5 py-4 text-left transition-colors hover:border-violet-400"
        >
          <div>
            <p className="text-xs font-medium text-[#5C5272]">Meals Delivered</p>
            <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-purple-800">
              {deliveredMealsTotal.toLocaleString('en-IN')}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100 text-purple-800">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setDonorTab('track');
            setTrackFilter('all');
          }}
          className={`flex items-center justify-between rounded-2xl border px-5 py-4 text-left transition-colors ${
            openQueriesCount > 0
              ? 'border-fuchsia-300 bg-fuchsia-50/70 hover:border-fuchsia-400'
              : 'border-violet-200/80 bg-white hover:border-violet-400'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-[#5C5272]">Rider Questions Waiting</p>
            <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-fuchsia-800">{openQueriesCount}</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-fuchsia-100 text-fuchsia-800">
            <HelpCircle className="h-5 w-5" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Main Split Grid */}
      <div className="mt-7 grid gap-8 lg:grid-cols-12">
        {/* Left: Organized 3-Step Donate Form */}
        {donorTab !== 'track' && (
          <section
            className={`rounded-2xl border border-violet-200/80 bg-white p-6 ${
              donorTab === 'post' ? 'lg:col-span-12 max-w-3xl mx-auto w-full' : 'lg:col-span-5'
            }`}
          >
            <div className="border-b border-violet-100 pb-4">
              <h2 className="font-display text-xl font-bold text-[#1D1530]">{t.quickFormTitle}</h2>
              <p className="mt-0.5 text-xs text-[#5C5272]">Fill these 3 quick steps and we will alert the nearest rider right away.</p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-6">
              {/* STEP 1: Food Details */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-900">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-700 font-mono text-[11px] text-white">
                    1
                  </span>
                  <UtensilsCrossed className="h-3.5 w-3.5 text-violet-700" aria-hidden="true" />
                  <span>What food are you sharing?</span>
                </div>

                <div>
                  <label htmlFor="donor-food-title" className="block text-xs font-semibold text-[#3B3054]">
                    Food Name
                  </label>
                  <input
                    id="donor-food-title"
                    type="text"
                    required
                    value={foodTitle}
                    onChange={(e) => setFoodTitle(e.target.value)}
                    placeholder="e.g., Veg Biryani, Rice & Dal"
                    className="mt-1 w-full rounded-xl border border-violet-200 px-3.5 py-2.5 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-100"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {FOOD_NAME_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setFoodTitle(preset)}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                          foodTitle === preset
                            ? 'border-violet-500 bg-violet-50 text-violet-900'
                            : 'border-violet-200/80 bg-[#FAF8FC] text-[#5C5272] hover:bg-violet-50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="donor-food-type" className="block text-xs font-semibold text-[#3B3054]">
                      Where It Is From
                    </label>
                    <select
                      id="donor-food-type"
                      value={foodType}
                      onChange={(e) => setFoodType(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-violet-200 bg-white px-3 py-2.5 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none"
                    >
                      <option value="Wedding Banquet">Wedding Banquet</option>
                      <option value="Restaurant Surplus">Restaurant Extra Food</option>
                      <option value="Corporate Cafeteria">Office Canteen</option>
                      <option value="Bakery & Dry">Bakery & Dry Food</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="donor-dietary" className="block text-xs font-semibold text-[#3B3054]">
                      Veg / Non-Veg
                    </label>
                    <select
                      id="donor-dietary"
                      value={dietaryType}
                      onChange={(e) => setDietaryType(e.target.value as DietaryType)}
                      className="mt-1 w-full rounded-xl border border-violet-200 bg-white px-3 py-2.5 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none"
                    >
                      <option value={DietaryType.VEG}>Pure Veg</option>
                      <option value={DietaryType.NON_VEG}>Non-Veg</option>
                      <option value={DietaryType.MIXED}>Both (Separate Boxes)</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="flex min-h-[26px] items-center justify-between">
                      <label htmlFor="donor-qty" className="block text-xs font-semibold text-[#3B3054]">
                        How Much Food
                      </label>
                      <div className="flex rounded-lg bg-violet-50 p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setUnit('kg')}
                          className={`rounded-md px-2 py-0.5 font-semibold ${
                            unit === 'kg' ? 'bg-white text-violet-900 shadow-sm' : 'text-[#5C5272]'
                          }`}
                        >
                          kg
                        </button>
                        <button
                          type="button"
                          onClick={() => setUnit('plates')}
                          className={`rounded-md px-2 py-0.5 font-semibold ${
                            unit === 'plates' ? 'bg-white text-violet-900 shadow-sm' : 'text-[#5C5272]'
                          }`}
                        >
                          plates
                        </button>
                      </div>
                    </div>
                    <input
                      id="donor-qty"
                      type="number"
                      min={1}
                      max={1000}
                      required
                      value={quantityValue}
                      onChange={(e) => setQuantityValue(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-violet-200 px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#1D1530] focus:border-violet-700 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] font-medium text-violet-700 tabular-nums">
                      About {quantityKg} kg · feeds {estimatedMeals} people
                    </p>
                  </div>

                  <div>
                    <div className="flex min-h-[26px] items-center">
                      <label htmlFor="donor-prep-time" className="block text-xs font-semibold text-[#3B3054]">
                        When Was It Cooked?
                      </label>
                    </div>
                    <select
                      id="donor-prep-time"
                      value={prepOffsetMins}
                      onChange={(e) => setPrepOffsetMins(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-violet-200 bg-white px-3 py-2.5 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none"
                    >
                      <option value={0}>Just cooked (3h fresh)</option>
                      <option value={15}>15 minutes ago</option>
                      <option value={45}>45 minutes ago</option>
                      <option value={90}>90 minutes ago</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* STEP 2: Pickup Type & Place */}
              <div className="space-y-3.5 border-t border-violet-100 pt-5">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-900">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-700 font-mono text-[11px] text-white">
                    2
                  </span>
                  <MapPin className="h-3.5 w-3.5 text-violet-700" aria-hidden="true" />
                  <span>Where & how should we pick it up?</span>
                </div>

                {/* Clear Pickup Type Toggle */}
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-violet-50 p-1">
                  <button
                    type="button"
                    onClick={() => setIsEventMode(false)}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      !isEventMode ? 'bg-white text-violet-900 shadow-sm' : 'text-[#5C5272] hover:text-[#1D1530]'
                    }`}
                  >
                    Normal Pickup (1 Rider)
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEventMode(true)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      isEventMode ? 'bg-violet-700 text-white shadow-sm' : 'text-[#5C5272] hover:text-[#1D1530]'
                    }`}
                  >
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    Wedding / Big Event
                  </button>
                </div>

                {isEventMode && (
                  <div className="space-y-3 rounded-xl border border-fuchsia-200 bg-fuchsia-50/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-fuchsia-950">Wedding Pickup Plan</span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-fuchsia-900">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {splitPreview.requiredRiders} Riders Together
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="event-date" className="block text-[11px] font-semibold text-fuchsia-950">
                          Event Date
                        </label>
                        <input
                          id="event-date"
                          type="date"
                          value={eventDate}
                          onChange={(e) => setEventDate(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-fuchsia-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label htmlFor="event-end" className="block text-[11px] font-semibold text-fuchsia-950">
                          Pickup Time
                        </label>
                        <input
                          id="event-end"
                          type="time"
                          value={eventEndTime}
                          onChange={(e) => setEventEndTime(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-fuchsia-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] font-medium text-fuchsia-900">
                      Load split: {splitPreview.batchWeightsKg.map((w, idx) => `Rider ${idx + 1}: ${w} kg`).join(' · ')}
                    </p>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="donor-address" className="block text-xs font-semibold text-[#3B3054]">
                      Pickup Address
                    </label>
                    <button
                      type="button"
                      onClick={handleDetectGps}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:text-violet-950"
                    >
                      <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                      Use My Location
                    </button>
                  </div>
                  <input
                    id="donor-address"
                    type="text"
                    required
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-violet-200 px-3.5 py-2.5 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {LOCATION_PRESETS.map((loc) => (
                      <button
                        key={loc.label}
                        type="button"
                        onClick={() => {
                          setPickupAddress(loc.label);
                          setLat(loc.lat);
                          setLng(loc.lng);
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          pickupAddress === loc.label
                            ? 'border-violet-500 bg-violet-50 text-violet-900'
                            : 'border-violet-200/80 bg-[#FAF8FC] text-[#5C5272] hover:bg-violet-50'
                        }`}
                      >
                        {loc.label.split(',')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* STEP 3: Photo & Options */}
              <div className="space-y-3.5 border-t border-violet-100 pt-5">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-900">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-700 font-mono text-[11px] text-white">
                    3
                  </span>
                  <Camera className="h-3.5 w-3.5 text-violet-700" aria-hidden="true" />
                  <span>Add a photo & quick options</span>
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-violet-100 bg-[#FAF8FC] p-3">
                  <img
                    src={photoUrl}
                    alt="Food preview"
                    referrerPolicy="no-referrer"
                    className="h-16 w-20 shrink-0 rounded-lg border border-violet-200 object-cover"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      htmlFor="donor-photo-input"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 whitespace-nowrap"
                    >
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      Upload Photo
                      <input id="donor-photo-input" type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
                    </label>
                    {PHOTO_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setPhotoUrl(p.url)}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                          photoUrl === p.url
                            ? 'border-violet-600 bg-violet-100 text-violet-900'
                            : 'border-violet-200 bg-white text-[#5C5272] hover:bg-violet-50'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 rounded-xl border border-violet-100 bg-[#FAF8FC] p-3.5">
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#3B3054]">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(e) => setIsAnonymous(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-violet-300 text-violet-700"
                    />
                    <span>Hide my name on the public wall (my PDF certificate will still show it).</span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#3B3054]">
                    <input
                      type="checkbox"
                      checked={isInedibleFallback}
                      onChange={(e) => setIsInedibleFallback(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-violet-300 text-violet-700"
                    />
                    <span>Food is not safe to eat — send it to a compost or animal-feed partner.</span>
                  </label>
                </div>
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    feedback.type === 'ok'
                      ? 'border-violet-200 bg-violet-50 text-violet-950'
                      : 'border-red-200 bg-red-50 text-red-900'
                  }`}
                >
                  {feedback.msg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-purple-800 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-purple-900 disabled:opacity-60"
              >
                {submitting ? 'Alerting nearby riders...' : submitLabel}
              </button>
            </form>
          </section>
        )}

        {/* Right: Live Map + Organized Food Orders */}
        {donorTab !== 'post' && (
          <section className={`space-y-6 ${donorTab === 'track' ? 'lg:col-span-12' : 'lg:col-span-7'}`}>
            <LeafletMap
              donations={donations}
              riders={riders}
              ngoSpots={ngoSpots}
              highlightDonationId={selectedDonationId}
              onSelectDonation={setSelectedDonationId}
              heightClass="h-64"
              ariaLabel="Donor Live Pickup Map"
            />

            <div className="rounded-2xl border border-violet-200/80 bg-white p-6">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-violet-100 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#1D1530]">{t.trackingTitle}</h2>
                  <p className="mt-0.5 text-xs text-[#5C5272]">See where every food order is in one quick look.</p>
                </div>
                <div className="relative w-full sm:w-52">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5C5272]" aria-hidden="true" />
                  <input
                    type="text"
                    aria-label="Search food orders"
                    value={trackSearch}
                    onChange={(e) => setTrackSearch(e.target.value)}
                    placeholder="Search food or rider..."
                    className="w-full rounded-lg border border-violet-200 bg-[#FAF8FC] py-1.5 pl-8 pr-3 text-xs text-[#1D1530] focus:border-violet-700 focus:outline-none"
                  />
                </div>
              </div>

              {/* Easy Filter Tabs */}
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {([
                  { id: 'all', label: `All (${donations.length})` },
                  { id: 'active', label: `Active (${activeDonationsCount})` },
                  { id: 'delivered', label: `Delivered (${deliveredDonations.length})` },
                  { id: 'compost', label: `Compost (${compostCount})` },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTrackFilter(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      trackFilter === tab.id
                        ? 'bg-violet-700 text-white'
                        : 'border border-violet-200 bg-[#FAF8FC] text-[#5C5272] hover:bg-violet-50 hover:text-violet-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {filteredDonations.length === 0 ? (
                <p className="mt-5 rounded-xl border border-dashed border-violet-200 p-6 text-center text-sm text-[#5C5272]">
                  No food orders match this filter.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {filteredDonations.map((don) => {
                    const pendingOffer = offers.find(
                      (o) => o.donationId === don.id && o.status === DispatchOfferStatus.PENDING
                    );
                    const hasAssignedRider = don.assignedRiderNames.length > 0;
                    const badge = getFriendlyStatus(don.status, hasAssignedRider);
                    const progressStep = getProgressStep(don.status, hasAssignedRider);
                    const msgCount = chatMessages.filter((m) => m.donationId === don.id).length;
                    const batchQueries = qualityQueries.filter((q) => q.donationId === don.id);
                    const nowLine = getNowText(don, pendingOffer);
                    const riderLabel =
                      don.assignedRiderNames.length > 0
                        ? don.assignedRiderNames.join(', ')
                        : pendingOffer
                          ? `${pendingOffer.riderName} (asked)`
                          : 'Finding...';
                    const dropoffLabel = don.targetNgoName || don.compostPartnerName || 'Nearest Shelter';

                    return (
                      <article
                        key={don.id}
                        className="rounded-2xl border border-violet-200/80 bg-[#FAF8FC] p-4 sm:p-5"
                      >
                        {/* Top Header: Photo + Simple Name + Status */}
                        <div className="flex items-start gap-3.5">
                          <img
                            src={don.photoUrl || PHOTO_PRESETS[0].url}
                            alt={don.foodTitle}
                            referrerPolicy="no-referrer"
                            className="h-16 w-16 shrink-0 rounded-xl border border-violet-200 object-cover sm:h-20 sm:w-20"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className={`rounded-md px-2 py-0.5 font-semibold ${badge.className}`}>
                                  {badge.label}
                                </span>
                                <span className="font-mono font-semibold text-violet-800">{getShortCode(don.passportCode)}</span>
                                <span className="text-[#5C5272]">{don.dietaryType}</span>
                              </div>
                              {don.isEventMode && (
                                <span className="text-[11px] font-semibold text-fuchsia-800">
                                  Big Event ({don.requiredRiders} riders)
                                </span>
                              )}
                            </div>
                            <h3 className="mt-1.5 font-display text-lg font-bold text-[#1D1530]">{don.foodTitle}</h3>
                            <p className="mt-0.5 text-xs font-medium text-violet-900">{nowLine}</p>
                          </div>
                        </div>

                        {/* Clean 4-Step Progress Bar for Food Deliveries */}
                        {progressStep > 0 && (
                          <div className="mt-4 rounded-xl border border-violet-100 bg-white px-3.5 py-2.5">
                            <div className="grid grid-cols-4 gap-1.5 text-[11px] font-semibold">
                              {['Posted', 'Rider', 'Picked Up', 'Delivered'].map((stepLabel, idx) => {
                                const done = idx + 1 <= progressStep;
                                return (
                                  <div key={stepLabel} className="space-y-1">
                                    <div
                                      className={`h-1.5 w-full rounded-full ${
                                        done ? 'bg-violet-700' : 'bg-violet-100'
                                      }`}
                                    />
                                    <span className={done ? 'text-violet-900' : 'text-[#5C5272]'}>{stepLabel}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* 3 Tidy Key Details */}
                        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                          <div className="rounded-xl border border-violet-100 bg-white px-3 py-2">
                            <p className="text-[11px] text-[#5C5272]">Food Size</p>
                            <p className="mt-0.5 font-semibold text-[#1D1530] tabular-nums">
                              {don.quantityKg} kg {don.platesEstimate > 0 ? `(${don.platesEstimate} meals)` : ''}
                            </p>
                          </div>
                          <div className="rounded-xl border border-violet-100 bg-white px-3 py-2">
                            <p className="text-[11px] text-[#5C5272]">Rider</p>
                            <p className="mt-0.5 truncate font-semibold text-[#1D1530]">{riderLabel}</p>
                          </div>
                          <div className="rounded-xl border border-violet-100 bg-white px-3 py-2">
                            <p className="text-[11px] text-[#5C5272]">Going To</p>
                            <p className="mt-0.5 truncate font-semibold text-[#1D1530]">{dropoffLabel}</p>
                          </div>
                        </div>

                        {/* Clean Primary Actions Row */}
                        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-violet-200/70 pt-3">
                          <button
                            type="button"
                            onClick={() => onOpenChat(don)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400 bg-white px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 whitespace-nowrap"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Chat ({msgCount})
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenPassport(don)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1D1530] hover:bg-violet-50 whitespace-nowrap"
                          >
                            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                            QR Safety
                          </button>

                          {don.status === DonationStatus.DELIVERED && (
                            <button
                              type="button"
                              onClick={() => downloadImpactCertificatePdf(don)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              {t.downloadCert}
                            </button>
                          )}

                          {pendingOffer && (
                            <button
                              type="button"
                              onClick={() => onSimulateTimeout(pendingOffer.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-300 bg-fuchsia-50 px-2.5 py-1.5 text-xs font-semibold text-fuchsia-900 hover:bg-fuchsia-100 whitespace-nowrap"
                            >
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                              Next Rider
                            </button>
                          )}

                          {(don.status === DonationStatus.DISPATCHING || don.status === DonationStatus.ACCEPTED) && (
                            <button
                              type="button"
                              onClick={() => onCompostFallback(don.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs font-medium text-violet-900 hover:bg-violet-50 whitespace-nowrap"
                            >
                              <Leaf className="h-3.5 w-3.5 text-purple-700" aria-hidden="true" />
                              Send to Compost
                            </button>
                          )}
                        </div>

                        {/* Rider Food Questions */}
                        {batchQueries.length > 0 && (
                          <div className="mt-3.5 space-y-2 rounded-xl border border-fuchsia-200 bg-fuchsia-50/70 p-3.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-fuchsia-950">
                              <HelpCircle className="h-4 w-4 text-fuchsia-700" aria-hidden="true" />
                              <span>Rider Question ({batchQueries.length})</span>
                            </div>
                            {batchQueries.map((q) => (
                              <div key={q.id} className="rounded-lg border border-fuchsia-200/80 bg-white p-3 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C5272]">
                                  <span>
                                    <strong className="text-[#1D1530]">{q.riderName}</strong> asked about {q.gapCategory}
                                  </span>
                                  <span
                                    className={
                                      q.status === 'answered'
                                        ? 'font-semibold text-violet-800'
                                        : 'font-semibold text-fuchsia-800'
                                    }
                                  >
                                    {q.status === 'answered' ? 'Answered' : 'Needs Reply'}
                                  </span>
                                </div>
                                <p className="mt-1 font-semibold text-[#1D1530]">{q.question}</p>

                                {q.status === 'answered' && q.donorReply ? (
                                  <p className="mt-2 rounded-lg bg-violet-50 px-2.5 py-1.5 font-medium text-violet-950">
                                    Your Reply: {q.donorReply}
                                  </p>
                                ) : (
                                  <div className="mt-2.5 space-y-2">
                                    <div className="flex flex-wrap gap-1.5">
                                      {[
                                        'No nuts, mild spice — safe for kids',
                                        'Hot and packed in clean sealed boxes',
                                        'Freshly cooked, veg packed separately',
                                      ].map((quick) => (
                                        <button
                                          key={quick}
                                          type="button"
                                          onClick={() => setReplyDrafts((prev) => ({ ...prev, [q.id]: quick }))}
                                          className="rounded-md border border-violet-200 bg-violet-50/60 px-2 py-1 text-[11px] text-[#3B3054] hover:bg-violet-100"
                                        >
                                          {quick}
                                        </button>
                                      ))}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      <input
                                        type="text"
                                        aria-label={`Reply to ${q.riderName} about ${q.gapCategory}`}
                                        value={replyDrafts[q.id] ?? ''}
                                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                                        placeholder="Write a simple answer..."
                                        className="min-w-[200px] flex-1 rounded-lg border border-violet-200 px-3 py-1.5 text-xs focus:border-violet-700 focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        disabled={replyingId === q.id || (replyDrafts[q.id] ?? '').trim().length < 2}
                                        onClick={async () => {
                                          const text = (replyDrafts[q.id] ?? '').trim();
                                          if (text.length < 2) return;
                                          setReplyingId(q.id);
                                          try {
                                            await onReplyQualityQuery(q.id, text);
                                            setReplyDrafts((prev) => ({ ...prev, [q.id]: '' }));
                                          } finally {
                                            setReplyingId(null);
                                          }
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50 whitespace-nowrap"
                                      >
                                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                                        Send Reply
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Bottom Helpful Links Strip (kept out of the way of the main form) */}
      {onSwitchStage && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200/80 bg-white px-5 py-4 text-xs">
          <div className="flex items-center gap-2 text-[#5C5272]">
            <PackageCheck className="h-4 w-4 text-violet-700" aria-hidden="true" />
            <span>
              <strong className="text-[#1D1530]">More helpful pages:</strong> See best takeaway food picks, safety checks, or PDF certificates.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSwitchStage('takeaway')}
              className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 font-semibold text-violet-900 hover:bg-violet-100 whitespace-nowrap"
            >
              Takeaway & Match →
            </button>
            <button
              type="button"
              onClick={() => onSwitchStage('safety')}
              className="rounded-lg border border-fuchsia-200 bg-fuchsia-50 px-3 py-1.5 font-semibold text-fuchsia-900 hover:bg-fuchsia-100 whitespace-nowrap"
            >
              Safety & Chat ({openQueriesCount} open) →
            </button>
            <button
              type="button"
              onClick={() => onSwitchStage('impact')}
              className="rounded-lg border border-violet-200 bg-white px-3 py-1.5 font-semibold text-[#1D1530] hover:bg-violet-50 whitespace-nowrap"
            >
              Compost & Impact →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
