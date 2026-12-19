import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { computeRiderBadge, computeSafeUntilIso, PLATES_PER_KG } from '../src/shared/matching';
import {
  ApprovalStatus,
  ChatMessage,
  CompostPartner,
  DietaryType,
  DispatchOffer,
  DispatchOfferStatus,
  Donation,
  DonationStatus,
  FoodQualityQuery,
  ImpactWallEntry,
  LivePlatformStats,
  NgoSpot,
  QualityGapCategory,
  SafetyChecklistResult,
  TestimonialItem,
  UserAccount,
  UserRole,
} from '../src/shared/types';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(MODULE_DIR, '..');
const DATA_DIR = path.join(PROJECT_ROOT, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'annadaan.db');
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function initDatabase(): void {
  const schemaCandidate = path.join(PROJECT_ROOT, 'db', 'schema.sql');
  const schemaPath = fs.existsSync(schemaCandidate)
    ? schemaCandidate
    : path.resolve(process.cwd(), 'db/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);
  seedDatabaseIfEmpty();
  migrateLegacyImagesToLilac();
  migrateSimpleFoodTitles();
  seedQualityQueriesIfEmpty();
  seedChatMessagesIfEmpty();
}

function migrateSimpleFoodTitles(): void {
  const titleUpdates: Array<[string, string]> = [
    ['don-fc19db', 'Veg Pulao & Paneer'],
    ['don-d01f66', 'Idli & Sambar'],
    ['don-5cdd57', 'Chapati & Veg Curry'],
    ['don-101', 'Veg Biryani & Dal'],
    ['don-102', 'Curd Rice & Sambar'],
    ['don-103', 'Paneer Curry & Rice'],
    ['don-104', 'Rice & Veg Scraps'],
  ];
  const updateDonationTitle = db.prepare('UPDATE donations SET food_title = ? WHERE id = ?');
  const updateWallSummary = db.prepare('UPDATE impact_wall SET food_summary = ? WHERE donation_id = ?');
  for (const [id, title] of titleUpdates) {
    updateDonationTitle.run(title, id);
    updateWallSummary.run(title, id);
  }
  // Simplify any remaining identical legacy titles across all tables
  db.prepare(
    "UPDATE donations SET food_title = 'Veg Pulao & Paneer' WHERE food_title = 'Royal Wedding Reception Veg Pulao & Paneer Trays'"
  ).run();
  db.prepare(
    "UPDATE impact_wall SET food_summary = 'Veg Pulao & Paneer' WHERE food_summary = 'Royal Wedding Reception Veg Pulao & Paneer Trays'"
  ).run();
  db.prepare(
    "UPDATE impact_wall SET display_donor = 'Anonymous Donor' WHERE display_donor = 'Anonymous Kindness Donor'"
  ).run();
  db.prepare(
    "UPDATE quality_queries SET question = 'Does the Paneer Curry have nuts? The kids home needs to check.' WHERE id = 'qq-103-1' AND question LIKE '%Paneer Butter Masala%'"
  ).run();
  db.prepare(
    "UPDATE chat_messages SET message = 'Hi rider, please come to the back gate. Boxes are packed and ready.' WHERE id = 'msg-103-1' AND message LIKE '%service entrance%'"
  ).run();
  db.prepare(
    "UPDATE chat_messages SET message = 'Okay! Can I park my scooter near the back gate?' WHERE id = 'msg-103-2' AND message LIKE '%e-cargo scooter%'"
  ).run();
}

function migrateLegacyImagesToLilac(): void {
  const replacements: Array<[string, string]> = [
    [
      '/src/assets/images/hero_food_rescue_1797603345921.jpg',
      '/src/assets/images/hero_lilac_food_rescue_1797605427689.jpg',
    ],
    [
      '/src/assets/images/wedding_banquet_surplus_1797603348111.jpg',
      '/src/assets/images/wedding_lilac_banquet_parcels_1797605427684.jpg',
    ],
    [
      '/src/assets/images/rider_delivery_action_1797603348628.jpg',
      '/src/assets/images/rider_lilac_parcel_delivery_1797605428571.jpg',
    ],
    [
      '/src/assets/images/community_shelter_meals_1797603350464.jpg',
      '/src/assets/images/community_lilac_shelter_meals_1797605427238.jpg',
    ],
    [
      '/src/assets/images/compost_zero_waste_1797603346462.jpg',
      '/src/assets/images/compost_lilac_zero_waste_1797605429106.jpg',
    ],
  ];

  const updatePhoto = db.prepare('UPDATE donations SET photo_url = ? WHERE photo_url = ?');
  const updateDropoff = db.prepare('UPDATE donations SET dropoff_photo_url = ? WHERE dropoff_photo_url = ?');
  for (const [oldUrl, newUrl] of replacements) {
    updatePhoto.run(newUrl, oldUrl);
    updateDropoff.run(newUrl, oldUrl);
  }
  db.prepare(
    "UPDATE donations SET photo_url = '/src/assets/images/community_lilac_shelter_meals_1797605427238.jpg' WHERE id = 'don-103'"
  ).run();
}

function rowToUser(row: Record<string, unknown>): UserAccount {
  const points = Number(row.points ?? 0);
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: row.role as UserRole,
    phone: String(row.phone),
    organization: String(row.organization),
    address: String(row.address),
    lat: Number(row.lat),
    lng: Number(row.lng),
    approvalStatus: row.approval_status as ApprovalStatus,
    isOnline: Boolean(row.is_online),
    capacityKg: Number(row.capacity_kg),
    vehicleType: String(row.vehicle_type),
    points,
    earningsInr: Number(row.earnings_inr ?? 0),
    deliveriesCount: Number(row.deliveries_count ?? 0),
    badge: computeRiderBadge(points),
    createdAt: String(row.created_at),
  };
}

