import React, { useMemo, useState } from 'react';
import { Award, Compass, PackageCheck, Sparkles, Trophy, ArrowRight } from 'lucide-react';
import { MATCHING_WEIGHTS, WorkflowStageId } from '../shared/architecture';
import {
  findRankedRidersInExpandingRadius,
  minutesUntilExpiry,
  suggestBestDropoff,
} from '../shared/matching';
import {
  CompostPartner,
  DispatchOffer,
  Donation,
  FoodQualityQuery,
  NgoSpot,
  TakeawayRecommendation,
  UserAccount,
} from '../shared/types';
import { WorkflowPipelineBar } from './WorkflowPipelineBar';

interface TakeawayMatchDashboardProps {
  donations: Donation[];
  offers: DispatchOffer[];
  riders: UserAccount[];
  ngoSpots: NgoSpot[];
  compostPartners: CompostPartner[];
  qualityQueries: FoodQualityQuery[];
  takeawayRecommendations: TakeawayRecommendation[];
  onSwitchStage: (stage: WorkflowStageId) => void;
}

export const TakeawayMatchDashboard: React.FC<TakeawayMatchDashboardProps> = ({
  donations,
  offers,
  riders,
  ngoSpots,
  compostPartners,
  qualityQueries,
  takeawayRecommendations,
  onSwitchStage,
}) => {
  const [selectedBatchId, setSelectedBatchId] = useState<string>(donations[0]?.id ?? '');
  const activeBatch = donations.find((d) => d.id === selectedBatchId) ?? donations[0] ?? null;

  const simulation = useMemo(() => {
    if (!activeBatch) return null;
    const dropoff = suggestBestDropoff({
      ngoSpots,
      pickupLat: activeBatch.lat,
      pickupLng: activeBatch.lng,
      platesNeeded: activeBatch.platesEstimate,
    });
    const ranked = findRankedRidersInExpandingRadius({
      riders,
      pickupLat: activeBatch.lat,
      pickupLng: activeBatch.lng,
      quantityKg: activeBatch.quantityKg,
      minutesLeftToExpiry: Math.max(25, minutesUntilExpiry(activeBatch.safeUntil)),
      dropoffNeedLevel: dropoff?.needLevel ?? 4,
    });
    return { dropoff, ranked };
  }, [activeBatch, ngoSpots, riders]);

  const leaderboard = useMemo(
    () => [...riders].sort((a, b) => b.points - a.points),
    [riders]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <WorkflowPipelineBar
        activeStage="takeaway"
        donations={donations}
        offers={offers}
        ngoSpots={ngoSpots}
        qualityQueries={qualityQueries}
        compostPartnersCount={compostPartners.length}
        onSwitchStage={onSwitchStage}
      />

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-violet-200/80 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1D1530]">
            Takeaway & Match
          </h1>
          <p className="mt-1 text-sm text-[#5C5272]">
            Easy-to-carry food picks, a live rider match checker, and top rider rewards.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSwitchStage('donor')}
          className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
        >
          Share This Food Type
        </button>
      </div>

      {/* Hero Formula Banner */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-violet-300/60 bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#701A75] text-white">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="p-6 lg:col-span-8">
            <div className="flex items-center gap-2 text-xs font-semibold text-violet-200">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>How We Pick the Best Rider</span>
            </div>
            <p className="mt-2 font-mono text-[13px] font-semibold leading-relaxed text-white sm:text-sm lg:whitespace-nowrap">
              score = 0.40 × Distance + 0.25 × Freshness + 0.20 × Bag Space + 0.15 × Shelter Need
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {MATCHING_WEIGHTS.map((w) => (
                <div key={w.id} className="rounded-xl border border-white/15 bg-white/10 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-violet-200">{w.label}</span>
                    <span className="font-mono text-lg font-bold tabular-nums">{w.weightPct}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative hidden min-h-[180px] lg:col-span-4 lg:block">
            <img
              src="/src/assets/images/feature_lilac_takeaway_boxes_1797606085547.jpg"
              alt="Neatly packed takeaway food boxes tied with lilac ribbons"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-transparent via-[#2E1065]/30 to-[#2E1065]" />
          </div>
        </div>
      </section>

      {/* High-Takeaway Parcel Recommendation Engine */}
      <section className="mt-8 rounded-2xl border border-violet-200/80 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
              <PackageCheck className="h-5 w-5 text-violet-700" aria-hidden="true" />
              Best Takeaway Food Picks
            </h2>
            <p className="mt-0.5 text-xs text-[#5C5272]">
              Sorted by how fast riders pick them up, how easy they are to carry, and what shelters need most.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-violet-800">
            {takeawayRecommendations.length} top picks
          </span>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {takeawayRecommendations.map((rec) => (
            <article
              key={rec.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-violet-200/80 bg-[#FAF8FC]"
            >
              <div className="aspect-[4/3] bg-violet-100">
                <img
                  src={rec.photoUrl}
                  alt={rec.sampleTitle}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-violet-800">{rec.foodType}</span>
                    <span className="font-mono font-bold tabular-nums text-fuchsia-800">
                      {rec.uptakeRatePct}% taken
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-sm font-bold text-[#1D1530]">{rec.sampleTitle}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C5272]">{rec.reason}</p>
                </div>
                <div className="mt-4 border-t border-violet-200/70 pt-3">
                  <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[#5C5272]">
                    <span>Score {rec.parcelScore}</span>
                    <span>{rec.avgPickupMinutes}m avg · {rec.estimatedParcels} packs</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSwitchStage(rec.isLiveActive ? 'rider' : 'donor')}
                    className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
                  >
                    {rec.isLiveActive ? 'Pick Up on Rider Page' : 'Post on Donor Page'}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Bottom Split: Live Match Score Simulator + Rider Rewards & Leaderboard */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Live Match Score Simulator */}
        <section className="rounded-2xl border border-violet-200/80 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
                <Compass className="h-5 w-5 text-violet-700" aria-hidden="true" />
                Match Score Checker
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5272]">
                Pick any food order to see how each rider is scored and how wide the search is.
              </p>
            </div>
            <select
              aria-label="Select food order to check match score"
              value={activeBatch?.id ?? ''}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="rounded-lg border border-violet-200 bg-[#FAF8FC] px-3 py-1.5 text-xs font-semibold text-[#1D1530]"
            >
              {donations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.passportCode} · {d.quantityKg} kg
                </option>
              ))}
            </select>
          </div>

          {activeBatch && simulation ? (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#1D1530]">{activeBatch.foodTitle}</span>
                  <span className="font-mono font-semibold text-fuchsia-800">
                    Search Range: {simulation.ranked.selectedRadiusKm} km
                  </span>
                </div>
                <p className="mt-1 text-[#5C5272]">
                  Best Shelter:{' '}
                  <strong className="text-[#1D1530]">
                    {simulation.dropoff?.name ?? activeBatch.targetNgoName ?? 'Available Shelter'}
                  </strong>{' '}
                  (Need {simulation.dropoff?.needLevel ?? 4}/5 · {simulation.dropoff?.distanceKm ?? 2.1} km away)
                </p>
              </div>

              <div className="space-y-3">
                {simulation.ranked.candidates.map((cand, idx) => (
                  <div key={cand.rider.id} className="rounded-xl border border-violet-200/80 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#1D1530]">
                          #{idx + 1} · {cand.rider.name}
                        </p>
                        <p className="text-xs text-[#5C5272]">
                          {cand.rider.vehicleType} ({cand.rider.capacityKg} kg) · {cand.breakdown.distanceKm} km away ·{' '}
                          within {cand.breakdown.radiusTierKm} km
                        </p>
                      </div>
                      <span className="font-mono text-xl font-bold tabular-nums text-violet-800">
                        {cand.breakdown.totalScore}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5 text-[11px] sm:grid-cols-4">
                      <div>
                        <div className="flex justify-between text-[#5C5272]">
                          <span>Distance (40%)</span>
                          <span className="font-mono font-semibold text-[#1D1530]">{cand.breakdown.distanceScore}</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-violet-100">
                          <div className="h-full rounded-full bg-violet-700" style={{ width: `${cand.breakdown.distanceScore}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[#5C5272]">
                          <span>Freshness (25%)</span>
                          <span className="font-mono font-semibold text-[#1D1530]">{cand.breakdown.expiryUrgencyScore}</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-violet-100">
                          <div className="h-full rounded-full bg-fuchsia-600" style={{ width: `${cand.breakdown.expiryUrgencyScore}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[#5C5272]">
                          <span>Bag Space (20%)</span>
                          <span className="font-mono font-semibold text-[#1D1530]">{cand.breakdown.capacityFitScore}</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-violet-100">
                          <div className="h-full rounded-full bg-indigo-600" style={{ width: `${cand.breakdown.capacityFitScore}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[#5C5272]">
                          <span>Need (15%)</span>
                          <span className="font-mono font-semibold text-[#1D1530]">{cand.breakdown.dropoffNeedScore}</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-violet-100">
                          <div className="h-full rounded-full bg-purple-700" style={{ width: `${cand.breakdown.dropoffNeedScore}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-[#5C5272]">Post a food order first to check rider match scores.</p>
          )}
        </section>

        {/* Rider Incentives & Leaderboard */}
        <section className="rounded-2xl border border-violet-200/80 bg-white p-6 lg:col-span-5">
          <div className="aspect-[16/9] overflow-hidden rounded-xl bg-violet-100">
            <img
              src="/src/assets/images/feature_lilac_rider_dispatch_1797606082377.jpg"
              alt="Top rider on an electric cargo bike"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="mt-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
              <Trophy className="h-5 w-5 text-purple-700" aria-hidden="true" />
              Top Riders & Badges
            </h2>
            <p className="mt-0.5 text-xs text-[#5C5272]">
              Bronze (&lt;500 pts) · Silver (500–1,199 pts) · Gold (1,200+ pts)
            </p>
          </div>

          <div className="mt-4 divide-y divide-violet-100">
            {leaderboard.map((r, idx) => (
              <div key={r.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100 font-mono text-xs font-bold text-violet-900">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#1D1530]">{r.name}</p>
                    <p className="flex items-center gap-1 text-xs text-[#5C5272]">
                      <Award className="h-3.5 w-3.5 text-purple-700" aria-hidden="true" />
                      {r.badge} · {r.deliveriesCount} deliveries · {r.isOnline ? 'Online' : 'Offline'}
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-sm font-bold text-violet-800">{r.points.toLocaleString('en-IN')} pts</p>
                  <p className="text-xs text-[#5C5272]">₹{r.earningsInr.toLocaleString('en-IN')}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
