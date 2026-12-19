export type ArchitecturePillarId = 'matching' | 'safety' | 'impact';

export type CoreRoleViewId = 'donor' | 'rider' | 'ngo' | 'admin';

export type FeatureDashboardId = 'safety' | 'takeaway' | 'impact';

export type WorkflowStageId = CoreRoleViewId | FeatureDashboardId;

export interface MatchingWeightItem {
  id: string;
  label: string;
  weightPct: number;
  summary: string;
}

export interface FeaturePillarDetail {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  metricLabel: string;
  imageUrl: string;
  imageAlt: string;
  targetView: WorkflowStageId;
  actionLabel: string;
}

export interface FeaturePillarGroup {
  id: ArchitecturePillarId;
  label: string;
  headline: string;
  summary: string;
  features: FeaturePillarDetail[];
}

export interface RoleGuideItem {
  view: WorkflowStageId;
  group: 'core' | 'feature';
  stepNum: string;
  roleTitle: string;
  whoUsesIt: string;
  whatHappens: string;
  liveOutcome: string;
  ctaLabel: string;
}

export interface HackathonDemoStep {
  stepNum: string;
  title: string;
  targetView: WorkflowStageId;
  speakerNote: string;
  liveActionHint: string;
}

export const MATCHING_WEIGHTS: MatchingWeightItem[] = [
  {
    id: 'distance',
    label: 'How Close',
    weightPct: 40,
    summary: 'Checks 1 km first, then 3 km and 5 km, so food gets picked up fast.',
  },
  {
    id: 'expiry',
    label: 'Time Left',
    weightPct: 25,
    summary: 'Sends riders first to food that is closest to the 3-hour safety limit.',
  },
  {
    id: 'capacity',
    label: 'Bag Space',
    weightPct: 20,
    summary: 'Matches food weight to what the rider can carry on a bike or van.',
  },
  {
    id: 'need',
    label: 'Shelter Need',
    weightPct: 15,
    summary: 'Sends food first to shelters with the biggest need and open meal spots.',
  },
];