function rowToNgo(row: Record<string, unknown>): NgoSpot {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    category: row.category as NgoSpot['category'],
    address: String(row.address),
    lat: Number(row.lat),
    lng: Number(row.lng),
    capacityMeals: Number(row.capacity_meals),
    currentOccupancy: Number(row.current_occupancy),
    needLevel: Number(row.need_level),
    verified: Boolean(row.verified),
    acceptingDeliveries: Boolean(row.accepting_deliveries),
    contactPhone: String(row.contact_phone),
    createdAt: String(row.created_at),
  };
}

function rowToDonation(row: Record<string, unknown>): Donation {
  let assignedRiderIds: string[] = [];
  let assignedRiderNames: string[] = [];
  let safetyChecklist: SafetyChecklistResult | null = null;
  try {
    assignedRiderIds = JSON.parse(String(row.assigned_rider_ids_json ?? '[]'));
    assignedRiderNames = JSON.parse(String(row.assigned_rider_names_json ?? '[]'));
    if (row.safety_checklist_json) {
      safetyChecklist = JSON.parse(String(row.safety_checklist_json));
    }
  } catch {
    // Ignore malformed JSON edge cases
  }
  return {
    id: String(row.id),
    donorId: String(row.donor_id),
    donorName: String(row.donor_name),
    donorOrg: String(row.donor_org),
    foodTitle: String(row.food_title),
    foodType: String(row.food_type),
    dietaryType: row.dietary_type as DietaryType,
    quantityKg: Number(row.quantity_kg),
    platesEstimate: Number(row.plates_estimate),
    preparedAt: String(row.prepared_at),
    safeUntil: String(row.safe_until),
    pickupAddress: String(row.pickup_address),
    lat: Number(row.lat),
    lng: Number(row.lng),
    photoUrl: String(row.photo_url),
    isEventMode: Boolean(row.is_event_mode),
    eventDate: row.event_date ? String(row.event_date) : undefined,
    eventEndTime: row.event_end_time ? String(row.event_end_time) : undefined,
    requiredRiders: Number(row.required_riders ?? 1),
    isAnonymous: Boolean(row.is_anonymous),
    isInedibleFallback: Boolean(row.is_inedible_fallback),
    compostPartnerName: row.compost_partner_name ? String(row.compost_partner_name) : undefined,
    status: row.status as DonationStatus,
    currentRadiusKm: Number(row.current_radius_km ?? 1),
    targetNgoId: row.target_ngo_id ? String(row.target_ngo_id) : null,
    targetNgoName: row.target_ngo_name ? String(row.target_ngo_name) : null,
    ngoAccepted: Boolean(row.ngo_accepted),
    assignedRiderIds,
    assignedRiderNames,
    passportCode: String(row.passport_code),
    safetyChecklist,
    dropoffPhotoUrl: row.dropoff_photo_url ? String(row.dropoff_photo_url) : null,
    rescueMinutes: row.rescue_minutes !== null && row.rescue_minutes !== undefined ? Number(row.rescue_minutes) : null,
    createdAt: String(row.created_at),
  };
}

