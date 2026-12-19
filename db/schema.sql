-- AnnaDaan Rush Relational Schema (SQLite)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('donor', 'rider', 'ngo', 'admin')),
  phone TEXT NOT NULL,
  organization TEXT NOT NULL,
  address TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('approved', 'pending', 'suspended')),
  is_online INTEGER NOT NULL DEFAULT 1,
  capacity_kg REAL NOT NULL DEFAULT 25,
  vehicle_type TEXT NOT NULL DEFAULT 'Two-Wheeler',
  points INTEGER NOT NULL DEFAULT 0,
  earnings_inr INTEGER NOT NULL DEFAULT 0,
  deliveries_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ngo_spots (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Shelter', 'Orphanage', 'Old-Age Home', 'Community Kitchen')),
  address TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  capacity_meals INTEGER NOT NULL,
  current_occupancy INTEGER NOT NULL DEFAULT 0,
  need_level INTEGER NOT NULL DEFAULT 3 CHECK (need_level BETWEEN 1 AND 5),
  verified INTEGER NOT NULL DEFAULT 1,
  accepting_deliveries INTEGER NOT NULL DEFAULT 1,
  contact_phone TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS donations (
  id TEXT PRIMARY KEY,
  donor_id TEXT NOT NULL,
  donor_name TEXT NOT NULL,
  donor_org TEXT NOT NULL,
  food_title TEXT NOT NULL,
  food_type TEXT NOT NULL,
  dietary_type TEXT NOT NULL CHECK (dietary_type IN ('veg', 'non_veg', 'mixed')),
  quantity_kg REAL NOT NULL,
  plates_estimate INTEGER NOT NULL,
  prepared_at TEXT NOT NULL,
  safe_until TEXT NOT NULL,
  pickup_address TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  photo_url TEXT NOT NULL,
  is_event_mode INTEGER NOT NULL DEFAULT 0,
  event_date TEXT,
  event_end_time TEXT,
  required_riders INTEGER NOT NULL DEFAULT 1,
  is_anonymous INTEGER NOT NULL DEFAULT 0,
  is_inedible_fallback INTEGER NOT NULL DEFAULT 0,
  compost_partner_name TEXT,
  status TEXT NOT NULL CHECK (status IN ('dispatching', 'accepted', 'picked_up', 'delivered', 'compost_routed', 'expired', 'cancelled')),
  current_radius_km INTEGER NOT NULL DEFAULT 1,
  target_ngo_id TEXT,
  target_ngo_name TEXT,
  ngo_accepted INTEGER NOT NULL DEFAULT 1,
  assigned_rider_ids_json TEXT NOT NULL DEFAULT '[]',
  assigned_rider_names_json TEXT NOT NULL DEFAULT '[]',
  passport_code TEXT NOT NULL,
  safety_checklist_json TEXT,
  dropoff_photo_url TEXT,
  rescue_minutes INTEGER,
  created_at TEXT NOT NULL,
  FOREIGN KEY (donor_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS dispatch_offers (
  id TEXT PRIMARY KEY,
  donation_id TEXT NOT NULL,
  rider_id TEXT NOT NULL,
  rider_name TEXT NOT NULL,
  batch_label TEXT NOT NULL,
  allocated_kg REAL NOT NULL,
  radius_tier_km INTEGER NOT NULL,
  rank_index INTEGER NOT NULL,
  match_score REAL NOT NULL,
  distance_km REAL NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'timed_out', 'cancelled')),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (donation_id) REFERENCES donations(id),
  FOREIGN KEY (rider_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS impact_wall (
  id TEXT PRIMARY KEY,
  donation_id TEXT NOT NULL,
  display_donor TEXT NOT NULL,
  food_summary TEXT NOT NULL,
  meals_rescued INTEGER NOT NULL,
  kg_saved REAL NOT NULL,
  ngo_name TEXT NOT NULL,
  rider_name TEXT NOT NULL,
  delivered_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS compost_partners (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Compost Hub', 'Animal Feed Farm')),
  address TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS quality_queries (
  id TEXT PRIMARY KEY,
  donation_id TEXT NOT NULL,
  rider_id TEXT NOT NULL,
  rider_name TEXT NOT NULL,
  gap_category TEXT NOT NULL,
  question TEXT NOT NULL,
  donor_reply TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered')),
  created_at TEXT NOT NULL,
  answered_at TEXT,
  FOREIGN KEY (donation_id) REFERENCES donations(id),
  FOREIGN KEY (rider_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  donation_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('donor', 'rider', 'ngo', 'admin')),
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (donation_id) REFERENCES donations(id),
  FOREIGN KEY (sender_id) REFERENCES users(id)
);