export const FEATURE_PILLAR_GROUPS: FeaturePillarGroup[] = [
  {
    id: 'matching',
    label: '01 · Finding Riders Fast',
    headline: 'Find nearby riders in under 1 minute, even for big weddings',
    summary:
      'We match every food post with the closest rider who has space and send it to the shelter that needs it most.',
    features: [
      {
        id: 'wedding-split',
        title: 'Wedding & Event Mode',
        subtitle: 'Multiple Riders Together',
        description:
          'Book your wedding pickup ahead of time. Large food loads are split across 2 to 5 riders at once.',
        metricLabel: 'Up to 5 riders at once',
        imageUrl: '/src/assets/images/wedding_lilac_banquet_parcels_1797605427684.jpg',
        imageAlt: 'Packed wedding food trays ready for riders to pick up',
        targetView: 'donor',
        actionLabel: 'Open Donor Page',
      },
      {
        id: 'expanding-cascade',
        title: 'Smart Area Search',
        subtitle: '1 km · 3 km · 5 km · 60s Wait',
        description:
          'We ask the closest rider first. If they skip or wait 60 seconds, we quickly ask the next closest rider.',
        metricLabel: 'No food left waiting',
        imageUrl: '/src/assets/images/feature_lilac_rider_dispatch_1797606082377.jpg',
        imageAlt: 'Rider on an electric bike with a purple food bag',
        targetView: 'rider',
        actionLabel: 'Open Rider Page',
      },
      {
        id: 'hunger-spot',
        title: 'Shelter Need Map',
        subtitle: 'Live Shelter List',
        description:
          'Shelters, orphanages, and old-age homes share how many meals they need (1 to 5) so food goes where it helps most.',
        metricLabel: 'Live city map',
        imageUrl: '/src/assets/images/feature_lilac_hunger_spot_1797606083791.jpg',
        imageAlt: 'Clean shelter dining hall set with purple table cloth',
        targetView: 'ngo',
        actionLabel: 'Open Shelters Page',
      },
    ],
  },
  {
    id: 'safety',
    label: '02 · Food Safety & Chat',
    headline: 'Simple safety checks from kitchen to shelter table',
    summary:
      'QR codes, food safety questions, and live donor–rider chat are all grouped in one easy Safety & Chat page.',
    features: [
      {
        id: 'safety-passport',
        title: 'QR Food Safety Passport',
        subtitle: '3-Hour Safety Timer',
        description:
          'Each food batch gets a QR code, a photo with the time, veg/non-veg label, and a 3-hour countdown timer.',
        metricLabel: 'Full food tracking',
        imageUrl: '/src/assets/images/feature_lilac_safety_passport_1797606080998.jpg',
        imageAlt: 'Food box with a QR safety label and food thermometer',
        targetView: 'safety',
        actionLabel: 'Open Safety Page',
      },
      {
        id: 'quality-info-gap',
        title: 'Food Quality Questions',
        subtitle: 'Ask Before Pickup',
        description:
          'Riders can ask about nuts, heat, spice for kids, or separate veg packing. Donors or admins reply right away.',
        metricLabel: 'Answered before pickup',
        imageUrl: '/src/assets/images/feature_lilac_live_chat_1797606085468.jpg',
        imageAlt: 'Chef checking food safety labels in a clean kitchen',
        targetView: 'safety',
        actionLabel: 'Open Questions',
      },
      {
        id: 'donor-rider-chat',
        title: 'Live Donor–Rider Chat',
        subtitle: 'Instant Messages',
        description:
          'Donors and riders chat directly about the gate entrance, parking, box count, and pickup timing.',
        metricLabel: 'Live chat updates',
        imageUrl: '/src/assets/images/rider_lilac_parcel_delivery_1797605428571.jpg',
        imageAlt: 'Rider picking up food boxes with a purple thermal bag',
        targetView: 'safety',
        actionLabel: 'Open Chat',
      },
    ],
  },
  {
    id: 'impact',
    label: '03 · Takeaway Picks & Zero Waste',
    headline: 'Easy pages for best takeaway boxes, compost, and certificates',
    summary:
      'Best takeaway picks and match scores live in Takeaway & Match. Compost hubs and PDF certificates live in Compost & Impact.',
    features: [
      {
        id: 'takeaway-recs',
        title: 'Best Takeaway Food Picks',
        subtitle: 'Fastest Pickups & Easy Packs',
        description:
          'Shows packed food styles (meal boxes, millet bowls, wedding trays) that riders pick up fastest and shelters serve easily.',
        metricLabel: 'Up to 97% picked up',
        imageUrl: '/src/assets/images/feature_lilac_takeaway_boxes_1797606085547.jpg',
        imageAlt: 'Neat stack of sealed takeaway food boxes tied with purple ribbon',
        targetView: 'takeaway',
        actionLabel: 'Open Takeaway Page',
      },
      {
        id: 'compost-fallback',
        title: 'Zero-Waste Compost Help',
        subtitle: 'Soil & Animal-Feed Partners',
        description:
          'Food that fails the safety check or is not good to eat goes straight to local compost or animal-feed farms.',
        metricLabel: 'Nothing thrown away',
        imageUrl: '/src/assets/images/compost_lilac_zero_waste_1797605429106.jpg',
        imageAlt: 'Compost-safe food boxes next to purple flower pots',
        targetView: 'impact',
        actionLabel: 'Open Impact Page',
      },
      {
        id: 'certificates-rewards',
        title: 'PDF Certificates & Rider Rewards',
        subtitle: 'Bronze · Silver · Gold Badges',
        description:
          'Every finished drop-off gives donors a PDF thank-you certificate and gives riders points, badges, and pay.',
        metricLabel: '2.5 kg CO₂ saved per kg',
        imageUrl: '/src/assets/images/feature_lilac_impact_certificate_1797606082681.jpg',
        imageAlt: 'Food box next to a thank-you PDF certificate',
        targetView: 'impact',
        actionLabel: 'Open Certificates',
      },
    ],
  },
];

export const ROLE_DIRECTORY: RoleGuideItem[] = [
  {
    view: 'donor',
    group: 'core',
    stepNum: 'Role 01',
    roleTitle: 'Donor & Wedding Host',
    whoUsesIt: 'Restaurants, caterers, and wedding halls',
    whatHappens: 'Post extra food, turn on Wedding Mode for big loads, and watch riders pick up live.',
    liveOutcome: 'Fast rider pickup with a QR safety pass',
    ctaLabel: 'Open Donor Page',
  },
  {
    view: 'rider',
    group: 'core',
    stepNum: 'Role 02',
    roleTitle: 'Delivery Rider',
    whoUsesIt: 'Checked bike and electric van riders',
    whatHappens: 'Go online, accept nearby jobs, fill the 4-point safety check, and upload a delivery photo.',
    liveOutcome: 'Clear map route and rider pay',
    ctaLabel: 'Open Rider Page',
  },
  {
    view: 'ngo',
    group: 'core',
    stepNum: 'Role 03',
    roleTitle: 'Shelter / NGO',
    whoUsesIt: 'Shelters, orphanages, and old-age homes',
    whatHappens: 'Add your shelter, update your need level (1 to 5), and accept or pass on food coming your way.',
    liveOutcome: 'Right amount of food for your guests',
    ctaLabel: 'Open Shelters Page',
  },
  {
    view: 'admin',
    group: 'core',
    stepNum: 'Role 04',
    roleTitle: 'Admin Team',
    whoUsesIt: 'City coordinators and helpers',
    whatHappens: 'See live numbers, city map, partner approvals, rider online status, and download CSV lists.',
    liveOutcome: 'Everything managed in one view',
    ctaLabel: 'Open Admin Page',
  },
  {
    view: 'safety',
    group: 'feature',
    stepNum: 'Page 05',
    roleTitle: 'Safety & Chat',
    whoUsesIt: 'Safety checkers, donors & riders',
    whatHappens: 'All QR safety passes, 3-hour timers, food safety questions, and live donor–rider chats.',
    liveOutcome: 'Clear food safety record',
    ctaLabel: 'Open Safety Page',
  },
  {
    view: 'takeaway',
    group: 'feature',
    stepNum: 'Page 06',
    roleTitle: 'Takeaway & Match',
    whoUsesIt: 'Judges, hosts & city teams',
    whatHappens: 'Best takeaway food picks, live rider match score test, and the full rider leaderboard.',
    liveOutcome: 'Easy-to-explain rider scores',
    ctaLabel: 'Open Takeaway Page',
  },
  {
    view: 'impact',
    group: 'feature',
    stepNum: 'Page 07',
    roleTitle: 'Compost & Impact',
    whoUsesIt: 'Donors, partners & community',
    whatHappens: 'Compost and animal-feed partners, downloadable PDF certificates, and the Community Impact Wall.',
    liveOutcome: 'Zero waste and carbon savings',
    ctaLabel: 'Open Impact Page',
  },
];