function rowToOffer(row: Record<string, unknown>): DispatchOffer {
  return {
    id: String(row.id),
    donationId: String(row.donation_id),
    riderId: String(row.rider_id),
    riderName: String(row.rider_name),
    batchLabel: String(row.batch_label),
    allocatedKg: Number(row.allocated_kg),
    radiusTierKm: Number(row.radius_tier_km),
    rankIndex: Number(row.rank_index),
    matchScore: Number(row.match_score),
    distanceKm: Number(row.distance_km),
    status: row.status as DispatchOfferStatus,
    expiresAt: String(row.expires_at),
    createdAt: String(row.created_at),
  };
}

function seedDatabaseIfEmpty(): void {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (existing.cnt > 0) return;

  const now = Date.now();
  const iso = (offsetMins: number) => new Date(now + offsetMins * 60_000).toISOString();
  const demoPassHash = hashPassword('AnnaDaan@2026');

  const insertUser = db.prepare(`
    INSERT INTO users (
      id, name, email, password_hash, role, phone, organization, address,
      lat, lng, approval_status, is_online, capacity_kg, vehicle_type,
      points, earnings_inr, deliveries_count, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedUsers: Array<[string, string, string, UserRole, string, string, string, number, number, ApprovalStatus, number, number, string, number, number, number]> = [
    ['u-donor-1', 'Meera Nair', 'donor@annadaan.org', UserRole.DONOR, '+91 98450 11223', 'Royal Orchid Mandap', '100 Feet Road, Indiranagar, Bengaluru', 12.9784, 77.6408, ApprovalStatus.APPROVED, 1, 0, 'Venue Kitchen', 0, 0, 14],
    ['u-donor-2', 'Vikram Shetty', 'kitchen@annadaan.org', UserRole.DONOR, '+91 98450 22334', 'Dakshin Spice Kitchen', '80 Feet Road, Koramangala, Bengaluru', 12.9352, 77.6245, ApprovalStatus.APPROVED, 1, 0, 'Restaurant', 0, 0, 9],
    ['u-donor-pending', 'Kavya Rao', 'kavya@lotusbanquets.in', UserRole.DONOR, '+91 98450 33445', 'Lotus Heritage Convention', '4th Block, Jayanagar, Bengaluru', 12.9299, 77.5824, ApprovalStatus.PENDING, 1, 0, 'Banquet Hall', 0, 0, 0],
    ['u-rider-1', 'Arjun Kumar', 'rider@annadaan.org', UserRole.RIDER, '+91 99001 44556', 'AnnaDaan Fleet', 'HAL 2nd Stage, Indiranagar, Bengaluru', 12.9795, 77.642, ApprovalStatus.APPROVED, 1, 35, 'E-Cargo Scooter', 1340, 4850, 32],
    ['u-rider-2', 'Priya Deshmukh', 'priya.rider@annadaan.org', UserRole.RIDER, '+91 99001 55667', 'AnnaDaan Fleet', 'CMH Road, Indiranagar, Bengaluru', 12.972, 77.638, ApprovalStatus.APPROVED, 1, 60, 'Insulated Mini-Van', 920, 3620, 21],
    ['u-rider-3', 'Karthik Gowda', 'karthik.rider@annadaan.org', UserRole.RIDER, '+91 99001 66778', 'AnnaDaan Fleet', 'Domlur Flyover, Bengaluru', 12.958, 77.645, ApprovalStatus.APPROVED, 1, 28, 'Thermal Box Bike', 680, 2490, 16],
    ['u-rider-4', 'Imran Pasha', 'imran.rider@annadaan.org', UserRole.RIDER, '+91 99001 77889', 'AnnaDaan Fleet', 'Ejipura Signal, Koramangala, Bengaluru', 12.941, 77.626, ApprovalStatus.APPROVED, 1, 45, 'E-Trike Carrier', 410, 1480, 9],
    ['u-rider-pending', 'Sneha Kulkarni', 'sneha.rider@annadaan.org', UserRole.RIDER, '+91 99001 88990', 'Independent Rider', 'Ulsoor Lake Road, Bengaluru', 12.985, 77.619, ApprovalStatus.PENDING, 0, 25, 'Two-Wheeler', 0, 0, 0],
    ['u-ngo-1', 'Sister Teresa', 'ngo@annadaan.org', UserRole.NGO, '+91 97410 10101', 'Seva Niketan Night Shelter', '2nd Main, Domlur Layout, Bengaluru', 12.961, 77.6387, ApprovalStatus.APPROVED, 1, 0, 'Shelter', 0, 0, 0],
    ['u-ngo-2', 'Ramesh Babu', 'ashakiran@annadaan.org', UserRole.NGO, '+91 97410 20202', 'Asha Kiran Orphanage', '3rd Block, Koramangala, Bengaluru', 12.9308, 77.632, ApprovalStatus.APPROVED, 1, 0, 'Orphanage', 0, 0, 0],
    ['u-ngo-3', 'Dr. Ananya Sen', 'shantisadan@annadaan.org', UserRole.NGO, '+91 97410 30303', 'Shanti Sadan Old-Age Home', '3rd Block East, Jayanagar, Bengaluru', 12.925, 77.5938, ApprovalStatus.APPROVED, 1, 0, 'Old-Age Home', 0, 0, 0],
    ['u-ngo-4', 'Ravi Verma', 'annarasoi@annadaan.org', UserRole.NGO, '+91 97410 40404', 'Majdoor Anna Rasoi', 'KR Market Circle, Bengaluru', 12.9634, 77.5772, ApprovalStatus.APPROVED, 1, 0, 'Community Kitchen', 0, 0, 0],
    ['u-admin-1', 'Deepa Krishnan', 'admin@annadaan.org', UserRole.ADMIN, '+91 98800 99000', 'AnnaDaan Rush Central Ops', 'MG Road Hub, Bengaluru', 12.9756, 77.6066, ApprovalStatus.APPROVED, 1, 0, 'Command Center', 0, 0, 0],
  ];

  for (const u of seedUsers) {
    insertUser.run(
      u[0], u[1], u[2], demoPassHash, u[3], u[4], u[5], u[6],
      u[7], u[8], u[9], u[10], u[11], u[12], u[13], u[14], u[15], iso(-1440)
    );
  }

  const insertNgo = db.prepare(`
    INSERT INTO ngo_spots (
      id, user_id, name, category, address, lat, lng,
      capacity_meals, current_occupancy, need_level, verified, accepting_deliveries, contact_phone, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedNgos: Array<[string, string, string, NgoSpot['category'], string, number, number, number, number, number]> = [
    ['ngo-1', 'u-ngo-1', 'Seva Niketan Night Shelter', 'Shelter', '2nd Main, Domlur Layout, Bengaluru', 12.961, 77.6387, 260, 210, 5],
    ['ngo-2', 'u-ngo-2', 'Asha Kiran Orphanage', 'Orphanage', '3rd Block, Koramangala, Bengaluru', 12.9308, 77.632, 180, 140, 4],
    ['ngo-3', 'u-ngo-3', 'Shanti Sadan Old-Age Home', 'Old-Age Home', '3rd Block East, Jayanagar, Bengaluru', 12.925, 77.5938, 140, 110, 4],
    ['ngo-4', 'u-ngo-4', 'Majdoor Anna Rasoi', 'Community Kitchen', 'KR Market Circle, Bengaluru', 12.9634, 77.5772, 350, 310, 5],
  ];

  for (const n of seedNgos) {
    insertNgo.run(n[0], n[1], n[2], n[3], n[4], n[5], n[6], n[7], n[8], n[9], 1, 1, '+91 97410 10101', iso(-1200));
  }

  const insertCompost = db.prepare(`
    INSERT INTO compost_partners (id, name, type, address, lat, lng) VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertCompost.run('comp-1', 'GreenEarth Urban Compost Hub', 'Compost Hub', '80 Feet Road, Indiranagar, Bengaluru', 12.9825, 77.648);
  insertCompost.run('comp-2', 'Nandi Gau-Seva Bio-Feed Farm', 'Animal Feed Farm', 'Sarjapur Road, Bengaluru', 12.912, 77.674);

  const insertDonation = db.prepare(`
    INSERT INTO donations (
      id, donor_id, donor_name, donor_org, food_title, food_type, dietary_type,
      quantity_kg, plates_estimate, prepared_at, safe_until, pickup_address, lat, lng,
      photo_url, is_event_mode, event_date, event_end_time, required_riders, is_anonymous,
      is_inedible_fallback, compost_partner_name, status, current_radius_km,
      target_ngo_id, target_ngo_name, ngo_accepted, assigned_rider_ids_json,
      assigned_rider_names_json, passport_code, safety_checklist_json, dropoff_photo_url,
      rescue_minutes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const prep1 = iso(-180);
  insertDonation.run(
    'don-101', 'u-donor-1', 'Meera Nair', 'Royal Orchid Mandap',
    'Veg Biryani & Dal', 'Cooked Meals', DietaryType.VEG,
    45, 45 * PLATES_PER_KG, prep1, computeSafeUntilIso(prep1, 3),
    '100 Feet Road, Indiranagar, Bengaluru', 12.9784, 77.6408,
    '/src/assets/images/wedding_lilac_banquet_parcels_1797605427684.jpg',
    1, '2026-12-18', '22:30', 2, 0,
    0, null, DonationStatus.DELIVERED, 1,
    'ngo-1', 'Seva Niketan Night Shelter', 1,
    JSON.stringify(['u-rider-1', 'u-rider-2']), JSON.stringify(['Arjun Kumar', 'Priya Deshmukh']),
    'ADR-PASS-101',
    JSON.stringify({ temperatureOk: true, packagingSealed: true, smellFresh: true, withinTimeWindow: true, checkedAt: iso(-155) }),
    '/src/assets/images/community_lilac_shelter_meals_1797605427238.jpg',
    24, prep1
  );

  const prep2 = iso(-110);
  insertDonation.run(
    'don-102', 'u-donor-2', 'Vikram Shetty', 'Dakshin Spice Kitchen',
    'Curd Rice & Sambar', 'Restaurant Surplus', DietaryType.VEG,
    22, 22 * PLATES_PER_KG, prep2, computeSafeUntilIso(prep2, 3),
    '80 Feet Road, Koramangala, Bengaluru', 12.9352, 77.6245,
    '/src/assets/images/wedding_lilac_banquet_parcels_1797605427684.jpg',
    0, null, null, 1, 1,
    0, null, DonationStatus.DELIVERED, 1,
    'ngo-2', 'Asha Kiran Orphanage', 1,
    JSON.stringify(['u-rider-4']), JSON.stringify(['Imran Pasha']),
    'ADR-PASS-102',
    JSON.stringify({ temperatureOk: true, packagingSealed: true, smellFresh: true, withinTimeWindow: true, checkedAt: iso(-92) }),
    '/src/assets/images/rider_lilac_parcel_delivery_1797605428571.jpg',
    19, prep2
  );

  // Live active batch ready for immediate Rider action on first visit
  const prep3 = iso(-25);
  insertDonation.run(
    'don-103', 'u-donor-2', 'Vikram Shetty', 'Dakshin Spice Kitchen',
    'Paneer Curry & Rice', 'Restaurant Surplus', DietaryType.VEG,
    18, 18 * PLATES_PER_KG, prep3, computeSafeUntilIso(prep3, 3),
    '80 Feet Road, Koramangala, Bengaluru', 12.9352, 77.6245,
    '/src/assets/images/community_lilac_shelter_meals_1797605427238.jpg',
    0, null, null, 1, 0,
    0, null, DonationStatus.DISPATCHING, 1,
    'ngo-2', 'Asha Kiran Orphanage', 1,
    JSON.stringify([]), JSON.stringify([]),
    'ADR-PASS-103',
    null, null, null, prep3
  );

  // Compost zero-waste batch
  const prep4 = iso(-240);
  insertDonation.run(
    'don-104', 'u-donor-1', 'Meera Nair', 'Royal Orchid Mandap',
    'Rice & Veg Scraps', 'Zero-Waste Compost', DietaryType.VEG,
    14, 0, prep4, computeSafeUntilIso(prep4, 3),
    '100 Feet Road, Indiranagar, Bengaluru', 12.9784, 77.6408,
    '/src/assets/images/compost_lilac_zero_waste_1797605429106.jpg',
    0, null, null, 1, 0,
    1, 'GreenEarth Urban Compost Hub', DonationStatus.COMPOST_ROUTED, 1,
    null, null, 0,
    JSON.stringify(['u-rider-3']), JSON.stringify(['Karthik Gowda']),
    'ADR-PASS-104',
    null, '/src/assets/images/compost_lilac_zero_waste_1797605429106.jpg',
    28, prep4
  );

  const insertOffer = db.prepare(`
    INSERT INTO dispatch_offers (
      id, donation_id, rider_id, rider_name, batch_label, allocated_kg,
      radius_tier_km, rank_index, match_score, distance_km, status, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertOffer.run(
    'off-103-1', 'don-103', 'u-rider-1', 'Arjun Kumar',
    'Batch 1 of 1', 18, 1, 0, 91.4, 0.85,
    DispatchOfferStatus.PENDING, new Date(now + 60_000).toISOString(), iso(-1)
  );

  const insertWall = db.prepare(`
    INSERT INTO impact_wall (
      id, donation_id, display_donor, food_summary, meals_rescued, kg_saved, ngo_name, rider_name, delivered_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertWall.run('wall-1', 'don-101', 'Royal Orchid Mandap', 'Veg Biryani & Dal', 180, 45, 'Seva Niketan Night Shelter', 'Arjun Kumar & Priya Deshmukh', iso(-150));
  insertWall.run('wall-2', 'don-102', 'Anonymous Donor', 'Curd Rice & Sambar', 88, 22, 'Asha Kiran Orphanage', 'Imran Pasha', iso(-88));
}

export function getAllUsers(): UserAccount[] {
  const rows = db.prepare('SELECT * FROM users ORDER BY points DESC, created_at ASC').all() as Record<string, unknown>[];
  return rows.map(rowToUser);
}

export function getUserById(id: string): UserAccount | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToUser(row) : null;
}

export function getUserAuthRowByEmail(email: string): { user: UserAccount; passwordHash: string } | null {
  const row = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(email) as Record<string, unknown> | undefined;
  if (!row) return null;
  return { user: rowToUser(row), passwordHash: String(row.password_hash) };
}

export function getDemoUserByRole(role: UserRole): UserAccount | null {
  const row = db
    .prepare("SELECT * FROM users WHERE role = ? AND approval_status = 'approved' ORDER BY points DESC LIMIT 1")
    .get(role) as Record<string, unknown> | undefined;
  return row ? rowToUser(row) : null;
}

export function getAllNgoSpots(): NgoSpot[] {
  const rows = db.prepare('SELECT * FROM ngo_spots ORDER BY need_level DESC, name ASC').all() as Record<string, unknown>[];
  return rows.map(rowToNgo);
}

export function getAllDonations(): Donation[] {
  const rows = db.prepare('SELECT * FROM donations ORDER BY created_at DESC').all() as Record<string, unknown>[];
  return rows.map(rowToDonation);
}

export function getDonationById(id: string): Donation | null {
  const row = db.prepare('SELECT * FROM donations WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToDonation(row) : null;
}

export function getAllOffers(): DispatchOffer[] {
  const rows = db.prepare('SELECT * FROM dispatch_offers ORDER BY created_at DESC').all() as Record<string, unknown>[];
  return rows.map(rowToOffer);
}

export function getAllImpactWall(): ImpactWallEntry[] {
  const rows = db.prepare('SELECT * FROM impact_wall ORDER BY delivered_at DESC LIMIT 20').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    donationId: String(r.donation_id),
    displayDonor: String(r.display_donor),
    foodSummary: String(r.food_summary),
    mealsRescued: Number(r.meals_rescued),
    kgSaved: Number(r.kg_saved),
    ngoName: String(r.ngo_name),
    riderName: String(r.rider_name),
    deliveredAt: String(r.delivered_at),
  }));
}

export function getAllCompostPartners(): CompostPartner[] {
  const rows = db.prepare('SELECT * FROM compost_partners ORDER BY name ASC').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    type: r.type as CompostPartner['type'],
    address: String(r.address),
    lat: Number(r.lat),
    lng: Number(r.lng),
  }));
}

