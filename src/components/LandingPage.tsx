import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Compass,
  Globe,
  HeartHandshake,
  Layers,
  Leaf,
  PackageCheck,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import {
  ArchitecturePillarId,
  FEATURE_PILLAR_GROUPS,
  HACKATHON_DEMO_STEPS,
  MATCHING_WEIGHTS,
  ROLE_DIRECTORY,
  WorkflowStageId,
} from '../shared/architecture';
import { Language, TRANSLATIONS } from '../shared/i18n';
import { ImpactWallEntry, LivePlatformStats, TakeawayRecommendation, TestimonialItem, UserRole } from '../shared/types';
import { ActiveView } from './TopBar';

const STEP_IMAGES = [
  {
    src: '/src/assets/images/wedding_lilac_banquet_parcels_1797605427684.jpg',
    alt: 'Sealed food boxes lined up on lavender cloth',
  },
  {
    src: '/src/assets/images/feature_lilac_rider_dispatch_1797606082377.jpg',
    alt: 'Food rescue courier in plum jacket with insulated lilac thermal cargo bag',
  },
  {
    src: '/src/assets/images/feature_lilac_safety_passport_1797606080998.jpg',
    alt: 'Sealed takeaway box with QR Food Safety Passport label and digital probe thermometer on lilac marble',
  },
  {
    src: '/src/assets/images/feature_lilac_hunger_spot_1797606083791.jpg',
    alt: 'Community shelter dining hall table dressed with lavender runner and fresh warm meals',
  },
];

const ROLE_ENUM_FOR_VIEW: Partial<Record<WorkflowStageId, UserRole>> = {
  donor: UserRole.DONOR,
  rider: UserRole.RIDER,
  ngo: UserRole.NGO,
  admin: UserRole.ADMIN,
};

const STEP_META: Array<{
  who: string;
  timeHint: string;
  buttonLabel: string;
  view: ActiveView;
  role?: UserRole;
}> = [
  {
    who: 'Kitchen / Host',
    timeHint: 'Takes 30 sec',
    buttonLabel: 'Try Donor Page',
    view: 'donor',
    role: UserRole.DONOR,
  },
  {
    who: 'Our App',
    timeHint: 'Under 1 min',
    buttonLabel: 'See How Matching Works',
    view: 'takeaway',
  },
  {
    who: 'Rider',
    timeHint: 'Safe check',
    buttonLabel: 'Try Rider Page',
    view: 'rider',
    role: UserRole.RIDER,
  },
  {
    who: 'Shelter',
    timeHint: 'Photo + PDF',
    buttonLabel: 'Try Shelter Page',
    view: 'ngo',
    role: UserRole.NGO,
  },
];

const QUICK_ANSWERS = [
  {
    icon: Users,
    question: 'Too much food (like a wedding)?',
    answer: 'We split it between 2 or more riders automatically so all the food moves fast.',
  },
  {
    icon: RefreshCw,
    question: 'What if a rider does not reply?',
    answer: 'After 60 seconds, our app asks the next closest rider — searching 1 km, then 3 km, then 5 km.',
  },
  {
    icon: Leaf,
    question: 'What if food is old or unsafe?',
    answer: 'It never goes to people. We send it to a compost or animal-feed partner instead.',
  },
];

