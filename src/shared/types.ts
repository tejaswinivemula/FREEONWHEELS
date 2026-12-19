export enum UserRole {
  DONOR = 'donor',
  RIDER = 'rider',
  NGO = 'ngo',
  ADMIN = 'admin',
}

export enum DietaryType {
  VEG = 'veg',
  NON_VEG = 'non_veg',
  MIXED = 'mixed',
}

export enum DonationStatus {
  DISPATCHING = 'dispatching',
  ACCEPTED = 'accepted',
  PICKED_UP = 'picked_up',
  DELIVERED = 'delivered',
  COMPOST_ROUTED = 'compost_routed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
}

export enum RiderBadge {
  BRONZE = 'Bronze',
  SILVER = 'Silver',
  GOLD = 'Gold',
}

export enum DispatchOfferStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  DECLINED = 'declined',
  TIMED_OUT = 'timed_out',
  CANCELLED = 'cancelled',
}

export enum ApprovalStatus {
  APPROVED = 'approved',
  PENDING = 'pending',
  SUSPENDED = 'suspended',
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  organization: string;
  address: string;
  lat: number;
  lng: number;
  approvalStatus: ApprovalStatus;
  isOnline: boolean;
  capacityKg: number;
  vehicleType: string;
  points: number;
  earningsInr: number;
  deliveriesCount: number;
  badge: RiderBadge;
  createdAt: string;
}

export interface NgoSpot {
  id: string;
  userId: string;
  name: string;
  category: 'Shelter' | 'Orphanage' | 'Old-Age Home' | 'Community Kitchen';
  address: string;
  lat: number;
  lng: number;
  capacityMeals: number;
  currentOccupancy: number;
  needLevel: number; // 1 (low) to 5 (critical hunger spot)
  verified: boolean;
  acceptingDeliveries: boolean;
  contactPhone: string;
  createdAt: string;
}

export interface SafetyChecklistResult {
  temperatureOk: boolean;
  packagingSealed: boolean;
  smellFresh: boolean;
  withinTimeWindow: boolean;
  checkedAt: string;
  notes?: string;
}

export interface Donation {
  id: string;
  donorId: string;
  donorName: string;
  donorOrg: string;
  foodTitle: string;
  foodType: string;
  dietaryType: DietaryType;
  quantityKg: number;
  platesEstimate: number;
  preparedAt: string;
  safeUntil: string;
  pickupAddress: string;
  lat: number;
  lng: number;
  photoUrl: string;
  isEventMode: boolean;
  eventDate?: string;
  eventEndTime?: string;
  requiredRiders: number;
  isAnonymous: boolean;
  isInedibleFallback: boolean;
  compostPartnerName?: string;
  status: DonationStatus;
  currentRadiusKm: number;
  targetNgoId: string | null;
  targetNgoName: string | null;
  ngoAccepted: boolean;
  assignedRiderIds: string[];
  assignedRiderNames: string[];
  passportCode: string;
  safetyChecklist: SafetyChecklistResult | null;
  dropoffPhotoUrl: string | null;
  rescueMinutes: number | null;
  createdAt: string;
}

export interface DispatchOffer {
  id: string;
  donationId: string;
  riderId: string;
  riderName: string;
  batchLabel: string;
  allocatedKg: number;
  radiusTierKm: number;
  rankIndex: number;
  matchScore: number;
  distanceKm: number;
  status: DispatchOfferStatus;
  expiresAt: string;
  createdAt: string;
}

export interface MatchBreakdown {
  distanceScore: number;
  expiryUrgencyScore: number;
  capacityFitScore: number;
  dropoffNeedScore: number;
  totalScore: number;
  distanceKm: number;
  radiusTierKm: number;
}

export interface MatchCandidate {
  rider: UserAccount;
  breakdown: MatchBreakdown;
}

export interface ImpactWallEntry {
  id: string;
  donationId: string;
  displayDonor: string;
  foodSummary: string;
  mealsRescued: number;
  kgSaved: number;
  ngoName: string;
  riderName: string;
  deliveredAt: string;
}

export interface CompostPartner {
  id: string;
  name: string;
  type: 'Compost Hub' | 'Animal Feed Farm';
  address: string;
  lat: number;
  lng: number;
  distanceKm?: number;
}

export interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  organization: string;
  quote: string;
  outcomeMetric: string;
}

export interface LivePlatformStats {
  totalMealsRescued: number;
  totalKgSaved: number;
  activeRiders: number;
  averageRescueMinutes: number;
  zeroWasteKgDiverted: number;
  activeDonationsCount: number;
}

export type QualityGapCategory =
  | 'Cooking Time & Temp'
  | 'Allergens & Ingredients'
  | 'Spice Level (Kids/Elders)'
  | 'Storage & Packaging'
  | 'Other Hygiene Info';

export interface FoodQualityQuery {
  id: string;
  donationId: string;
  riderId: string;
  riderName: string;
  gapCategory: QualityGapCategory;
  question: string;
  donorReply: string | null;
  status: 'open' | 'answered';
  createdAt: string;
  answeredAt: string | null;
}

export interface ChatMessage {
  id: string;
  donationId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  createdAt: string;
}

export interface TakeawayRecommendation {
  id: string;
  donationId?: string;
  foodType: string;
  sampleTitle: string;
  dietaryType: DietaryType;
  parcelScore: number;
  uptakeRatePct: number;
  avgPickupMinutes: number;
  recommendedPackKg: number;
  estimatedParcels: number;
  topDonorOrg: string;
  suggestedNgoName: string;
  reason: string;
  photoUrl: string;
  isLiveActive: boolean;
}

export interface AppBootstrapPayload {
  stats: LivePlatformStats;
  donations: Donation[];
  offers: DispatchOffer[];
  ngoSpots: NgoSpot[];
  riders: UserAccount[];
  users: UserAccount[];
  impactWall: ImpactWallEntry[];
  compostPartners: CompostPartner[];
  testimonials: TestimonialItem[];
  qualityQueries: FoodQualityQuery[];
  chatMessages: ChatMessage[];
  takeawayRecommendations: TakeawayRecommendation[];
}
