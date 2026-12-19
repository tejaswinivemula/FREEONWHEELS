import React, { useState } from 'react';
import { Building2, Check, X } from 'lucide-react';
import { WorkflowStageId } from '../shared/architecture';
import { Language, TRANSLATIONS } from '../shared/i18n';
import { DispatchOffer, Donation, DonationStatus, NgoSpot, UserAccount, UserRole } from '../shared/types';
import { LeafletMap } from './LeafletMap';
import { WorkflowPipelineBar } from './WorkflowPipelineBar';

interface NgoDashboardProps {
  currentUser: UserAccount | null;
  ngoSpots: NgoSpot[];
  donations: Donation[];
  offers?: DispatchOffer[];
  riders: UserAccount[];
  language: Language;
  onDemoSwitchNgo: () => Promise<void>;
  onRegisterSpot: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateNeed: (spotId: string, needLevel: number, accepting: boolean) => Promise<void>;
  onRespondIncoming: (donationId: string, accept: boolean) => Promise<void>;
  onSwitchStage?: (stage: WorkflowStageId) => void;
}

export const NgoDashboard: React.FC<NgoDashboardProps> = ({
  currentUser,
  ngoSpots,
  donations,
  offers = [],
  riders,
  language,
  onDemoSwitchNgo,
  onRegisterSpot,
  onUpdateNeed,
  onRespondIncoming,
  onSwitchStage,
}) => {
  const t = TRANSLATIONS[language].ngo;
  const [name, setName] = useState('');
  const [category, setCategory] = useState<NgoSpot['category']>('Orphanage');
  const [address, setAddress] = useState('');
  const [capacityMeals, setCapacityMeals] = useState(200);
  const [currentOccupancy, setCurrentOccupancy] = useState(140);
  const [needLevel, setNeedLevel] = useState(5);
  const [contactPhone, setContactPhone] = useState('+91 97410 55000');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isNgoAuthed = currentUser?.role === UserRole.NGO || currentUser?.role === UserRole.ADMIN;

  const incomingDeliveries = donations.filter(
    (d) =>
      d.status === DonationStatus.DISPATCHING ||
      d.status === DonationStatus.ACCEPTED ||
      d.status === DonationStatus.PICKED_UP
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !address.trim()) return;
    setSubmitting(true);
    try {
      if (!isNgoAuthed) await onDemoSwitchNgo();
      await onRegisterSpot({
        name: name.trim(),
        category,
        address: address.trim(),
        lat: 12.952 + (Math.random() - 0.5) * 0.03,
        lng: 77.615 + (Math.random() - 0.5) * 0.03,
        capacityMeals,
        currentOccupancy,
        needLevel,
        contactPhone,
      });
      setName('');
      setAddress('');
      setFeedback('Shelter added to the live city map.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalMealsRemaining = ngoSpots.reduce(
    (sum, s) => sum + Math.max(0, s.capacityMeals - s.currentOccupancy),
    0
  );
  const criticalSpotsCount = ngoSpots.filter((s) => s.needLevel >= 4).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {onSwitchStage && (
        <WorkflowPipelineBar
          activeStage="ngo"
          donations={donations}
          offers={offers}
          ngoSpots={ngoSpots}
          onSwitchStage={onSwitchStage}
        />
      )}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-violet-200/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1D1530]">{t.title}</h1>
          <p className="mt-1 text-sm text-[#5C5272]">{t.subtitle}</p>
        </div>
        {!isNgoAuthed && (
          <button
            type="button"
            onClick={onDemoSwitchNgo}
            className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
          >
            Sign In as Shelter Helper
          </button>
        )}
      </div>

      {/* Shelter Capacity & Need KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-violet-200/80 bg-white p-4">
          <p className="text-xs text-[#5C5272]">Shelters Listed</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-violet-800">{ngoSpots.length}</p>
        </div>
        <div className="rounded-xl border border-violet-200/80 bg-white p-4">
          <p className="text-xs text-[#5C5272]">Open Meal Spots</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-purple-700">
            {totalMealsRemaining.toLocaleString('en-IN')} meals
          </p>
        </div>
        <div className="rounded-xl border border-violet-200/80 bg-white p-4">
          <p className="text-xs text-[#5C5272]">Urgent Need</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-fuchsia-800">{criticalSpotsCount}</p>
        </div>
        <div className="rounded-xl border border-violet-200/80 bg-white p-4">
          <p className="text-xs text-[#5C5272]">Food on the Way</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1D1530]">{incomingDeliveries.length}</p>
        </div>
      </div>

      {feedback && (
        <div role="status" className="mt-5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-medium text-violet-950">
          {feedback}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Left: Register New Shelter / Hunger Spot */}
        <section className="overflow-hidden rounded-2xl border border-violet-200/80 bg-white lg:col-span-5">
          <div className="aspect-[16/9] bg-violet-100">
            <img
              src="/src/assets/images/feature_lilac_hunger_spot_1797606083791.jpg"
              alt="Shelter dining hall prepared with warm meals and lavender table runner"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
            <Building2 className="h-5 w-5 text-violet-700" aria-hidden="true" />
            {t.registerTitle}
          </h2>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="ngo-name" className="block text-xs font-semibold text-slate-700">
                Shelter / NGO Name
              </label>
              <input
                id="ngo-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Karuna Bal Bhavan Orphanage"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="ngo-category" className="block text-xs font-semibold text-slate-700">
                  Category
                </label>
                <select
                  id="ngo-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NgoSpot['category'])}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="Shelter">Shelter</option>
                  <option value="Orphanage">Orphanage</option>
                  <option value="Old-Age Home">Old-Age Home</option>
                  <option value="Community Kitchen">Community Kitchen</option>
                </select>
              </div>
              <div>
                <label htmlFor="ngo-phone" className="block text-xs font-semibold text-slate-700">
                  Phone Number
                </label>
                <input
                  id="ngo-phone"
                  type="text"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ngo-addr" className="block text-xs font-semibold text-slate-700">
                Street Address
              </label>
              <input
                id="ngo-addr"
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g., 5th Cross, HSR Layout, Bengaluru"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="ngo-cap" className="block text-xs font-semibold text-slate-700">
                  Capacity (meals)
                </label>
                <input
                  id="ngo-cap"
                  type="number"
                  min={20}
                  max={2000}
                  value={capacityMeals}
                  onChange={(e) => setCapacityMeals(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ngo-occ" className="block text-xs font-semibold text-slate-700">
                  Current Served
                </label>
                <input
                  id="ngo-occ"
                  type="number"
                  min={0}
                  max={2000}
                  value={currentOccupancy}
                  onChange={(e) => setCurrentOccupancy(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ngo-need" className="block text-xs font-semibold text-slate-700">
                  Need Level (1–5)
                </label>
                <select
                  id="ngo-need"
                  value={needLevel}
                  onChange={(e) => setNeedLevel(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value={5}>5 · Very Urgent</option>
                  <option value={4}>4 · High Need</option>
                  <option value={3}>3 · Medium Need</option>
                  <option value={2}>2 · Low Need</option>
                  <option value={1}>1 · Full for Now</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-xl bg-violet-700 px-4 py-3 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Add Shelter'}
            </button>
          </form>
          </div>
        </section>

        {/* Right: Incoming Deliveries + Registered Spots + Map */}
        <div className="space-y-6 lg:col-span-7">
          <LeafletMap
            donations={donations}
            riders={riders}
            ngoSpots={ngoSpots}
            heightClass="h-64"
            ariaLabel="NGO Hunger Spots Map"
          />

          <div className="rounded-2xl border border-violet-200/80 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#1D1530]">{t.incomingTitle}</h2>
            {incomingDeliveries.length === 0 ? (
              <p className="mt-3 text-sm text-[#5C5272]">No food is on the way right now.</p>
            ) : (
              <div className="mt-4 divide-y divide-violet-100">
                {incomingDeliveries.map((don) => (
                  <div key={don.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div>
                      <p className="text-xs text-[#5C5272]">
                        Routed to <strong className="text-[#1D1530]">{don.targetNgoName}</strong> · {don.platesEstimate} plates ({don.quantityKg} kg)
                      </p>
                      <h3 className="text-sm font-bold text-[#1D1530]">{don.foodTitle}</h3>
                      <p className="text-xs text-[#5C5272]">
                        From {don.donorOrg} · Status: {don.status.replace('_', ' ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!isNgoAuthed) await onDemoSwitchNgo();
                          await onRespondIncoming(don.id, true);
                          setFeedback(`Confirmed acceptance for ${don.foodTitle}.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!isNgoAuthed) await onDemoSwitchNgo();
                          await onRespondIncoming(don.id, false);
                          setFeedback(`Passed on this food — sent to the next shelter in need.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1D1530] hover:bg-violet-50 whitespace-nowrap"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Send Elsewhere
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-violet-200/80 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#1D1530]">Shelters & Meal Need</h2>
            <div className="mt-4 divide-y divide-violet-100">
              {ngoSpots.map((spot) => (
                <div key={spot.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-bold text-[#1D1530]">{spot.name}</p>
                    <p className="text-xs text-[#5C5272]">
                      {spot.category} · {spot.address} ·{' '}
                      <span className="font-mono tabular-nums">
                        {spot.currentOccupancy}/{spot.capacityMeals} meals
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs text-[#5C5272]">
                      Need:
                      <select
                        aria-label={`Need level for ${spot.name}`}
                        value={spot.needLevel}
                        onChange={async (e) => {
                          if (!isNgoAuthed) await onDemoSwitchNgo();
                          await onUpdateNeed(spot.id, Number(e.target.value), spot.acceptingDeliveries);
                        }}
                        className="rounded-md border border-violet-200 bg-white px-2 py-1 text-xs font-semibold text-[#1D1530]"
                      >
                        <option value={5}>5 (Urgent)</option>
                        <option value={4}>4 (High)</option>
                        <option value={3}>3 (Medium)</option>
                        <option value={2}>2 (Low)</option>
                        <option value={1}>1 (Full)</option>
                      </select>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
