import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import {
  db,
  getAllChatMessages,
  getAllCompostPartners,
  getAllDonations,
  getAllImpactWall,
  getAllNgoSpots,
  getAllOffers,
  getAllQualityQueries,
  getAllUsers,
  getChatMessageById,
  getDemoUserByRole,
  getDonationById,
  getPlatformStats,
  getQualityQueryById,
  getUserAuthRowByEmail,
  getUserById,
  hashPassword,
  initDatabase,
  STATIC_TESTIMONIALS,
  verifyPassword,
} from './server/db';
import {
  calculateRiderSplitForBulk,
  computeSafeUntilIso,
  findRankedRidersInExpandingRadius,
  isBatchExpired,
  minutesUntilExpiry,
  PLATES_PER_KG,
  recommendHighTakeawayParcels,
  suggestBestDropoff,
  suggestCompostPartner,
} from './src/shared/matching';
import {
  AppBootstrapPayload,
  ApprovalStatus,
  DietaryType,
  DispatchOfferStatus,
  DonationStatus,
  NgoSpot,
  QualityGapCategory,
  SafetyChecklistResult,
  UserAccount,
  UserRole,
} from './src/shared/types';

initDatabase();

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface SessionTokenPayload {
  userId: string;
  role: UserRole;
  exp: number;
}

function signSessionToken(user: UserAccount): string {
  const payload: SessionTokenPayload = {
    userId: user.id,
    role: user.role,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionTokenPayload;
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authUser?: UserAccount;
}

function requireAuth(roles?: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session' });
      return;
    }
    const user = getUserById(payload.userId);
    if (!user) {
      res.status(401).json({ error: 'User not found' });
      return;
    }
    if (roles && !roles.includes(user.role)) {
      res.status(403).json({ error: 'Insufficient role permissions' });
      return;
    }
    req.authUser = user;
    next();
  };
}

function buildBootstrapPayload(): AppBootstrapPayload {
  const users = getAllUsers();
  const donations = getAllDonations();
  const ngoSpots = getAllNgoSpots();
  return {
    stats: getPlatformStats(),
    donations,
    offers: getAllOffers(),
    ngoSpots,
    riders: users.filter((u) => u.role === UserRole.RIDER),
    users,
    impactWall: getAllImpactWall(),
    compostPartners: getAllCompostPartners(),
    testimonials: STATIC_TESTIMONIALS,
    qualityQueries: getAllQualityQueries(),
    chatMessages: getAllChatMessages(),
    takeawayRecommendations: recommendHighTakeawayParcels({ donations, ngoSpots }),
  };
}

