import {
  ApprovalStatus,
  CompostPartner,
  DietaryType,
  DispatchOffer,
  DispatchOfferStatus,
  Donation,
  DonationStatus,
  FoodQualityQuery,
  NgoSpot,
  RiderBadge,
  TakeawayRecommendation,
  UserAccount,
  UserRole,
  type MatchBreakdown,
  type MatchCandidate,
} from './types';

export const EXPANDING_RADII_KM = [1, 3, 5] as const;

export const MATCH_WEIGHTS = {
  distance: 0.4,
  expiryUrgency: 0.25,
  capacityFit: 0.2,
  dropoffNeed: 0.15,
} as const;

export const DEFAULT_SAFE_WINDOW_HOURS = 3;
export const PLATES_PER_KG = 4;

/**
 * Computes great-circle distance in kilometers between two lat/lng points.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

/**
 * Determines rider badge tier from cumulative rescue points.
 */
export function computeRiderBadge(points: number): RiderBadge {
  if (points >= 1200) return RiderBadge.GOLD;
  if (points >= 500) return RiderBadge.SILVER;
  return RiderBadge.BRONZE;
}

/**
 * Calculates "safe until" ISO timestamp (default 3 hours after preparation).
 */
export function computeSafeUntilIso(
  preparedAtIso: string,
  safeHours: number = DEFAULT_SAFE_WINDOW_HOURS
): string {
  const preparedMs = new Date(preparedAtIso).getTime();
  if (Number.isNaN(preparedMs)) {
    return new Date(Date.now() + safeHours * 3600_000).toISOString();
  }
  return new Date(preparedMs + safeHours * 3600_000).toISOString();
}

export function isBatchExpired(safeUntilIso: string, nowMs: number = Date.now()): boolean {
  const safeMs = new Date(safeUntilIso).getTime();
  if (Number.isNaN(safeMs)) return false;
  return nowMs >= safeMs;
}

export function minutesUntilExpiry(safeUntilIso: string, nowMs: number = Date.now()): number {
  const safeMs = new Date(safeUntilIso).getTime();
  if (Number.isNaN(safeMs)) return 180;
  return Math.max(0, Math.round((safeMs - nowMs) / 60_000));
}

/**
 * Calculates weighted match score (0 to 100) for a rider-donation-dropoff tuple.
 * score = weighted combination of:
 *   - rider distance to pickup (40%)
 *   - time left before food expiry (25%)
 *   - quantity vs rider capacity (20%)
 *   - drop-off need level (15%)
 */
export function scoreMatch(params: {
  pickupLat: number;
  pickupLng: number;
  riderLat: number;
  riderLng: number;
  riderCapacityKg: number;
  batchQuantityKg: number;
  minutesLeftToExpiry: number;
  dropoffNeedLevel: number; // 1..5
  maxSearchRadiusKm?: number;
}): MatchBreakdown {
  const maxRadius = params.maxSearchRadiusKm ?? 5;
  const distanceKm = haversineKm(
    params.pickupLat,
    params.pickupLng,
    params.riderLat,
    params.riderLng
  );

  // Closer riders score higher; 0 km -> 1.0, >= maxRadius*1.5 -> 0.05
  const distanceScore = Math.max(0.05, Math.min(1, 1 - distanceKm / (maxRadius * 1.5)));

  // More urgent batches (less time left, e.g., 45 mins) get higher urgency boost to dispatch ASAP,
  // while already-expired (0 mins) drops to 0.
  const clampedMins = Math.max(0, Math.min(180, params.minutesLeftToExpiry));
  const expiryUrgencyScore =
    clampedMins === 0 ? 0 : Math.max(0.2, 1 - (clampedMins - 15) / 180);

  // Capacity fit: 1.0 if rider can carry full batch, proportional if partial
  const cap = Math.max(5, params.riderCapacityKg);
  const qty = Math.max(1, params.batchQuantityKg);
  const capacityFitScore = cap >= qty ? 1 : Math.max(0.25, cap / qty);

  // Drop-off need level 1..5 normalized
  const dropoffNeedScore = Math.max(0.2, Math.min(1, params.dropoffNeedLevel / 5));

  const weighted =
    MATCH_WEIGHTS.distance * distanceScore +
    MATCH_WEIGHTS.expiryUrgency * expiryUrgencyScore +
    MATCH_WEIGHTS.capacityFit * capacityFitScore +
    MATCH_WEIGHTS.dropoffNeed * dropoffNeedScore;

  const radiusTierKm =
    distanceKm <= 1 ? 1 : distanceKm <= 3 ? 3 : distanceKm <= 5 ? 5 : Math.ceil(distanceKm);

  return {
    distanceScore: Math.round(distanceScore * 100),
    expiryUrgencyScore: Math.round(expiryUrgencyScore * 100),
    capacityFitScore: Math.round(capacityFitScore * 100),
    dropoffNeedScore: Math.round(dropoffNeedScore * 100),
    totalScore: Math.round(weighted * 1000) / 10,
    distanceKm,
    radiusTierKm,
  };
}