function rowToQualityQuery(r: Record<string, unknown>): FoodQualityQuery {
  return {
    id: String(r.id),
    donationId: String(r.donation_id),
    riderId: String(r.rider_id),
    riderName: String(r.rider_name),
    gapCategory: r.gap_category as QualityGapCategory,
    question: String(r.question),
    donorReply: r.donor_reply ? String(r.donor_reply) : null,
    status: r.status === 'answered' ? 'answered' : 'open',
    createdAt: String(r.created_at),
    answeredAt: r.answered_at ? String(r.answered_at) : null,
  };
}

function seedQualityQueriesIfEmpty(): void {
  const cnt = db.prepare('SELECT COUNT(*) as cnt FROM quality_queries').get() as { cnt: number };
  if (cnt.cnt > 0) return;
  const donExists = db.prepare("SELECT id FROM donations WHERE id = 'don-103'").get();
  if (!donExists) return;
  db.prepare(`
    INSERT INTO quality_queries (
      id, donation_id, rider_id, rider_name, gap_category, question, donor_reply, status, created_at, answered_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'qq-103-1',
    'don-103',
    'u-rider-1',
    'Arjun Kumar',
    'Allergens & Ingredients',
    'Does the Paneer Curry have nuts? The kids home needs to check.',
    null,
    'open',
    new Date(Date.now() - 4 * 60_000).toISOString(),
    null
  );
}

export function getAllQualityQueries(): FoodQualityQuery[] {
  const rows = db.prepare('SELECT * FROM quality_queries ORDER BY created_at DESC').all() as Record<string, unknown>[];
  return rows.map(rowToQualityQuery);
}

export function getQualityQueryById(id: string): FoodQualityQuery | null {
  const row = db.prepare('SELECT * FROM quality_queries WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToQualityQuery(row) : null;
}

function rowToChatMessage(r: Record<string, unknown>): ChatMessage {
  return {
    id: String(r.id),
    donationId: String(r.donation_id),
    senderId: String(r.sender_id),
    senderName: String(r.sender_name),
    senderRole: r.sender_role as UserRole,
    message: String(r.message),
    createdAt: String(r.created_at),
  };
}

function seedChatMessagesIfEmpty(): void {
  const cnt = db.prepare('SELECT COUNT(*) as cnt FROM chat_messages').get() as { cnt: number };
  if (cnt.cnt > 0) return;
  const donExists = db.prepare("SELECT id FROM donations WHERE id = 'don-103'").get();
  if (!donExists) return;
  const now = Date.now();
  const stmt = db.prepare(`
    INSERT INTO chat_messages (id, donation_id, sender_id, sender_name, sender_role, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    'msg-103-1',
    'don-103',
    'u-donor-2',
    'Vikram Shetty',
    UserRole.DONOR,
    'Hi rider, please come to the back gate. Boxes are packed and ready.',
    new Date(now - 6 * 60_000).toISOString()
  );
  stmt.run(
    'msg-103-2',
    'don-103',
    'u-rider-1',
    'Arjun Kumar',
    UserRole.RIDER,
    'Okay! Can I park my scooter near the back gate?',
    new Date(now - 4 * 60_000).toISOString()
  );
}

export function getAllChatMessages(): ChatMessage[] {
  const rows = db.prepare('SELECT * FROM chat_messages ORDER BY created_at ASC').all() as Record<string, unknown>[];
  return rows.map(rowToChatMessage);
}

export function getChatMessageById(id: string): ChatMessage | null {
  const row = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToChatMessage(row) : null;
}

export function getPlatformStats(): LivePlatformStats {
  const delivered = db
    .prepare("SELECT COALESCE(SUM(plates_estimate), 0) as meals, COALESCE(SUM(quantity_kg), 0) as kg, COALESCE(AVG(rescue_minutes), 24) as avg_mins FROM donations WHERE status = 'delivered'")
    .get() as { meals: number; kg: number; avg_mins: number };
  const compost = db
    .prepare("SELECT COALESCE(SUM(quantity_kg), 0) as kg FROM donations WHERE status = 'compost_routed'")
    .get() as { kg: number };
  const riders = db
    .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'rider' AND is_online = 1 AND approval_status = 'approved'")
    .get() as { cnt: number };
  const activeDon = db
    .prepare("SELECT COUNT(*) as cnt FROM donations WHERE status IN ('dispatching', 'accepted', 'picked_up')")
    .get() as { cnt: number };

  // Include baseline historical rescued volume alongside live SQLite rows
  return {
    totalMealsRescued: 14280 + Number(delivered.meals ?? 0),
    totalKgSaved: 3570 + Number(delivered.kg ?? 0),
    activeRiders: Number(riders.cnt ?? 0),
    averageRescueMinutes: Math.round(Number(delivered.avg_mins ?? 22)),
    zeroWasteKgDiverted: 412 + Number(compost.kg ?? 0),
    activeDonationsCount: Number(activeDon.cnt ?? 0),
  };
}

export const STATIC_TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'test-1',
    name: 'Meera Nair',
    role: 'Wedding Hall Manager',
    organization: 'Royal Orchid Mandap, Indiranagar',
    quote:
      'Before AnnaDaan Rush, extra wedding food sat waiting until midnight with no one to take it. Now Wedding Mode sends riders in minutes and gives families a thank-you certificate.',
    outcomeMetric: '1,420 wedding meals shared in 90 days',
  },
  {
    id: 'test-2',
    name: 'Sister Teresa Joseph',
    role: 'Shelter Head',
    organization: 'Seva Niketan Night Shelter',
    quote:
      'Every box comes with a Safety Passport QR code showing when it was cooked and safety checks, so our team can serve warm, safe dinner right away.',
    outcomeMetric: '260 people fed nightly with zero waste',
  },
  {
    id: 'test-3',
    name: 'Arjun Kumar',
    role: 'Gold Delivery Rider',
    organization: 'Indiranagar Rider Team',
    quote:
      'Going online between evening shifts lets me earn money while helping shelters nearby. The 60-second alert and map route make pickups super easy.',
    outcomeMetric: '32 deliveries & 1,340 points earned',
  },
];