function createNextDispatchOffersForDonation(donationId: string, io: SocketIOServer): void {
  const donation = getDonationById(donationId);
  if (!donation || donation.status !== DonationStatus.DISPATCHING) return;

  const previousOffers = getAllOffers().filter((o) => o.donationId === donationId);
  const triedRiderIds = previousOffers.map((o) => o.riderId);
  const pendingCount = previousOffers.filter((o) => o.status === DispatchOfferStatus.PENDING).length;
  const acceptedCount = donation.assignedRiderIds.length;
  const slotsRemaining = Math.max(0, donation.requiredRiders - acceptedCount - pendingCount);

  if (slotsRemaining === 0) return;

  const ngoSpots = getAllNgoSpots();
  const targetSpot = ngoSpots.find((s) => s.id === donation.targetNgoId);
  const needLevel = targetSpot?.needLevel ?? 4;

  const { candidates, selectedRadiusKm } = findRankedRidersInExpandingRadius({
    riders: getAllUsers(),
    pickupLat: donation.lat,
    pickupLng: donation.lng,
    quantityKg: donation.quantityKg,
    minutesLeftToExpiry: minutesUntilExpiry(donation.safeUntil),
    dropoffNeedLevel: needLevel,
    excludeRiderIds: [...triedRiderIds, ...donation.assignedRiderIds],
  });

  db.prepare('UPDATE donations SET current_radius_km = ? WHERE id = ?').run(selectedRadiusKm, donationId);

  if (candidates.length === 0) {
    io.emit('state:sync', buildBootstrapPayload());
    return;
  }

  const { batchWeightsKg } = calculateRiderSplitForBulk(donation.quantityKg, donation.isEventMode, 30);
  const insertOffer = db.prepare(`
    INSERT INTO dispatch_offers (
      id, donation_id, rider_id, rider_name, batch_label, allocated_kg,
      radius_tier_km, rank_index, match_score, distance_km, status, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = Date.now();
  const expiresAt = new Date(now + 60_000).toISOString();
  const createdAt = new Date(now).toISOString();

  for (let i = 0; i < Math.min(slotsRemaining, candidates.length); i++) {
    const candidate = candidates[i];
    const batchIdx = acceptedCount + pendingCount + i;
    const allocatedKg = batchWeightsKg[batchIdx] ?? Math.round(donation.quantityKg / donation.requiredRiders);
    const offerId = `off-${crypto.randomUUID().slice(0, 8)}`;

    insertOffer.run(
      offerId,
      donation.id,
      candidate.rider.id,
      candidate.rider.name,
      `Batch ${batchIdx + 1} of ${donation.requiredRiders}`,
      allocatedKg,
      candidate.breakdown.radiusTierKm,
      previousOffers.length + i,
      candidate.breakdown.totalScore,
      candidate.breakdown.distanceKm,
      DispatchOfferStatus.PENDING,
      expiresAt,
      createdAt
    );

    io.emit('dispatch:offer', {
      offerId,
      donationId: donation.id,
      riderId: candidate.rider.id,
      riderName: candidate.rider.name,
      radiusTierKm: candidate.breakdown.radiusTierKm,
      matchScore: candidate.breakdown.totalScore,
    });
  }

  io.emit('state:sync', buildBootstrapPayload());
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  const server = http.createServer(app);
  const allowedOrigins = process.env.APP_URL
    ? [process.env.APP_URL.replace(/\/$/, '')]
    : [];
  const io = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => {
        // Allow same-origin requests (no Origin header) and configured APP_URL
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin.replace(/\/$/, ''))) return callback(null, true);
        if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: false,
    },
  });

  io.on('connection', (socket) => {
    try {
      socket.emit('state:sync', buildBootstrapPayload());
    } catch (err) {
      console.error('Failed to send initial state:sync over socket:', err);
      socket.emit('state:error', { error: 'Could not load live data from database.' });
    }
  });

  // Periodically cascade timed-out 60s rider offers and expire 3h+ stale batches
  setInterval(() => {
    try {
      const nowIso = new Date().toISOString();
      const nowMs = Date.now();

      const expiredOffers = db
        .prepare("SELECT id, donation_id FROM dispatch_offers WHERE status = 'pending' AND expires_at <= ?")
        .all(nowIso) as Array<{ id: string; donation_id: string }>;

      if (expiredOffers.length > 0) {
        const markTimeout = db.prepare("UPDATE dispatch_offers SET status = 'timed_out' WHERE id = ?");
        const touchedDonations = new Set<string>();
        for (const off of expiredOffers) {
          markTimeout.run(off.id);
          touchedDonations.add(off.donation_id);
        }
        for (const donId of touchedDonations) {
          createNextDispatchOffersForDonation(donId, io);
        }
      }

      const activeDonations = getAllDonations().filter(
        (d) => d.status === DonationStatus.DISPATCHING && isBatchExpired(d.safeUntil, nowMs)
      );
      if (activeDonations.length > 0) {
        const expireStmt = db.prepare("UPDATE donations SET status = 'expired' WHERE id = ?");
        const cancelOffers = db.prepare("UPDATE dispatch_offers SET status = 'cancelled' WHERE donation_id = ? AND status = 'pending'");
        for (const d of activeDonations) {
          expireStmt.run(d.id);
          cancelOffers.run(d.id);
        }
        io.emit('state:sync', buildBootstrapPayload());
      }
    } catch (err) {
      console.error('Background dispatch ticker error:', err);
    }
  }, 5000);

  // Health check endpoint to confirm server and SQLite connectivity
  app.get('/api/health', (_req, res) => {
    try {
      db.prepare('SELECT 1 AS ok').get();
      res.json({
        status: 'ok',
        database: 'connected',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Health check DB failure:', err);
      res.status(503).json({ status: 'error', database: 'unavailable' });
    }
  });

  // Public bootstrap endpoint
  app.get('/api/bootstrap', (_req, res) => {
    try {
      res.json(buildBootstrapPayload());
    } catch (err) {
      console.error('Failed to build /api/bootstrap payload:', err);
      res.status(500).json({ error: 'Database temporarily unavailable. Please try again.' });
    }
  });

  // Auth routes
  app.post('/api/auth/demo-login', (req, res) => {
    const role = req.body?.role as UserRole;
    if (!Object.values(UserRole).includes(role)) {
      res.status(400).json({ error: 'Invalid role selected' });
      return;
    }
    const user = getDemoUserByRole(role);
    if (!user) {
      res.status(404).json({ error: 'Demo account unavailable' });
      return;
    }
    const token = signSessionToken(user);
    res.json({ token, user });
  });

  app.post('/api/auth/demo-rider/:id', (req, res) => {
    const rider = getUserById(String(req.params.id));
    if (!rider || rider.role !== UserRole.RIDER) {
      res.status(404).json({ error: 'Rider not found' });
      return;
    }
    const token = signSessionToken(rider);
    res.json({ token, user: rider });
  });

  app.post('/api/donations/:id/redispatch', requireAuth([UserRole.DONOR, UserRole.RIDER, UserRole.ADMIN]), (req, res) => {
    const donationId = String(req.params.id);
    const donation = getDonationById(donationId);
    if (!donation) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }
    db.prepare("DELETE FROM dispatch_offers WHERE donation_id = ? AND status IN ('timed_out', 'declined')").run(donationId);
    createNextDispatchOffersForDonation(donationId, io);
    res.json({ donation: getDonationById(donationId) });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim();
    const password = String(req.body?.password ?? '');
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }
    const found = getUserAuthRowByEmail(email);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    const token = signSessionToken(found.user);
    res.json({ token, user: found.user });
  });

  app.post('/api/auth/register', (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim();
    const password = String(req.body?.password ?? '');
    const role = req.body?.role as UserRole;
    const phone = String(req.body?.phone ?? '+91 98000 00000').trim();
    const organization = String(req.body?.organization ?? name).trim();
    const address = String(req.body?.address ?? 'Indiranagar, Bengaluru').trim();
    const lat = Number(req.body?.lat ?? 12.9784);
    const lng = Number(req.body?.lng ?? 77.6408);

    if (!name || !email || password.length < 6 || !Object.values(UserRole).includes(role) || role === UserRole.ADMIN) {
      res.status(400).json({ error: 'Valid name, email, role, and 6+ character password are required' });
      return;
    }
    if (getUserAuthRowByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const id = `u-${crypto.randomUUID().slice(0, 8)}`;
    const passHash = hashPassword(password);
    const createdAt = new Date().toISOString();
    const approval = role === UserRole.NGO ? ApprovalStatus.APPROVED : ApprovalStatus.APPROVED;

    db.prepare(`
      INSERT INTO users (
        id, name, email, password_hash, role, phone, organization, address,
        lat, lng, approval_status, is_online, capacity_kg, vehicle_type,
        points, earnings_inr, deliveries_count, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?)
    `).run(
      id,
      name,
      email,
      passHash,
      role,
      phone,
      organization,
      address,
      lat,
      lng,
      approval,
      role === UserRole.RIDER ? 1 : 0,
      role === UserRole.RIDER ? Number(req.body?.capacityKg ?? 30) : 0,
      role === UserRole.RIDER ? String(req.body?.vehicleType ?? 'Two-Wheeler') : role,
      createdAt
    );

    const createdUser = getUserById(id)!;
    const token = signSessionToken(createdUser);
    io.emit('state:sync', buildBootstrapPayload());
    res.status(201).json({ token, user: createdUser });
  });

  // Donor creates surplus donation (standard or Wedding / Event Mode, or Zero-Waste fallback)
  app.post('/api/donations', requireAuth([UserRole.DONOR, UserRole.ADMIN]), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const foodTitle = String(req.body?.foodTitle ?? '').trim();
    const foodType = String(req.body?.foodType ?? 'Cooked Meals').trim();
    const dietaryType = (req.body?.dietaryType as DietaryType) || DietaryType.VEG;
    const quantityKg = Number(req.body?.quantityKg ?? 0);
    const pickupAddress = String(req.body?.pickupAddress ?? user.address).trim();
    const lat = Number(req.body?.lat ?? user.lat);
    const lng = Number(req.body?.lng ?? user.lng);
    const preparedAt = String(req.body?.preparedAt || new Date().toISOString());
    const safeHours = Number(req.body?.safeHours ?? 3);
    const isEventMode = Boolean(req.body?.isEventMode);
    const eventDate = req.body?.eventDate ? String(req.body.eventDate) : null;
    const eventEndTime = req.body?.eventEndTime ? String(req.body.eventEndTime) : null;
    const isAnonymous = Boolean(req.body?.isAnonymous);
    const isInedibleFallback = Boolean(req.body?.isInedibleFallback);
    const photoUrl = String(
      req.body?.photoUrl || '/src/assets/images/wedding_banquet_surplus_1797603348111.jpg'
    );

    if (!foodTitle || !pickupAddress || !Number.isFinite(quantityKg) || quantityKg <= 0) {
      res.status(400).json({ error: 'Food title, valid quantity (kg), and pickup address are required' });
      return;
    }

    const platesEstimate = isInedibleFallback ? 0 : Math.round(quantityKg * PLATES_PER_KG);
    const safeUntil = computeSafeUntilIso(preparedAt, Math.max(1, Math.min(6, safeHours)));
    const { requiredRiders } = calculateRiderSplitForBulk(quantityKg, isEventMode, 30);
    const id = `don-${crypto.randomUUID().slice(0, 6)}`;
    const passportCode = `ADR-${id.toUpperCase()}`;
    const createdAt = new Date().toISOString();

    if (isInedibleFallback) {
      const nearestCompost = suggestCompostPartner(getAllCompostPartners(), lat, lng);
      db.prepare(`
        INSERT INTO donations (
          id, donor_id, donor_name, donor_org, food_title, food_type, dietary_type,
          quantity_kg, plates_estimate, prepared_at, safe_until, pickup_address, lat, lng,
          photo_url, is_event_mode, event_date, event_end_time, required_riders, is_anonymous,
          is_inedible_fallback, compost_partner_name, status, current_radius_km,
          target_ngo_id, target_ngo_name, ngo_accepted, assigned_rider_ids_json,
          assigned_rider_names_json, passport_code, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, user.id, user.name, user.organization, foodTitle, foodType, dietaryType,
        quantityKg, 0, preparedAt, safeUntil, pickupAddress, lat, lng,
        photoUrl, 0, null, null, 1, isAnonymous ? 1 : 0,
        1, nearestCompost?.name ?? 'GreenEarth Urban Compost Hub', DonationStatus.COMPOST_ROUTED, 1,
        null, null, 0, '[]', '[]', passportCode, createdAt
      );
      io.emit('state:sync', buildBootstrapPayload());
      res.status(201).json({ donation: getDonationById(id) });
      return;
    }

    const bestDropoff = suggestBestDropoff({
      ngoSpots: getAllNgoSpots(),
      pickupLat: lat,
      pickupLng: lng,
      platesNeeded: platesEstimate,
    });

    db.prepare(`
      INSERT INTO donations (
        id, donor_id, donor_name, donor_org, food_title, food_type, dietary_type,
        quantity_kg, plates_estimate, prepared_at, safe_until, pickup_address, lat, lng,
        photo_url, is_event_mode, event_date, event_end_time, required_riders, is_anonymous,
        is_inedible_fallback, compost_partner_name, status, current_radius_km,
        target_ngo_id, target_ngo_name, ngo_accepted, assigned_rider_ids_json,
        assigned_rider_names_json, passport_code, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, user.id, user.name, user.organization, foodTitle, foodType, dietaryType,
      quantityKg, platesEstimate, preparedAt, safeUntil, pickupAddress, lat, lng,
      photoUrl, isEventMode ? 1 : 0, eventDate, eventEndTime, requiredRiders, isAnonymous ? 1 : 0,
      0, null, DonationStatus.DISPATCHING, 1,
      bestDropoff?.id ?? null, bestDropoff?.name ?? null, 1, '[]', '[]', passportCode, createdAt
    );

    createNextDispatchOffersForDonation(id, io);
    res.status(201).json({ donation: getDonationById(id) });
  });

  // Zero-waste fallback conversion for an existing active donation
  app.post('/api/donations/:id/compost-fallback', requireAuth([UserRole.DONOR, UserRole.RIDER, UserRole.ADMIN]), (req: AuthedRequest, res) => {
    const donation = getDonationById(String(req.params.id));
    if (!donation) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }
    const partner = suggestCompostPartner(getAllCompostPartners(), donation.lat, donation.lng);
    db.prepare(`
      UPDATE donations
      SET status = 'compost_routed', is_inedible_fallback = 1, compost_partner_name = ?, plates_estimate = 0
      WHERE id = ?
    `).run(partner?.name ?? 'GreenEarth Urban Compost Hub', donation.id);
    db.prepare("UPDATE dispatch_offers SET status = 'cancelled' WHERE donation_id = ? AND status = 'pending'").run(donation.id);

    io.emit('state:sync', buildBootstrapPayload());
    res.json({ donation: getDonationById(donation.id) });
  });

  // Rider toggles online/offline status
  app.post('/api/rider/toggle-online', requireAuth([UserRole.RIDER, UserRole.ADMIN]), (req: AuthedRequest, res) => {
    const targetRiderId = req.authUser!.role === UserRole.ADMIN && req.body?.riderId ? String(req.body.riderId) : req.authUser!.id;
    const isOnline = Boolean(req.body?.isOnline);
    db.prepare('UPDATE users SET is_online = ? WHERE id = ?').run(isOnline ? 1 : 0, targetRiderId);
    io.emit('state:sync', buildBootstrapPayload());
    res.json({ user: getUserById(targetRiderId) });
  });

  // Rider accepts or declines a dispatch offer (with automatic cascade on decline)
  app.post('/api/offers/:id/respond', requireAuth([UserRole.RIDER, UserRole.ADMIN]), (req: AuthedRequest, res) => {
    const offerId = String(req.params.id);
    const action = req.body?.action as 'accept' | 'decline';
    const row = db.prepare('SELECT * FROM dispatch_offers WHERE id = ?').get(offerId) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Dispatch offer not found' });
      return;
    }
    const riderId = String(row.rider_id);
    if (req.authUser!.role !== UserRole.ADMIN && req.authUser!.id !== riderId) {
      res.status(403).json({ error: 'You can only respond to your own dispatch offers' });
      return;
    }

    const donationId = String(row.donation_id);
    const donation = getDonationById(donationId);
    if (!donation) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }

    if (action === 'decline') {
      db.prepare("UPDATE dispatch_offers SET status = 'declined' WHERE id = ?").run(offerId);
      createNextDispatchOffersForDonation(donationId, io);
      res.json({ status: 'declined', cascaded: true });
      return;
    }

    db.prepare("UPDATE dispatch_offers SET status = 'accepted' WHERE id = ?").run(offerId);
    const rider = getUserById(riderId);
    const nextIds = Array.from(new Set([...donation.assignedRiderIds, riderId]));
    const nextNames = Array.from(new Set([...donation.assignedRiderNames, rider?.name ?? String(row.rider_name)]));
    const nextStatus =
      nextIds.length >= donation.requiredRiders ? DonationStatus.ACCEPTED : DonationStatus.DISPATCHING;

    db.prepare(`
      UPDATE donations
      SET assigned_rider_ids_json = ?, assigned_rider_names_json = ?, status = ?
      WHERE id = ?
    `).run(JSON.stringify(nextIds), JSON.stringify(nextNames), nextStatus, donationId);

    if (nextStatus === DonationStatus.DISPATCHING) {
      createNextDispatchOffersForDonation(donationId, io);
    } else {
      io.emit('state:sync', buildBootstrapPayload());
    }

    res.json({ donation: getDonationById(donationId) });
  });

  // Rider triggers a manual demo cascade simulation for an active offer (useful for 60s timeout demo)
  app.post('/api/offers/:id/simulate-timeout', requireAuth([UserRole.RIDER, UserRole.DONOR, UserRole.ADMIN]), (req, res) => {
    const offerId = String(req.params.id);
    const row = db.prepare('SELECT donation_id FROM dispatch_offers WHERE id = ?').get(offerId) as { donation_id: string } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Offer not found' });
      return;
    }
    db.prepare("UPDATE dispatch_offers SET status = 'timed_out' WHERE id = ?").run(offerId);
    createNextDispatchOffersForDonation(row.donation_id, io);
    res.json({ cascaded: true });
  });

  // Rider confirms food safety checklist and marks batch as picked up
  app.post('/api/donations/:id/pickup', requireAuth([UserRole.RIDER, UserRole.ADMIN]), (req: AuthedRequest, res) => {
    const donation = getDonationById(String(req.params.id));
    if (!donation) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }
    const checklist: SafetyChecklistResult = {
      temperatureOk: Boolean(req.body?.temperatureOk),
      packagingSealed: Boolean(req.body?.packagingSealed),
      smellFresh: Boolean(req.body?.smellFresh),
      withinTimeWindow: Boolean(req.body?.withinTimeWindow),
      checkedAt: new Date().toISOString(),
      notes: req.body?.notes ? String(req.body.notes) : undefined,
    };

    if (!checklist.temperatureOk || !checklist.packagingSealed || !checklist.smellFresh || !checklist.withinTimeWindow) {
      res.status(400).json({ error: 'All 4 Food Safety Checklist checks must pass before pickup (or route to Zero-Waste Compost)' });
      return;
    }

    db.prepare(`
      UPDATE donations
      SET status = 'picked_up', safety_checklist_json = ?
      WHERE id = ?
    `).run(JSON.stringify(checklist), donation.id);

    io.emit('state:sync', buildBootstrapPayload());
    res.json({ donation: getDonationById(donation.id) });
  });

  // Rider confirms drop-off with distribution proof photo, awarding points & earnings
  app.post('/api/donations/:id/deliver', requireAuth([UserRole.RIDER, UserRole.ADMIN]), (req: AuthedRequest, res) => {
    const donation = getDonationById(String(req.params.id));
    if (!donation) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }

    const dropoffPhotoUrl = String(
      req.body?.dropoffPhotoUrl || '/src/assets/images/community_shelter_meals_1797603350464.jpg'
    );
    const createdMs = new Date(donation.createdAt).getTime();
    const rescueMinutes = Math.max(12, Math.min(55, Math.round((Date.now() - createdMs) / 60_000) || 21));

    db.prepare(`
      UPDATE donations
      SET status = 'delivered', dropoff_photo_url = ?, rescue_minutes = ?
      WHERE id = ?
    `).run(dropoffPhotoUrl, rescueMinutes, donation.id);

    // Reward all assigned riders (or acting rider)
    const riderIds = donation.assignedRiderIds.length > 0 ? donation.assignedRiderIds : [req.authUser!.id];
    const pointsPerRider = Math.round(50 + donation.quantityKg * 2);
    const payPerRider = Math.round(60 + (donation.quantityKg / riderIds.length) * 4);

    const rewardStmt = db.prepare(`
      UPDATE users
      SET points = points + ?, earnings_inr = earnings_inr + ?, deliveries_count = deliveries_count + 1
      WHERE id = ?
    `);
    for (const rid of riderIds) {
      rewardStmt.run(pointsPerRider, payPerRider, rid);
    }

    // Update NGO occupancy
    if (donation.targetNgoId) {
      db.prepare(`
        UPDATE ngo_spots
        SET current_occupancy = MIN(capacity_meals, current_occupancy + ?)
        WHERE id = ?
      `).run(donation.platesEstimate, donation.targetNgoId);
    }

    // Append to Public Impact Wall
    const displayDonor = donation.isAnonymous ? 'Anonymous Kindness Donor' : donation.donorOrg;
    const riderLabel = donation.assignedRiderNames.join(' & ') || req.authUser!.name;
    db.prepare(`
      INSERT INTO impact_wall (
        id, donation_id, display_donor, food_summary, meals_rescued, kg_saved, ngo_name, rider_name, delivered_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `wall-${crypto.randomUUID().slice(0, 8)}`,
      donation.id,
      displayDonor,
      donation.foodTitle,
      donation.platesEstimate,
      donation.quantityKg,
      donation.targetNgoName ?? 'Community Hunger Spot',
      riderLabel,
      new Date().toISOString()
    );

    io.emit('state:sync', buildBootstrapPayload());
    res.json({ donation: getDonationById(donation.id), pointsAwarded: pointsPerRider, earningsAwarded: payPerRider });
  });

  // NGO registers a new shelter / orphanage / old-age home
  app.post('/api/ngo/spots', requireAuth([UserRole.NGO, UserRole.ADMIN]), (req: AuthedRequest, res) => {
    const name = String(req.body?.name ?? '').trim();
    const category = (req.body?.category as NgoSpot['category']) || 'Shelter';
    const address = String(req.body?.address ?? '').trim();
    const lat = Number(req.body?.lat ?? 12.956);
    const lng = Number(req.body?.lng ?? 77.61);
    const capacityMeals = Number(req.body?.capacityMeals ?? 150);
    const currentOccupancy = Number(req.body?.currentOccupancy ?? 80);
    const needLevel = Math.max(1, Math.min(5, Number(req.body?.needLevel ?? 4)));
    const contactPhone = String(req.body?.contactPhone ?? req.authUser!.phone).trim();

    if (!name || !address || capacityMeals <= 0) {
      res.status(400).json({ error: 'Organization name, address, and meal capacity are required' });
      return;
    }

    const id = `ngo-${crypto.randomUUID().slice(0, 6)}`;
    db.prepare(`
      INSERT INTO ngo_spots (
        id, user_id, name, category, address, lat, lng,
        capacity_meals, current_occupancy, need_level, verified, accepting_deliveries, contact_phone, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
    `).run(
      id,
      req.authUser!.id,
      name,
      category,
      address,
      lat,
      lng,
      capacityMeals,
      Math.min(capacityMeals, Math.max(0, currentOccupancy)),
      needLevel,
      contactPhone,
      new Date().toISOString()
    );

    io.emit('state:sync', buildBootstrapPayload());
    res.status(201).json({ spots: getAllNgoSpots() });
  });

  // NGO updates need level or accepts/rejects incoming delivery
  app.post('/api/ngo/donations/:id/respond', requireAuth([UserRole.NGO, UserRole.ADMIN]), (req, res) => {
    const donation = getDonationById(String(req.params.id));
    if (!donation) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }
    const accept = Boolean(req.body?.accept);
    if (accept) {
      db.prepare('UPDATE donations SET ngo_accepted = 1 WHERE id = ?').run(donation.id);
    } else {
      const nextBest = suggestBestDropoff({
        ngoSpots: getAllNgoSpots(),
        pickupLat: donation.lat,
        pickupLng: donation.lng,
        platesNeeded: donation.platesEstimate,
        excludeNgoIds: donation.targetNgoId ? [donation.targetNgoId] : [],
      });
      if (nextBest) {
        db.prepare('UPDATE donations SET target_ngo_id = ?, target_ngo_name = ?, ngo_accepted = 1 WHERE id = ?').run(
          nextBest.id,
          nextBest.name,
          donation.id
        );
      } else {
        db.prepare('UPDATE donations SET ngo_accepted = 0 WHERE id = ?').run(donation.id);
      }
    }
    io.emit('state:sync', buildBootstrapPayload());
    res.json({ donation: getDonationById(donation.id) });
  });

  app.patch('/api/ngo/spots/:id', requireAuth([UserRole.NGO, UserRole.ADMIN]), (req, res) => {
    const spotId = String(req.params.id);
    const needLevel = Math.max(1, Math.min(5, Number(req.body?.needLevel ?? 4)));
    const accepting = Boolean(req.body?.acceptingDeliveries ?? true);
    db.prepare('UPDATE ngo_spots SET need_level = ?, accepting_deliveries = ? WHERE id = ?').run(
      needLevel,
      accepting ? 1 : 0,
      spotId
    );
    io.emit('state:sync', buildBootstrapPayload());
    res.json({ spots: getAllNgoSpots() });
  });

  // Rider asks for missing food quality information (info gap)
  app.post('/api/donations/:id/quality-queries', requireAuth([UserRole.RIDER, UserRole.ADMIN]), (req: AuthedRequest, res) => {
    const donation = getDonationById(String(req.params.id));
    if (!donation) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }
    const allowedCategories: QualityGapCategory[] = [
      'Cooking Time & Temp',
      'Allergens & Ingredients',
      'Spice Level (Kids/Elders)',
      'Storage & Packaging',
      'Other Hygiene Info',
    ];
    const gapCategory = allowedCategories.includes(req.body?.gapCategory)
      ? (req.body.gapCategory as QualityGapCategory)
      : 'Other Hygiene Info';
    const question = String(req.body?.question ?? '').trim();
    if (question.length < 5) {
      res.status(400).json({ error: 'Please enter a clear food quality question (at least 5 characters)' });
      return;
    }

    const id = `qq-${crypto.randomUUID().slice(0, 8)}`;
    const createdAt = new Date().toISOString();
    db.prepare(`
      INSERT INTO quality_queries (
        id, donation_id, rider_id, rider_name, gap_category, question, donor_reply, status, created_at, answered_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'open', ?, NULL)
    `).run(id, donation.id, req.authUser!.id, req.authUser!.name, gapCategory, question, createdAt);

    io.emit('state:sync', buildBootstrapPayload());
    res.status(201).json({ query: getQualityQueryById(id) });
  });

  // Donor replies to a rider's food quality info gap question
  app.post('/api/quality-queries/:id/reply', requireAuth([UserRole.DONOR, UserRole.ADMIN]), (req, res) => {
    const query = getQualityQueryById(String(req.params.id));
    if (!query) {
      res.status(404).json({ error: 'Quality query not found' });
      return;
    }
    const reply = String(req.body?.reply ?? '').trim();
    if (reply.length < 2) {
      res.status(400).json({ error: 'Please enter a reply to resolve this food quality gap' });
      return;
    }

    db.prepare(`
      UPDATE quality_queries
      SET donor_reply = ?, status = 'answered', answered_at = ?
      WHERE id = ?
    `).run(reply, new Date().toISOString(), query.id);

    io.emit('state:sync', buildBootstrapPayload());
    res.json({ query: getQualityQueryById(query.id) });
  });

  // Real-time chat between Donor and Delivery Rider on a donation batch
  app.post('/api/donations/:id/chat', requireAuth([UserRole.DONOR, UserRole.RIDER, UserRole.ADMIN]), (req: AuthedRequest, res) => {
    const donation = getDonationById(String(req.params.id));
    if (!donation) {
      res.status(404).json({ error: 'Donation not found' });
      return;
    }
    const message = String(req.body?.message ?? '').trim();
    if (!message || message.length > 500) {
      res.status(400).json({ error: 'Message must be between 1 and 500 characters' });
      return;
    }

    const id = `msg-${crypto.randomUUID().slice(0, 8)}`;
    const createdAt = new Date().toISOString();
    db.prepare(`
      INSERT INTO chat_messages (id, donation_id, sender_id, sender_name, sender_role, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, donation.id, req.authUser!.id, req.authUser!.name, req.authUser!.role, message, createdAt);

    io.emit('state:sync', buildBootstrapPayload());
    res.status(201).json({ message: getChatMessageById(id) });
  });

  // Admin approves or suspends donors & riders
  app.post('/api/admin/users/:id/approval', requireAuth([UserRole.ADMIN]), (req, res) => {
    const userId = String(req.params.id);
    const status = req.body?.status as ApprovalStatus;
    if (!Object.values(ApprovalStatus).includes(status)) {
      res.status(400).json({ error: 'Invalid approval status' });
      return;
    }
    db.prepare('UPDATE users SET approval_status = ? WHERE id = ?').run(status, userId);
    io.emit('state:sync', buildBootstrapPayload());
    res.json({ user: getUserById(userId) });
  });

  // Always return structured JSON for unmatched /api/* endpoints instead of index.html
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Express JSON error handler for malformed payloads or unexpected route errors
  app.use((err: Error & { status?: number; type?: string }, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    if (err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body' });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(err.status || 500).json({ error: 'Server error while handling your request. Please try again.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`AnnaDaan Rush server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AnnaDaan Rush server:', err);
  process.exit(1);
});