/**
 * Finds and ranks eligible online riders across expanding radii (1 km, 3 km, 5 km).
 * If no riders are within 5 km, widens to citywide fallback so demos never stall.
 */
export function findRankedRidersInExpandingRadius(params: {
  riders: UserAccount[];
  pickupLat: number;
  pickupLng: number;
  quantityKg: number;
  minutesLeftToExpiry: number;
  dropoffNeedLevel: number;
  excludeRiderIds?: string[];
}): { candidates: MatchCandidate[]; selectedRadiusKm: number } {
  const excluded = new Set(params.excludeRiderIds ?? []);
  const eligible = params.riders.filter(
    (u) =>
      u.role === UserRole.RIDER &&
      u.isOnline &&
      u.approvalStatus === ApprovalStatus.APPROVED &&
      !excluded.has(u.id)
  );

  const scoredAll: MatchCandidate[] = eligible
    .map((rider) => ({
      rider,
      breakdown: scoreMatch({
        pickupLat: params.pickupLat,
        pickupLng: params.pickupLng,
        riderLat: rider.lat,
        riderLng: rider.lng,
        riderCapacityKg: rider.capacityKg,
        batchQuantityKg: params.quantityKg,
        minutesLeftToExpiry: params.minutesLeftToExpiry,
        dropoffNeedLevel: params.dropoffNeedLevel,
      }),
    }))
    .sort((a, b) => b.breakdown.totalScore - a.breakdown.totalScore);

  for (const radius of EXPANDING_RADII_KM) {
    const withinTier = scoredAll.filter((c) => c.breakdown.distanceKm <= radius);
    if (withinTier.length > 0) {
      return { candidates: withinTier, selectedRadiusKm: radius };
    }
  }

  return {
    candidates: scoredAll,
    selectedRadiusKm: 5,
  };
}

/**
 * For Wedding / Event Mode bulk donations, splits total kg into balanced rider batches.
 * Default single rider capacity ~25-30 kg; large banquets auto-assign multiple riders.
 */
export function calculateRiderSplitForBulk(
  totalKg: number,
  isEventMode: boolean,
  maxSingleRiderKg: number = 30
): { requiredRiders: number; batchWeightsKg: number[] } {
  const safeTotal = Math.max(1, Math.round(totalKg));
  if (!isEventMode && safeTotal <= maxSingleRiderKg) {
    return { requiredRiders: 1, batchWeightsKg: [safeTotal] };
  }
  const count = Math.max(isEventMode ? 2 : 1, Math.ceil(safeTotal / maxSingleRiderKg));
  const cappedCount = Math.min(count, 6);
  const base = Math.floor(safeTotal / cappedCount);
  const remainder = safeTotal % cappedCount;
  const batchWeightsKg = Array.from({ length: cappedCount }, (_, i) =>
    i < remainder ? base + 1 : base
  );
  return { requiredRiders: cappedCount, batchWeightsKg };
}

/**
 * Suggests the best Hunger Spot / NGO drop-off combining urgency (needLevel),
 * available meal capacity, and proximity to the pickup spot.
 */