const STORY_STEPS = [
  {
    step: '1',
    time: '8:00 PM',
    title: 'Food Posted',
    who: 'Royal Orchid Hall',
    action: 'Has 10 kg of fresh Veg Pulao & Paneer left over (about 40 meals). They add a photo and click Share Food.',
    result: 'Our app creates a QR Safety code and starts a 3-hour fresh timer.',
  },
  {
    step: '2',
    time: '8:01 PM',
    title: 'Rider Found',
    who: 'Arjun Kumar (Rider)',
    action: 'Arjun is 0.8 km away with a warm food bag. His phone rings with the pickup alert and he taps Accept.',
    result: 'If Arjun missed it, the app would ask the next closest rider after 60 seconds.',
  },
  {
    step: '3',
    time: '8:10 PM',
    title: 'Safety Checked',
    who: 'Pickup Check',
    action: 'Arjun checks that the food is still hot, smells fresh, and is packed in clean sealed boxes.',
    result: 'Safe food heads to the shelter. If food were old or spoiled, it would go to compost instead.',
  },
  {
    step: '4',
    time: '8:22 PM',
    title: 'Meal Delivered',
    who: 'Seva Niketan Shelter',
    action: 'Arjun drops off the 40 warm meals at the nearest hungry shelter and uploads a quick delivery photo.',
    result: 'The hall gets a PDF Thank-You Certificate, and Arjun earns rider points.',
  },
];