export const HACKATHON_DEMO_STEPS: HackathonDemoStep[] = [
  {
    stepNum: 'Step 1',
    title: 'Post 65 kg of Wedding Food',
    targetView: 'donor',
    speakerNote:
      'Open the Donor page with Wedding Mode ON. Show how 65 kg (about 260 meals) automatically splits between 3 riders.',
    liveActionHint: 'Click "Find Riders Now" on the ready-made Royal Wedding form.',
  },
  {
    stepNum: 'Step 2',
    title: 'Show Match Scores, Takeaway Picks & Top Riders',
    targetView: 'takeaway',
    speakerNote:
      'Open Takeaway & Match to show how we rank riders (40/25/20/15), suggest easy takeaway boxes, and reward riders with badges.',
    liveActionHint: 'Pick any food batch in the Match Score Checker to compare riders.',
  },
  {
    stepNum: 'Step 3',
    title: 'Check Safety Passes, Food Questions & Chat',
    targetView: 'safety',
    speakerNote:
      'Open Safety & Chat to show 3-hour QR safety passes, food allergen questions, and live donor–rider chat.',
    liveActionHint: 'Filter open questions, send a reply, or open a live chat.',
  },
  {
    stepNum: 'Step 4',
    title: 'Pick Up Food & Drop Off at a Shelter',
    targetView: 'rider',
    speakerNote:
      'Open the Rider page to tick the 4-point safety checklist and finish drop-off, then open Shelters to confirm delivery.',
    liveActionHint: 'Click "Confirm Safe Pickup" and accept the meal in Shelters.',
  },
  {
    stepNum: 'Step 5',
    title: 'Show Compost Partners & PDF Certificates',
    targetView: 'impact',
    speakerNote:
      'Finish on Compost & Impact to show compost partners, PDF certificates, and the Impact Wall — or Admin for the city map.',
    liveActionHint: 'Download a PDF certificate or send an item to compost.',
  },
];

export interface PipelineStageSummary {
  view: WorkflowStageId;
  group: 'core' | 'feature';
  stepNum: string;
  label: string;
  metricText: string;
}

export function buildPipelineStages(input: {
  activeDonationsCount: number;
  pendingOffersCount: number;
  acceptingSheltersCount: number;
  deliveredDonationsCount: number;
  openQualityGapsCount?: number;
  takeawayFormatsCount?: number;
  compostPartnersCount?: number;
}): PipelineStageSummary[] {
  return [
    {
      view: 'donor',
      group: 'core',
      stepNum: '01',
      label: 'Donor & Wedding',
      metricText: `${input.activeDonationsCount} active`,
    },
    {
      view: 'rider',
      group: 'core',
      stepNum: '02',
      label: 'Rider Pickup',
      metricText: `${input.pendingOffersCount} pings`,
    },
    {
      view: 'ngo',
      group: 'core',
      stepNum: '03',
      label: 'NGO Shelters',
      metricText: `${input.acceptingSheltersCount} open`,
    },
    {
      view: 'admin',
      group: 'core',
      stepNum: '04',
      label: 'Admin Panel',
      metricText: `${input.deliveredDonationsCount} done`,
    },
    {
      view: 'safety',
      group: 'feature',
      stepNum: 'LAB',
      label: 'Safety & Chat',
      metricText: `${input.openQualityGapsCount ?? 0} open`,
    },
    {
      view: 'takeaway',
      group: 'feature',
      stepNum: 'LAB',
      label: 'Takeaway & Match',
      metricText: `${input.takeawayFormatsCount ?? 4} ranked`,
    },
    {
      view: 'impact',
      group: 'feature',
      stepNum: 'LAB',
      label: 'Compost & Impact',
      metricText: `${input.compostPartnersCount ?? 0} hubs`,
    },
  ];
}