export function suggestBestDropoff(params: {
  ngoSpots: NgoSpot[];
  pickupLat: number;
  pickupLng: number;
  platesNeeded: number;
  excludeNgoIds?: string[];
}): (NgoSpot & { distanceKm: number; priorityScore: number }) | null {
  const excluded = new Set(params.excludeNgoIds ?? []);
  const available = params.ngoSpots.filter(
    (s) => s.acceptingDeliveries && !excluded.has(s.id)
  );
  if (available.length === 0) return null;

  const ranked = available
    .map((spot) => {
      const distanceKm = haversineKm(
        params.pickupLat,
        params.pickupLng,
        spot.lat,
        spot.lng
      );
      const remainingCap = Math.max(0, spot.capacityMeals - spot.currentOccupancy);
      const capFit = remainingCap >= params.platesNeeded ? 1 : remainingCap / Math.max(1, params.platesNeeded);
      const distFactor = Math.max(0.1, 1 - distanceKm / 12);
      const needFactor = spot.needLevel / 5;
      const priorityScore = Math.round((needFactor * 0.5 + distFactor * 0.35 + capFit * 0.15) * 100);
      return { ...spot, distanceKm, priorityScore };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);

  return ranked[0] ?? null;
}

/**
 * Finds nearest compost or animal-feed partner for zero-waste fallback.
 */
export function suggestCompostPartner(
  partners: CompostPartner[],
  pickupLat: number,
  pickupLng: number
): CompostPartner | null {
  if (partners.length === 0) return null;
  const sorted = partners
    .map((p) => ({
      ...p,
      distanceKm: haversineKm(pickupLat, pickupLng, p.lat, p.lng),
    }))
    .sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
  return sorted[0] ?? null;
}

/**
 * Scores a takeaway parcel category or active batch (0..100) based on:
 *  - takeaway uptake/completion rate (40%)
 *  - pickup & dispatch speed (25%)
 *  - single-rider parcel portability (20%)
 *  - shelter demand alignment (15%)
 */
export function scoreTakeawayParcel(params: {
  uptakeRatePct: number;
  avgPickupMinutes: number;
  quantityKg: number;
  platesEstimate: number;
  dropoffNeedLevel: number;
  isLiveActive?: boolean;
}): number {
  const uptakeNorm = Math.max(0, Math.min(1, params.uptakeRatePct / 100));
  const speedNorm = Math.max(0.15, Math.min(1, 1 - (params.avgPickupMinutes - 10) / 45));
  const parcelPortability =
    params.quantityKg <= 28
      ? 1
      : Math.max(0.35, 28 / Math.max(1, params.quantityKg));
  const densityBonus = Math.min(1, params.platesEstimate / Math.max(1, params.quantityKg * PLATES_PER_KG));
  const portabilityNorm = parcelPortability * 0.7 + densityBonus * 0.3;
  const demandNorm = Math.max(0.2, Math.min(1, params.dropoffNeedLevel / 5));
  const liveBoost = params.isLiveActive ? 0.06 : 0;

  const raw =
    0.4 * uptakeNorm +
    0.25 * speedNorm +
    0.2 * portabilityNorm +
    0.15 * demandNorm +
    liveBoost;

  return Math.min(99.5, Math.round(raw * 1000) / 10);
}

const DEFAULT_TAKEAWAY_PROFILES = [
  {
    id: 'rec-takeaway-restaurant',
    foodType: 'Restaurant Surplus',
    sampleTitle: 'Veg Biryani Boxes',
    dietaryType: DietaryType.VEG,
    uptakeRatePct: 97,
    avgPickupMinutes: 15,
    recommendedPackKg: 14,
    topDonorOrg: 'Dakshin Spice Kitchen',
    reason: 'Picked up fastest by riders. Ready boxes take under 16 minutes to collect.',
    photoUrl: '/src/assets/images/feature_lilac_takeaway_boxes_1797606085547.jpg',
  },
  {
    id: 'rec-takeaway-tiffin',
    foodType: 'Corporate Cafeteria',
    sampleTitle: 'Rice & Dal Tiffins',
    dietaryType: DietaryType.VEG,
    uptakeRatePct: 95,
    avgPickupMinutes: 17,
    recommendedPackKg: 18,
    topDonorOrg: 'Indiranagar Tech Park Kitchen',
    reason: 'Easy-to-carry closed boxes that shelters can serve right away.',
    photoUrl: '/src/assets/images/rider_lilac_parcel_delivery_1797605428571.jpg',
  },
  {
    id: 'rec-takeaway-bakery',
    foodType: 'Bakery & Dry',
    sampleTitle: 'Bread & Fruit Packs',
    dietaryType: DietaryType.VEG,
    uptakeRatePct: 93,
    avgPickupMinutes: 12,
    recommendedPackKg: 10,
    topDonorOrg: 'Lavender Crumb Bakery',
    reason: 'Light bags that stay fresh longer and reach children quickly.',
    photoUrl: '/src/assets/images/hero_lilac_food_rescue_1797605427689.jpg',
  },
  {
    id: 'rec-takeaway-wedding',
    foodType: 'Wedding Banquet',
    sampleTitle: 'Wedding Pulao Trays',
    dietaryType: DietaryType.VEG,
    uptakeRatePct: 91,
    avgPickupMinutes: 22,
    recommendedPackKg: 24,
    topDonorOrg: 'Royal Orchid Mandap',
    reason: 'Feeds many people per trip. Extra riders share big wedding loads safely.',
    photoUrl: '/src/assets/images/wedding_lilac_banquet_parcels_1797605427684.jpg',
  },
];

/**
 * Generates ranked High-Takeaway Parcel recommendations combining live dispatching
 * batches and historical uptake performance by food category.
 */
export function recommendHighTakeawayParcels(params: {
  donations: Donation[];
  ngoSpots: NgoSpot[];
}): TakeawayRecommendation[] {
  const edibleDonations = params.donations.filter((d) => !d.isInedibleFallback);
  const topNgo = [...params.ngoSpots]
    .filter((s) => s.acceptingDeliveries)
    .sort((a, b) => b.needLevel - a.needLevel)[0];
  const topNeed = topNgo?.needLevel ?? 5;
  const fallbackNgoName = topNgo?.name ?? 'Asha Kiran Orphanage';

  const byType = new Map<string, Donation[]>();
  for (const don of edibleDonations) {
    const key = don.foodType || 'Restaurant Surplus';
    const arr = byType.get(key) ?? [];
    arr.push(don);
    byType.set(key, arr);
  }

  const recommendations: TakeawayRecommendation[] = [];

  const activeTakeaways = edibleDonations.filter(
    (d) =>
      (d.status === DonationStatus.DISPATCHING || d.status === DonationStatus.ACCEPTED) &&
      d.quantityKg <= 35
  );

  for (const liveDon of activeTakeaways) {
    const group = byType.get(liveDon.foodType) ?? [liveDon];
    const delivered = group.filter((d) => d.status === DonationStatus.DELIVERED);
    const matchingProfile = DEFAULT_TAKEAWAY_PROFILES.find((p) => p.foodType === liveDon.foodType);
    const baselineUptake = matchingProfile?.uptakeRatePct ?? 94;
    const uptakeRatePct =
      delivered.length > 0
        ? Math.min(99, Math.max(baselineUptake, Math.round(((delivered.length + 5) / (group.length + 5)) * 100)))
        : baselineUptake;
    const avgPickupMinutes =
      delivered.length > 0
        ? Math.round(
            delivered.reduce((acc, d) => acc + (d.rescueMinutes ?? 16), 0) / delivered.length
          )
        : (matchingProfile?.avgPickupMinutes ?? 16);

    const targetSpot = params.ngoSpots.find((s) => s.id === liveDon.targetNgoId);
    const parcelScore = scoreTakeawayParcel({
      uptakeRatePct,
      avgPickupMinutes,
      quantityKg: liveDon.quantityKg,
      platesEstimate: liveDon.platesEstimate,
      dropoffNeedLevel: targetSpot?.needLevel ?? topNeed,
      isLiveActive: true,
    });

    recommendations.push({
      id: `rec-live-${liveDon.id}`,
      donationId: liveDon.id,
      foodType: liveDon.foodType,
      sampleTitle: liveDon.foodTitle,
      dietaryType: liveDon.dietaryType,
      parcelScore,
      uptakeRatePct,
      avgPickupMinutes,
      recommendedPackKg: liveDon.quantityKg,
      estimatedParcels: liveDon.platesEstimate,
      topDonorOrg: liveDon.donorOrg,
      suggestedNgoName: liveDon.targetNgoName ?? fallbackNgoName,
      reason: `Ready to pick up now (${liveDon.quantityKg} kg / ${liveDon.platesEstimate} meals) for ${liveDon.targetNgoName ?? fallbackNgoName}.`,
      photoUrl: liveDon.photoUrl,
      isLiveActive: true,
    });
  }

  const coveredLiveTypes = new Set(recommendations.map((r) => r.foodType));

  for (const preset of DEFAULT_TAKEAWAY_PROFILES) {
    if (coveredLiveTypes.has(preset.foodType)) continue;
    const group = byType.get(preset.foodType) ?? [];
    const delivered = group.filter((d) => d.status === DonationStatus.DELIVERED);
    const uptakeRatePct =
      group.length > 0
        ? Math.min(99, Math.max(preset.uptakeRatePct, Math.round(((delivered.length + 4) / (group.length + 4)) * 100)))
        : preset.uptakeRatePct;
    const avgPickupMinutes =
      delivered.length > 0
        ? Math.round(
            delivered.reduce((acc, d) => acc + (d.rescueMinutes ?? preset.avgPickupMinutes), 0) /
              delivered.length
          )
        : preset.avgPickupMinutes;

    const parcelScore = scoreTakeawayParcel({
      uptakeRatePct,
      avgPickupMinutes,
      quantityKg: preset.recommendedPackKg,
      platesEstimate: preset.recommendedPackKg * PLATES_PER_KG,
      dropoffNeedLevel: topNeed,
      isLiveActive: false,
    });

    recommendations.push({
      id: preset.id,
      foodType: preset.foodType,
      sampleTitle: preset.sampleTitle,
      dietaryType: preset.dietaryType,
      parcelScore,
      uptakeRatePct,
      avgPickupMinutes,
      recommendedPackKg: preset.recommendedPackKg,
      estimatedParcels: preset.recommendedPackKg * PLATES_PER_KG,
      topDonorOrg: group[0]?.donorOrg ?? preset.topDonorOrg,
      suggestedNgoName: fallbackNgoName,
      reason: preset.reason,
      photoUrl: preset.photoUrl,
      isLiveActive: false,
    });
  }

  return recommendations
    .sort((a, b) => {
      if (b.parcelScore !== a.parcelScore) return b.parcelScore - a.parcelScore;
      return Number(b.isLiveActive) - Number(a.isLiveActive);
    })
    .slice(0, 4);
}

export interface AdminCommandMetrics {
  rescueCompletionPct: number;
  offerAcceptancePct: number;
  openQualityGapsCount: number;
  resolvedQualityGapsCount: number;
  shelterUtilizationPct: number;
  co2AvoidedKg: number;
  activeUrgentBatchesCount: number;
  pendingApprovalsCount: number;
}

/**
 * Pure computation of real-time Admin Command Center metrics from live SQLite records.
 */
export function computeAdminCommandMetrics(params: {
  donations: Donation[];
  offers: DispatchOffer[];
  ngoSpots: NgoSpot[];
  qualityQueries: FoodQualityQuery[];
  users: UserAccount[];
  totalKgSaved: number;
}): AdminCommandMetrics {
  const validBatches = params.donations.filter((d) => d.status !== DonationStatus.CANCELLED);
  const deliveredCount = validBatches.filter((d) => d.status === DonationStatus.DELIVERED).length;
  const rescueCompletionPct =
    validBatches.length > 0 ? Math.round((deliveredCount / validBatches.length) * 100) : 0;

  const acceptedOffers = params.offers.filter((o) => o.status === DispatchOfferStatus.ACCEPTED).length;
  const offerAcceptancePct =
    params.offers.length > 0 ? Math.round((acceptedOffers / params.offers.length) * 100) : 0;

  const openQualityGapsCount = params.qualityQueries.filter((q) => q.status === 'open').length;
  const resolvedQualityGapsCount = params.qualityQueries.filter((q) => q.status === 'answered').length;

  const totalCap = params.ngoSpots.reduce((acc, s) => acc + Math.max(0, s.capacityMeals), 0);
  const totalOcc = params.ngoSpots.reduce((acc, s) => acc + Math.max(0, s.currentOccupancy), 0);
  const shelterUtilizationPct = totalCap > 0 ? Math.min(100, Math.round((totalOcc / totalCap) * 100)) : 0;

  const activeUrgentBatchesCount = params.donations.filter(
    (d) =>
      d.status === DonationStatus.DISPATCHING ||
      d.status === DonationStatus.ACCEPTED ||
      d.status === DonationStatus.PICKED_UP
  ).length;

  const pendingApprovalsCount = params.users.filter(
    (u) =>
      (u.role === UserRole.DONOR || u.role === UserRole.RIDER) &&
      u.approvalStatus === ApprovalStatus.PENDING
  ).length;

  const co2AvoidedKg = Math.round(params.totalKgSaved * 2.5 * 10) / 10;

  return {
    rescueCompletionPct,
    offerAcceptancePct,
    openQualityGapsCount,
    resolvedQualityGapsCount,
    shelterUtilizationPct,
    co2AvoidedKg,
    activeUrgentBatchesCount,
    pendingApprovalsCount,
  };
}

/**
 * Generates an RFC-4180 compliant CSV audit summary for Admin export.
 */
export function buildAdminCsvReport(donations: Donation[]): string {
  const esc = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const header = ['Passport', 'Food Batch', 'Category', 'Donor', 'WeightKg', 'Meals', 'Destination', 'Status', 'RescueMins'];
  const rows = donations.map((d) => [
    esc(d.passportCode),
    esc(d.foodTitle),
    esc(d.isEventMode ? 'Wedding Event' : d.foodType),
    esc(d.isAnonymous ? 'Anonymous' : d.donorOrg),
    esc(d.quantityKg),
    esc(d.platesEstimate),
    esc(d.targetNgoName ?? d.compostPartnerName ?? 'Matching'),
    esc(d.status),
    esc(d.rescueMinutes ?? ''),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