interface LandingPageProps {
  stats: LivePlatformStats;
  impactWall: ImpactWallEntry[];
  testimonials: TestimonialItem[];
  takeawayRecommendations: TakeawayRecommendation[];
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onNavigateWithDemoRole: (view: ActiveView, role?: UserRole) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  stats,
  impactWall,
  testimonials,
  takeawayRecommendations,
  language,
  onChangeLanguage,
  onNavigateWithDemoRole,
}) => {
  const t = TRANSLATIONS[language];
  const [activePillarId, setActivePillarId] = useState<ArchitecturePillarId>('matching');
  const [activeStoryIdx, setActiveStoryIdx] = useState<number>(0);
  const activePillar =
    FEATURE_PILLAR_GROUPS.find((p) => p.id === activePillarId) ?? FEATURE_PILLAR_GROUPS[0];
  const activeStory = STORY_STEPS[activeStoryIdx] ?? STORY_STEPS[0];

  return (
    <div className="bg-[#FAF8FC] text-[#1D1530]">
      {/* Language & corridor bar */}
      <div className="border-b border-violet-200/70 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <p className="text-xs font-medium text-[#5C5272]">{t.hero.kicker}</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => document.getElementById('hackathon-walkthrough')?.scrollIntoView({ behavior: 'smooth' })}
              className="hidden items-center gap-1 text-xs font-semibold text-violet-700 hover:text-violet-950 sm:inline-flex whitespace-nowrap"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              2-Minute Demo Guide
            </button>
            <div className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
              <div className="flex items-center gap-1 rounded-lg bg-violet-50 p-0.5" role="group" aria-label="Language switcher">
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    language === 'en' ? 'bg-white text-violet-800 shadow-sm' : 'text-[#5C5272] hover:text-[#1D1530]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('hi')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    language === 'hi' ? 'bg-white text-violet-800 shadow-sm' : 'text-[#5C5272] hover:text-[#1D1530]'
                  }`}
                >
                  हिन्दी
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 1. Hero Split + Live Telemetry Strip */}
      <section className="mx-auto max-w-7xl px-4 pt-10 pb-12 sm:px-6 lg:pt-14">
        <div className="grid items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <h1
              className="font-display text-4xl font-bold tracking-tight text-[#1D1530] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              {t.hero.headline}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5C5272] sm:text-lg">
              {t.hero.subheadline}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigateWithDemoRole('donor', UserRole.DONOR)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-violet-700 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-violet-800 whitespace-nowrap shrink-0"
              >
                {t.hero.donateCta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateWithDemoRole('rider', UserRole.RIDER)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-violet-300 bg-white px-6 py-3 text-base font-semibold text-violet-900 transition-colors hover:bg-violet-50 whitespace-nowrap shrink-0"
              >
                <Truck className="h-4 w-4" aria-hidden="true" />
                {t.hero.riderCta}
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('feature-architecture')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex min-h-[48px] items-center gap-1.5 px-2 text-sm font-semibold text-violet-800 underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                <Layers className="h-4 w-4" aria-hidden="true" />
                How Matching Works
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-violet-200/80 bg-violet-950/10">
              <img
                src="/src/assets/images/hero_lilac_food_rescue_1797605427689.jpg"
                alt="Restaurant chef and AnnaDaan Rush courier loading insulated takeaway parcels in lavender twilight"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#18102B]/85 via-[#18102B]/45 to-transparent p-5 text-white">
                <p className="font-display text-sm font-semibold">
                  Royal Orchid Mandap · Food Picked Up in 24 mins
                </p>
                <p className="mt-0.5 text-xs text-violet-100/90">
                  Safety Passport · 3-Hour Fresh Time Limit · Delivered to Shelter
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width Live Counter Strip below Hero Split */}
        <div className="mt-10 grid grid-cols-2 gap-4 rounded-2xl border border-violet-200/80 bg-white p-5 sm:grid-cols-4 sm:p-6">
          <div className="border-violet-100 sm:border-r sm:pr-4">
            <p className="text-xs font-medium text-[#5C5272]">{t.hero.mealsLabel}</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-violet-800 sm:text-3xl" data-testid="live-meals-counter">
              {stats.totalMealsRescued.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="border-violet-100 sm:border-r sm:pr-4">
            <p className="text-xs font-medium text-[#5C5272]">{t.hero.kgLabel}</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-purple-700 sm:text-3xl" data-testid="live-kg-counter">
              {stats.totalKgSaved.toLocaleString('en-IN')} kg
            </p>
          </div>
          <div className="border-violet-100 sm:border-r sm:pr-4">
            <p className="text-xs font-medium text-[#5C5272]">{t.hero.ridersLabel}</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1D1530] sm:text-3xl" data-testid="live-riders-counter">
              {stats.activeRiders}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#5C5272]">{t.hero.avgTimeLabel}</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-fuchsia-800 sm:text-3xl">
              {stats.averageRescueMinutes} min
            </p>
          </div>
        </div>
      </section>

      {/* 2. End-to-End 4-Step Rescue Lifecycle */}
      <section id="how-it-works" className="scroll-mt-20 border-y border-violet-200/70 bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-violet-700">Simple 4-Step Guide</p>
              <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#1D1530]">
                {t.howItWorks.title}
              </h2>
              <p className="mt-2 text-base text-[#5C5272]">{t.howItWorks.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => document.getElementById('hackathon-walkthrough')?.scrollIntoView({ behavior: 'smooth' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-100 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              See 2-Minute Demo Script
            </button>
          </div>

          {/* 1-Sentence Easy Summary Strip */}
          <div className="mt-7 rounded-2xl border border-violet-300/60 bg-gradient-to-r from-[#2E1065] via-[#4C1D95] to-[#701A75] p-5 text-white sm:p-6">
            <p className="text-xs font-semibold text-violet-200">In one simple sentence</p>
            <p className="mt-1.5 font-display text-lg font-bold leading-snug sm:text-xl">
              A kitchen posts extra food → our app finds the closest rider → the rider checks it is safe → a shelter gets warm meals on time.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs">
                <Clock className="h-4 w-4 shrink-0 text-fuchsia-200" aria-hidden="true" />
                <span><strong className="text-white">Fast pickup:</strong> Finds a rider in under 1 min</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs">
                <ShieldCheck className="h-4 w-4 shrink-0 text-fuchsia-200" aria-hidden="true" />
                <span><strong className="text-white">Safe food:</strong> 3-hour timer + QR Safety Passport</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs">
                <Leaf className="h-4 w-4 shrink-0 text-fuchsia-200" aria-hidden="true" />
                <span><strong className="text-white">Zero waste:</strong> Unsafe food goes to compost</span>
              </div>
            </div>
          </div>

          {/* 4 Visual Step Cards with Clear Flow & Try-It Buttons */}
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {t.howItWorks.steps.map((step, idx) => {
              const stepPhoto = STEP_IMAGES[idx] ?? STEP_IMAGES[0];
              const meta = STEP_META[idx] ?? STEP_META[0];
              return (
                <div key={step.num} className="relative flex flex-col">
                  <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-violet-200/80 bg-[#FAF8FC]">
                    <div className="relative aspect-[4/3] bg-violet-100">
                      <img
                        src={stepPhoto.src}
                        alt={stepPhoto.alt}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-3 top-3 rounded-lg bg-[#1D1530]/85 px-2.5 py-1 font-mono text-xs font-bold text-white backdrop-blur-sm">
                        Step {idx + 1}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                          <span className="text-violet-800">Who: {meta.who}</span>
                          <span className="text-fuchsia-800">{meta.timeHint}</span>
                        </div>
                        <h3 className="mt-2 font-display text-lg font-bold text-[#1D1530]">{step.title}</h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#5C5272]">{step.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigateWithDemoRole(meta.view, meta.role)}
                        className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-white px-3 py-2 text-xs font-semibold text-violet-900 transition-colors hover:bg-violet-50 whitespace-nowrap"
                      >
                        {meta.buttonLabel}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {idx < 3 && (
                    <ArrowRight
                      className="pointer-events-none absolute -right-[22px] top-1/2 hidden h-5 w-5 -translate-y-1/2 text-violet-400 lg:block"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Interactive Real-Life Example: Follow One Meal */}
          <div className="mt-8 rounded-2xl border border-violet-200 bg-violet-50/60 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-violet-700">Easy Real-Life Example</p>
                <h3 className="font-display text-lg font-bold text-[#1D1530]">
                  Follow One Meal: Veg Pulao & Paneer (10 kg · 40 meals)
                </h3>
              </div>
              <span className="rounded-lg bg-white px-3 py-1 font-mono text-xs font-semibold text-violet-900 border border-violet-200">
                Total time: 22 mins
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STORY_STEPS.map((s, idx) => {
                const selected = idx === activeStoryIdx;
                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setActiveStoryIdx(idx)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      selected
                        ? 'border-violet-700 bg-violet-700 text-white'
                        : 'border-violet-200 bg-white text-[#1D1530] hover:bg-violet-50'
                    }`}
                  >
                    <p className={`font-mono text-[11px] font-semibold ${selected ? 'text-fuchsia-200' : 'text-violet-700'}`}>
                      {s.time}
                    </p>
                    <p className="mt-0.5 text-xs font-bold">
                      {s.step}. {s.title}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid gap-3 rounded-xl border border-violet-200/80 bg-white p-4 sm:grid-cols-3 sm:items-center">
              <div>
                <p className="text-[11px] font-semibold text-violet-700">Who is doing it</p>
                <p className="mt-0.5 font-display text-base font-bold text-[#1D1530]">{activeStory.who}</p>
                <p className="mt-0.5 font-mono text-xs text-fuchsia-800">{activeStory.time}</p>
              </div>
              <div className="sm:border-l sm:border-violet-100 sm:pl-4">
                <p className="text-[11px] font-semibold text-[#5C5272]">What happens</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#1D1530]">{activeStory.action}</p>
              </div>
              <div className="sm:border-l sm:border-violet-100 sm:pl-4">
                <p className="text-[11px] font-semibold text-violet-700">What happens next</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#3B3054]">{activeStory.result}</p>
              </div>
            </div>
          </div>

          {/* 3 Simple "What Happens If...?" Answers */}
          <div className="mt-6 rounded-2xl border border-violet-200/80 bg-[#FAF8FC] p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#1D1530]">
                Common Questions (Easy to Explain)
              </h3>
              <p className="text-xs text-[#5C5272]">3 simple answers to keep everyone safe and food moving.</p>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {QUICK_ANSWERS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.question} className="rounded-xl border border-violet-200/70 bg-white p-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-800">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <h4 className="font-display text-sm font-bold text-[#1D1530]">{item.question}</h4>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#5C5272]">{item.answer}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Organized Feature Architecture & Matching Formula (3 Interactive Pillars) */}
      <section id="feature-architecture" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-violet-700">All Features</p>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#1D1530]">
              {t.features.title}
            </h2>
            <p className="mt-2 text-base text-[#5C5272]">{t.features.subtitle}</p>
          </div>
        </div>

        {/* Interactive Pillar Tabs */}
        <div
          role="tablist"
          aria-label="Platform Feature Pillars"
          className="mt-7 grid gap-2 rounded-2xl border border-violet-200/80 bg-white p-2 sm:grid-cols-3"
        >
          {FEATURE_PILLAR_GROUPS.map((pillar) => {
            const isSelected = pillar.id === activePillarId;
            return (
              <button
                key={pillar.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActivePillarId(pillar.id)}
                className={`rounded-xl px-4 py-3 text-left text-sm font-bold transition-colors ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#4C1D95] to-[#6D28D9] text-white'
                    : 'bg-[#FAF8FC] text-[#1D1530] hover:bg-violet-50'
                }`}
              >
                {pillar.label}
              </button>
            );
          })}
        </div>

        {/* Active Pillar Summary + 3 Visual Cards */}
        <div role="tabpanel" className="mt-6">
          <div className="rounded-2xl border border-violet-200/80 bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-violet-100 pb-4">
              <div>
                <h3 className="font-display text-xl font-bold text-[#1D1530]">{activePillar.headline}</h3>
                <p className="mt-1 text-sm text-[#5C5272]">{activePillar.summary}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {activePillar.features.map((feat) => (
                <article
                  key={feat.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-violet-200/80 bg-[#FAF8FC]"
                >
                  <div className="aspect-[4/3] bg-violet-100">
                    <img
                      src={feat.imageUrl}
                      alt={feat.imageAlt}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5C5272]">
                        <span className="font-semibold text-violet-800">{feat.subtitle}</span>
                        <span className="font-mono text-[11px] font-semibold text-fuchsia-800">
                          {feat.metricLabel}
                        </span>
                      </div>
                      <h4 className="mt-2 font-display text-lg font-bold text-[#1D1530]">{feat.title}</h4>
                      <p className="mt-2 text-sm leading-relaxed text-[#5C5272]">{feat.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateWithDemoRole(feat.targetView, ROLE_ENUM_FOR_VIEW[feat.targetView])}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-950 whitespace-nowrap"
                    >
                      {feat.actionLabel}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Weighted Matching Score Breakdown Strip */}
          <div className="mt-6 rounded-2xl border border-violet-300/60 bg-gradient-to-r from-[#2E1065] via-[#4C1D95] to-[#701A75] p-6 text-white">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-200">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  How We Pick the Best Rider
                </p>
                <p className="mt-1 font-mono text-sm text-white">
                  score = 40% Distance + 25% Time Left + 20% Bag Space + 15% Shelter Need
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-fuchsia-200">
                Search Area: 1 km → 3 km → 5 km (60s wait each)
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MATCHING_WEIGHTS.map((item) => (
                <div key={item.id} className="rounded-xl bg-white/10 p-3.5 backdrop-blur-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-violet-100">{item.label}</span>
                    <span className="font-mono text-lg font-bold tabular-nums text-white">{item.weightPct}%</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-violet-100/85">{item.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. High-Takeaway Parcel Recommendation Engine */}
      {takeawayRecommendations.length > 0 && (
        <section className="border-y border-violet-200/70 bg-white py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-violet-700">
                  Best Takeaway Picks
                </p>
                <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#1D1530]">
                  Food Boxes Picked Up Fastest
                </h2>
                <p className="mt-2 text-base text-[#5C5272]">
                  Sorted by how fast riders take them, how easy they are to carry, and what shelters need most.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateWithDemoRole('rider', UserRole.RIDER)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-900 whitespace-nowrap"
              >
                See Rider Pickup List
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {takeawayRecommendations.map((rec) => (
                <article
                  key={rec.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-violet-200/80 bg-[#FAF8FC]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-violet-100">
                    <img
                      src={rec.photoUrl}
                      alt={rec.sampleTitle}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5C5272]">
                        <span className="font-semibold text-violet-800">{rec.foodType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold tabular-nums text-fuchsia-800">
                          {rec.uptakeRatePct}% Taken
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-base font-bold text-[#1D1530]">
                        {rec.sampleTitle}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#5C5272]">
                        {rec.reason}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-violet-200/70 pt-3">
                      <div className="flex items-center justify-between text-xs text-[#5C5272]">
                        <span className="font-mono tabular-nums">
                          Score {rec.parcelScore} · {rec.avgPickupMinutes}m avg
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-violet-800">
                          {rec.estimatedParcels} packs
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateWithDemoRole(
                            rec.isLiveActive ? 'rider' : 'donor',
                            rec.isLiveActive ? UserRole.RIDER : UserRole.DONOR
                          )
                        }
                        className="mt-3 inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-violet-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-800 whitespace-nowrap"
                      >
                        <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        {rec.isLiveActive ? 'Accept This Pickup' : 'Post This Food Type'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. 4 Core Role Dashboards + 3 Dedicated Feature Dashboards */}
      <section id="hackathon-walkthrough" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-700">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            Dashboards & Demo Guide
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#1D1530]">
            4 Main Pages + 3 Extra Feature Pages
          </h2>
          <p className="mt-2 text-base text-[#5C5272]">
            Each big feature has its own simple, clean page that updates live. This makes it easy to use and easy to explain.
          </p>
        </div>

        {/* 4 Main Pages */}
        <p className="mt-8 text-xs font-bold text-violet-800">Main Role Pages</p>
        <div className="mt-3 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {ROLE_DIRECTORY.filter((r) => r.group === 'core').map((role) => (
            <div key={role.view} className="flex flex-col justify-between rounded-2xl border border-violet-200/80 bg-white p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-fuchsia-800">{role.stepNum}</span>
                  <span className="text-[#5C5272]">{role.whoUsesIt.split(',')[0]}</span>
                </div>
                <h3 className="mt-2 font-display text-lg font-bold text-[#1D1530]">{role.roleTitle}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#5C5272]">{role.whatHappens}</p>
              </div>
              <div className="mt-4 border-t border-violet-100 pt-3">
                <p className="text-[11px] font-medium text-violet-900">Outcome: {role.liveOutcome}</p>
                <button
                  type="button"
                  onClick={() => onNavigateWithDemoRole(role.view, ROLE_ENUM_FOR_VIEW[role.view])}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-[#FAF8FC] px-3 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-100 whitespace-nowrap"
                >
                  {role.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* 3 Extra Feature Pages */}
        <p className="mt-8 text-xs font-bold text-fuchsia-800">Extra Feature Pages</p>
        <div className="mt-3 grid gap-5 md:grid-cols-3">
          {ROLE_DIRECTORY.filter((r) => r.group === 'feature').map((role) => (
            <div key={role.view} className="flex flex-col justify-between rounded-2xl border border-fuchsia-200/80 bg-white p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-violet-800">{role.stepNum}</span>
                  <span className="text-[#5C5272]">{role.whoUsesIt.split(',')[0]}</span>
                </div>
                <h3 className="mt-2 font-display text-lg font-bold text-[#1D1530]">{role.roleTitle}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#5C5272]">{role.whatHappens}</p>
              </div>
              <div className="mt-4 border-t border-violet-100 pt-3">
                <p className="text-[11px] font-medium text-fuchsia-900">Outcome: {role.liveOutcome}</p>
                <button
                  type="button"
                  onClick={() => onNavigateWithDemoRole(role.view, ROLE_ENUM_FOR_VIEW[role.view])}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
                >
                  {role.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* 2-Minute Wedding Rescue Demo Script */}
        <div className="mt-8 rounded-2xl border border-violet-200/80 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1D1530]">
                2-Minute Wedding Demo Guide
              </h3>
              <p className="text-xs text-[#5C5272]">
                Easy talking points with one-click buttons to open each live page.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateWithDemoRole('donor', UserRole.DONOR)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Start Demo at Step 1
            </button>
          </div>

          <div className="mt-4 divide-y divide-violet-100">
            {HACKATHON_DEMO_STEPS.map((item) => (
              <div key={item.stepNum} className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                <div className="max-w-3xl">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-fuchsia-800">{item.stepNum}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-display text-sm font-bold text-[#1D1530]">{item.title}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C5272]">{item.speakerNote}</p>
                  <p className="mt-1 text-[11px] font-medium text-violet-800">Try this: {item.liveActionHint}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateWithDemoRole(item.targetView, ROLE_ENUM_FOR_VIEW[item.targetView])}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-[#FAF8FC] px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-100 whitespace-nowrap shrink-0"
                >
                  Open {item.targetView.toUpperCase()}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Public Impact Wall & Testimonials */}
      <section className="border-y border-violet-200/70 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#1D1530]">
                {t.impactWall.title}
              </h2>
              <p className="mt-2 text-base text-[#5C5272]">{t.impactWall.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateWithDemoRole('admin', UserRole.ADMIN)}
              className="text-sm font-semibold text-violet-700 hover:text-violet-900"
            >
              Open City Map →
            </button>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {impactWall.slice(0, 6).map((entry) => (
              <div key={entry.id} className="rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#5C5272]">
                  <span>{entry.displayDonor}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold tabular-nums text-violet-800">
                    {entry.mealsRescued} meals
                  </span>
                </div>
                <h3 className="mt-2 font-display text-base font-bold text-[#1D1530]">{entry.foodSummary}</h3>
                <p className="mt-2 text-xs text-[#5C5272]">
                  Delivered to <strong className="text-[#1D1530]">{entry.ngoName}</strong> by {entry.riderName}
                </p>
                <p className="mt-2 font-mono text-xs tabular-nums text-[#5C5272]">
                  {entry.kgSaved} kg saved · {new Date(entry.deliveredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#1D1530]">
            {t.testimonials.title}
          </h2>
          <p className="mt-2 text-base text-[#5C5272]">{t.testimonials.subtitle}</p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {testimonials.map((item) => (
            <blockquote key={item.id} className="flex flex-col justify-between rounded-2xl border border-violet-200/80 bg-white p-6">
              <div>
                <p className="font-mono text-xs font-semibold text-violet-700">{item.outcomeMetric}</p>
                <p className="mt-3 text-sm leading-relaxed text-[#3B3054]">“{item.quote}”</p>
              </div>
              <footer className="mt-5 border-t border-violet-100 pt-4">
                <p className="font-display text-sm font-bold text-[#1D1530]">{item.name}</p>
                <p className="text-xs text-[#5C5272]">
                  {item.role} · {item.organization}
                </p>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-violet-200/70 bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-display text-lg font-bold text-violet-800">AnnaDaan Rush</p>
            <p className="mt-1 text-xs text-[#5C5272]">
              Live food sharing connecting kitchens, wedding halls, riders, and shelters.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#5C5272]">
            <button type="button" onClick={() => onNavigateWithDemoRole('donor', UserRole.DONOR)} className="hover:text-[#1D1530]">
              Donate Food
            </button>
            <button type="button" onClick={() => onNavigateWithDemoRole('rider', UserRole.RIDER)} className="hover:text-[#1D1530]">
              Rider Page
            </button>
            <button type="button" onClick={() => onNavigateWithDemoRole('ngo', UserRole.NGO)} className="hover:text-[#1D1530]">
              Shelters
            </button>
            <button type="button" onClick={() => onNavigateWithDemoRole('admin', UserRole.ADMIN)} className="hover:text-[#1D1530]">
              Admin
            </button>
            <span className="inline-flex items-center gap-1 text-violet-700">
              <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
              Zero Waste · {stats.zeroWasteKgDiverted} kg composted
            </span>
            <span className="inline-flex items-center gap-1 text-violet-800">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              3h Safety Passport
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
