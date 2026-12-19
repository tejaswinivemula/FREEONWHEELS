import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminCsvReport,
  calculateRiderSplitForBulk,
  computeAdminCommandMetrics,
  computeRiderBadge,
  computeSafeUntilIso,
  findRankedRidersInExpandingRadius,
  haversineKm,
  isBatchExpired,
  recommendHighTakeawayParcels,
  scoreMatch,
  scoreTakeawayParcel,
  suggestBestDropoff,
} from './matching';
import {
  ApprovalStatus,
  DietaryType,
  DispatchOffer,
  DispatchOfferStatus,
  Donation,
  DonationStatus,
  FoodQualityQuery,
  NgoSpot,
  RiderBadge,
  UserAccount,
  UserRole,
} from './types';

function makeRider(overrides: Partial<UserAccount>): UserAccount {
  return {
    id: 'r-1',
    name: 'Test Rider',
    email: 'rider@example.com',
    role: UserRole.RIDER,
    phone: '+91 90000 00001',
    organization: 'Independent',
    address: 'Indiranagar',
    lat: 12.9784,
    lng: 77.6408,
    approvalStatus: ApprovalStatus.APPROVED,
    isOnline: true,
    capacityKg: 35,
    vehicleType: 'E-Scooter',
    points: 600,
    earningsInr: 1200,
    deliveriesCount: 14,
    badge: RiderBadge.SILVER,
    createdAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

test('haversineKm measures zero for identical coordinates and realistic city distance', () => {
  assert.equal(haversineKm(12.9784, 77.6408, 12.9784, 77.6408), 0);
  const km = haversineKm(12.9784, 77.6408, 12.9352, 77.6245); // Indiranagar -> Koramangala
  assert.ok(km > 4 && km < 6.5, `Expected ~5 km, got ${km}`);
});

test('scoreMatch ranks closer and higher-capacity rider above distant rider', () => {
  const near = scoreMatch({
    pickupLat: 12.9784,
    pickupLng: 77.6408,
    riderLat: 12.98,
    riderLng: 77.642,
    riderCapacityKg: 35,
    batchQuantityKg: 25,
    minutesLeftToExpiry: 90,
    dropoffNeedLevel: 5,
  });

  const far = scoreMatch({
    pickupLat: 12.9784,
    pickupLng: 77.6408,
    riderLat: 13.02,
    riderLng: 77.59,
    riderCapacityKg: 15,
    batchQuantityKg: 25,
    minutesLeftToExpiry: 90,
    dropoffNeedLevel: 5,
  });

  assert.ok(near.totalScore > far.totalScore);
  assert.equal(near.radiusTierKm, 1);
});

test('expanding radius selects 1km tier first, then expands to 3km or 5km when 1km is empty', () => {
  const pickupLat = 12.9784;
  const pickupLng = 77.6408;

  const farRider = makeRider({ id: 'r-far', lat: 12.999, lng: 77.6408 }); // ~2.3 km north
  const res3km = findRankedRidersInExpandingRadius({
    riders: [farRider],
    pickupLat,
    pickupLng,
    quantityKg: 20,
    minutesLeftToExpiry: 120,
    dropoffNeedLevel: 4,
  });
  assert.equal(res3km.selectedRadiusKm, 3);
  assert.equal(res3km.candidates[0]?.rider.id, 'r-far');

  const nearRider = makeRider({ id: 'r-near', lat: 12.98, lng: 77.641 }); // ~0.2 km away
  const res1km = findRankedRidersInExpandingRadius({
    riders: [farRider, nearRider],
    pickupLat,
    pickupLng,
    quantityKg: 20,
    minutesLeftToExpiry: 120,
    dropoffNeedLevel: 4,
  });
  assert.equal(res1km.selectedRadiusKm, 1);
  assert.equal(res1km.candidates[0]?.rider.id, 'r-near');
});

test('calculateRiderSplitForBulk splits wedding surplus across multiple riders', () => {
  const single = calculateRiderSplitForBulk(18, false, 30);
  assert.equal(single.requiredRiders, 1);
  assert.deepEqual(single.batchWeightsKg, [18]);

  const wedding = calculateRiderSplitForBulk(100, true, 30);
  assert.equal(wedding.requiredRiders, 4);
  assert.equal(
    wedding.batchWeightsKg.reduce((a, b) => a + b, 0),
    100
  );
});

test('suggestBestDropoff prioritizes high-need nearby shelter with capacity', () => {
  const spots: NgoSpot[] = [
    {
      id: 'ngo-1',
      userId: 'u-ngo-1',
      name: 'Low Need Far Shelter',
      category: 'Shelter',
      address: 'Whitefield',
      lat: 12.9698,
      lng: 77.75,
      capacityMeals: 300,
      currentOccupancy: 100,
      needLevel: 2,
      verified: true,
      acceptingDeliveries: true,
      contactPhone: '999',
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'ngo-2',
      userId: 'u-ngo-2',
      name: 'Urgent Nearby Shelter',
      category: 'Orphanage',
      address: 'Domlur',
      lat: 12.961,
      lng: 77.6387,
      capacityMeals: 250,
      currentOccupancy: 50,
      needLevel: 5,
      verified: true,
      acceptingDeliveries: true,
      contactPhone: '888',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];

  const best = suggestBestDropoff({
    ngoSpots: spots,
    pickupLat: 12.9784,
    pickupLng: 77.6408,
    platesNeeded: 100,
  });

  assert.equal(best?.id, 'ngo-2');
});

test('computeRiderBadge and Food Safety Passport expiry behave accurately', () => {
  assert.equal(computeRiderBadge(150), RiderBadge.BRONZE);
  assert.equal(computeRiderBadge(650), RiderBadge.SILVER);
  assert.equal(computeRiderBadge(1500), RiderBadge.GOLD);

  const prepared = '2026-12-18T10:00:00.000Z';
  const safeUntil = computeSafeUntilIso(prepared, 3);
  assert.equal(safeUntil, '2026-12-18T13:00:00.000Z');
  assert.equal(isBatchExpired(safeUntil, new Date('2026-12-18T12:00:00.000Z').getTime()), false);
  assert.equal(isBatchExpired(safeUntil, new Date('2026-12-18T13:01:00.000Z').getTime()), true);
});

test('scoreTakeawayParcel and recommendHighTakeawayParcels rank high-uptake portable parcels first', () => {
  const fastPortable = scoreTakeawayParcel({
    uptakeRatePct: 98,
    avgPickupMinutes: 14,
    quantityKg: 14,
    platesEstimate: 56,
    dropoffNeedLevel: 5,
    isLiveActive: true,
  });
  const slowBulky = scoreTakeawayParcel({
    uptakeRatePct: 72,
    avgPickupMinutes: 42,
    quantityKg: 80,
    platesEstimate: 220,
    dropoffNeedLevel: 3,
    isLiveActive: false,
  });
  assert.ok(fastPortable > slowBulky);

  const sampleDonations: Donation[] = [
    {
      id: 'don-take-1',
      donorId: 'u-d1',
      donorName: 'Vikram',
      donorOrg: 'Dakshin Kitchen',
      foodTitle: 'Sealed Biryani Takeaway Boxes',
      foodType: 'Restaurant Surplus',
      dietaryType: DietaryType.VEG,
      quantityKg: 14,
      platesEstimate: 56,
      preparedAt: '2026-12-18T10:00:00.000Z',
      safeUntil: '2026-12-18T13:00:00.000Z',
      pickupAddress: 'Koramangala',
      lat: 12.9352,
      lng: 77.6245,
      photoUrl: '/src/assets/images/community_lilac_shelter_meals_1797605427238.jpg',
      isEventMode: false,
      requiredRiders: 1,
      isAnonymous: false,
      isInedibleFallback: false,
      status: DonationStatus.DISPATCHING,
      currentRadiusKm: 1,
      targetNgoId: 'ngo-1',
      targetNgoName: 'Asha Kiran Orphanage',
      ngoAccepted: true,
      assignedRiderIds: [],
      assignedRiderNames: [],
      passportCode: 'ADR-TEST-1',
      safetyChecklist: null,
      dropoffPhotoUrl: null,
      rescueMinutes: null,
      createdAt: '2026-12-18T10:00:00.000Z',
    },
  ];
  const sampleNgos: NgoSpot[] = [
    {
      id: 'ngo-1',
      userId: 'u-ngo-1',
      name: 'Asha Kiran Orphanage',
      category: 'Orphanage',
      address: 'Domlur',
      lat: 12.961,
      lng: 77.6387,
      capacityMeals: 250,
      currentOccupancy: 50,
      needLevel: 5,
      verified: true,
      acceptingDeliveries: true,
      contactPhone: '888',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];

  const recs = recommendHighTakeawayParcels({
    donations: sampleDonations,
    ngoSpots: sampleNgos,
  });
  assert.equal(recs.length, 4);
  assert.ok(recs[0].parcelScore >= recs[1].parcelScore);
  assert.equal(recs[0].isLiveActive, true);
  assert.equal(recs[0].donationId, 'don-take-1');
});

test('computeAdminCommandMetrics and buildAdminCsvReport aggregate live operations data accurately', () => {
  const donations: Donation[] = [
    {
      id: 'don-1',
      donorId: 'u-d1',
      donorName: 'Meera',
      donorOrg: 'Royal Orchid',
      foodTitle: 'Wedding Pulao',
      foodType: 'Wedding Banquet',
      dietaryType: DietaryType.VEG,
      quantityKg: 40,
      platesEstimate: 160,
      preparedAt: '2026-12-18T10:00:00Z',
      safeUntil: '2026-12-18T13:00:00Z',
      pickupAddress: 'Indiranagar',
      lat: 12.9784,
      lng: 77.6408,
      photoUrl: '/src/assets/images/wedding_lilac_banquet_parcels_1797605427684.jpg',
      isEventMode: true,
      requiredRiders: 2,
      isAnonymous: false,
      isInedibleFallback: false,
      status: DonationStatus.DELIVERED,
      currentRadiusKm: 3,
      targetNgoId: 'ngo-1',
      targetNgoName: 'Seva Niketan',
      ngoAccepted: true,
      assignedRiderIds: ['r-1'],
      assignedRiderNames: ['Arjun'],
      passportCode: 'ADR-1',
      safetyChecklist: null,
      dropoffPhotoUrl: null,
      rescueMinutes: 22,
      createdAt: '2026-12-18T10:00:00Z',
    },
    {
      id: 'don-2',
      donorId: 'u-d2',
      donorName: 'Vikram',
      donorOrg: 'Dakshin Spice',
      foodTitle: 'Biryani Boxes',
      foodType: 'Restaurant Surplus',
      dietaryType: DietaryType.VEG,
      quantityKg: 14,
      platesEstimate: 56,
      preparedAt: '2026-12-18T11:00:00Z',
      safeUntil: '2026-12-18T14:00:00Z',
      pickupAddress: 'Koramangala',
      lat: 12.9352,
      lng: 77.6245,
      photoUrl: '/src/assets/images/feature_lilac_takeaway_boxes_1797606085547.jpg',
      isEventMode: false,
      requiredRiders: 1,
      isAnonymous: false,
      isInedibleFallback: false,
      status: DonationStatus.DISPATCHING,
      currentRadiusKm: 1,
      targetNgoId: 'ngo-1',
      targetNgoName: 'Seva Niketan',
      ngoAccepted: true,
      assignedRiderIds: [],
      assignedRiderNames: [],
      passportCode: 'ADR-2',
      safetyChecklist: null,
      dropoffPhotoUrl: null,
      rescueMinutes: null,
      createdAt: '2026-12-18T11:00:00Z',
    },
  ];
  const offers: DispatchOffer[] = [
    {
      id: 'off-1',
      donationId: 'don-1',
      riderId: 'r-1',
      riderName: 'Arjun',
      batchLabel: 'Batch 1',
      allocatedKg: 20,
      radiusTierKm: 1,
      rankIndex: 0,
      matchScore: 92,
      distanceKm: 0.4,
      status: DispatchOfferStatus.ACCEPTED,
      expiresAt: '2026-12-18T10:05:00Z',
      createdAt: '2026-12-18T10:00:00Z',
    },
    {
      id: 'off-2',
      donationId: 'don-2',
      riderId: 'r-2',
      riderName: 'Priya',
      batchLabel: 'Batch 1',
      allocatedKg: 14,
      radiusTierKm: 1,
      rankIndex: 0,
      matchScore: 88,
      distanceKm: 1.2,
      status: DispatchOfferStatus.PENDING,
      expiresAt: '2026-12-18T11:05:00Z',
      createdAt: '2026-12-18T11:00:00Z',
    },
  ];
  const ngoSpots: NgoSpot[] = [
    {
      id: 'ngo-1',
      userId: 'u-ngo-1',
      name: 'Seva Niketan',
      category: 'Shelter',
      address: 'Domlur',
      lat: 12.961,
      lng: 77.6387,
      capacityMeals: 200,
      currentOccupancy: 120,
      needLevel: 4,
      verified: true,
      acceptingDeliveries: true,
      contactPhone: '999',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];
  const qualityQueries: FoodQualityQuery[] = [
    {
      id: 'qq-1',
      donationId: 'don-2',
      riderId: 'r-2',
      riderName: 'Priya',
      gapCategory: 'Allergens & Ingredients',
      question: 'Any nuts used?',
      donorReply: null,
      status: 'open',
      createdAt: '2026-12-18T11:02:00Z',
      answeredAt: null,
    },
  ];
  const users: UserAccount[] = [
    makeRider({ id: 'r-pending', approvalStatus: ApprovalStatus.PENDING }),
  ];

  const metrics = computeAdminCommandMetrics({
    donations,
    offers,
    ngoSpots,
    qualityQueries,
    users,
    totalKgSaved: 100,
  });

  assert.equal(metrics.rescueCompletionPct, 50);
  assert.equal(metrics.offerAcceptancePct, 50);
  assert.equal(metrics.openQualityGapsCount, 1);
  assert.equal(metrics.resolvedQualityGapsCount, 0);
  assert.equal(metrics.shelterUtilizationPct, 60);
  assert.equal(metrics.co2AvoidedKg, 250);
  assert.equal(metrics.activeUrgentBatchesCount, 1);
  assert.equal(metrics.pendingApprovalsCount, 1);

  const csv = buildAdminCsvReport(donations);
  assert.ok(csv.includes('ADR-1'));
  assert.ok(csv.includes('Wedding Pulao'));
});

