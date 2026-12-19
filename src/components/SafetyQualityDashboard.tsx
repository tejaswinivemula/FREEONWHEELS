import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  MessageCircle,
  QrCode,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { WorkflowStageId } from '../shared/architecture';
import { minutesUntilExpiry } from '../shared/matching';
import {
  ChatMessage,
  CompostPartner,
  DispatchOffer,
  Donation,
  FoodQualityQuery,
  NgoSpot,
  QualityGapCategory,
  UserAccount,
  UserRole,
} from '../shared/types';
import { WorkflowPipelineBar } from './WorkflowPipelineBar';

interface SafetyQualityDashboardProps {
  currentUser: UserAccount | null;
  donations: Donation[];
  offers: DispatchOffer[];
  ngoSpots: NgoSpot[];
  compostPartners: CompostPartner[];
  qualityQueries: FoodQualityQuery[];
  chatMessages: ChatMessage[];
  onAskQualityQuery: (donationId: string, gapCategory: QualityGapCategory, question: string) => Promise<void>;
  onReplyQualityQuery: (queryId: string, reply: string) => Promise<void>;
  onOpenChat: (donation: Donation, role: UserRole.DONOR | UserRole.RIDER) => void;
  onOpenPassport: (donation: Donation) => void;
  onSwitchStage: (stage: WorkflowStageId) => void;
}

export const SafetyQualityDashboard: React.FC<SafetyQualityDashboardProps> = ({
  donations,
  offers,
  ngoSpots,
  compostPartners,
  qualityQueries,
  chatMessages,
  onAskQualityQuery,
  onReplyQualityQuery,
  onOpenChat,
  onOpenPassport,
  onSwitchStage,
}) => {
  const [nowMs, setNowMs] = useState(Date.now());
  const [search, setSearch] = useState('');
  const [queryFilter, setQueryFilter] = useState<'all' | 'open' | 'answered'>('all');
  const [newDonationId, setNewDonationId] = useState(donations[0]?.id ?? '');
  const [newCategory, setNewCategory] = useState<QualityGapCategory>('Allergens & Ingredients');
  const [newQuestion, setNewQuestion] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const openCount = qualityQueries.filter((q) => q.status === 'open').length;
  const resolvedCount = qualityQueries.filter((q) => q.status === 'answered').length;

  const filteredDonations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return donations.filter((d) => {
      if (!q) return true;
      return (
        d.passportCode.toLowerCase().includes(q) ||
        d.foodTitle.toLowerCase().includes(q) ||
        d.donorOrg.toLowerCase().includes(q)
      );
    });
  }, [donations, search]);

  const filteredQueries = useMemo(() => {
    return qualityQueries.filter((q) => {
      if (queryFilter !== 'all' && q.status !== queryFilter) return false;
      return true;
    });
  }, [qualityQueries, queryFilter]);

  const selectedAskDonationId = newDonationId || donations[0]?.id || '';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <WorkflowPipelineBar
        activeStage="safety"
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
            Safety & Chat
          </h1>
          <p className="mt-1 text-sm text-[#5C5272]">
            One place for 3-hour QR Safety Passports, food questions, and live Donor–Rider chats.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSwitchStage('rider')}
          className="rounded-lg border border-violet-300 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-100 whitespace-nowrap"
        >
          Back to Rider Page
        </button>
      </div>

      {/* Hero Banner */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-violet-300/60 bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#701A75] text-white">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="p-6 lg:col-span-8">
            <div className="flex items-center gap-2 text-xs font-semibold text-violet-200">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Food Safety Checks & Tracking</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold">
              Every food order is checked before it reaches a shelter
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-violet-100/90">
              Riders and kitchens ask and answer questions about allergies, heat, spice, and packing right away. Each order also has a 3-hour freshness timer.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                <p className="text-[11px] text-violet-200">QR Passports</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums">{donations.length}</p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                <p className="text-[11px] text-violet-200">Open Questions</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-fuchsia-200">{openCount}</p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                <p className="text-[11px] text-violet-200">Answered</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums">{resolvedCount}</p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                <p className="text-[11px] text-violet-200">Chat Messages</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums">{chatMessages.length}</p>
              </div>
            </div>
          </div>
          <div className="relative hidden min-h-[200px] lg:col-span-4 lg:block">
            <img
              src="/src/assets/images/feature_lilac_safety_passport_1797606080998.jpg"
              alt="Food Safety Passport QR code with digital food probe thermometer"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-transparent via-[#2E1065]/30 to-[#2E1065]" />
          </div>
        </div>
      </section>

      {notice && (
        <div role="status" className="mt-5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-medium text-violet-950">
          {notice}
        </div>
      )}

      {/* Main Grid: Quality Info Gap Center + Live Chat Hub */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Left: Food Quality Info Gap Q&A Center */}
        <section className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-violet-200/80 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
                  <HelpCircle className="h-5 w-5 text-fuchsia-700" aria-hidden="true" />
                  Food Safety Questions
                </h2>
                <p className="mt-0.5 text-xs text-[#5C5272]">
                  Riders can ask missing food questions, and donors or admins can reply right away.
                </p>
              </div>
              <div className="flex rounded-lg bg-violet-50 p-0.5 text-xs">
                {(['all', 'open', 'answered'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setQueryFilter(f)}
                    className={`rounded-md px-2.5 py-1 font-semibold capitalize whitespace-nowrap ${
                      queryFilter === f ? 'bg-white text-violet-900 shadow-sm' : 'text-[#5C5272]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* Raise New Food Quality Question */}
            {donations.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!selectedAskDonationId || newQuestion.trim().length < 5) return;
                  setBusyKey('ask-new');
                  try {
                    await onAskQualityQuery(selectedAskDonationId, newCategory, newQuestion.trim());
                    setNewQuestion('');
                    setNotice('Your food question was sent to the donor and admin.');
                  } finally {
                    setBusyKey(null);
                  }
                }}
                className="mt-4 rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-4 space-y-3"
              >
                <p className="text-xs font-bold text-violet-900">Ask a Food Question</p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <select
                    aria-label="Select food order"
                    value={selectedAskDonationId}
                    onChange={(e) => setNewDonationId(e.target.value)}
                    className="rounded-lg border border-violet-200 bg-white px-2.5 py-2 text-xs font-medium text-[#1D1530]"
                  >
                    {donations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.passportCode} · {d.foodTitle.slice(0, 34)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Select question topic"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as QualityGapCategory)}
                    className="rounded-lg border border-violet-200 bg-white px-2.5 py-2 text-xs font-medium text-[#1D1530]"
                  >
                    <option value="Allergens & Ingredients">Allergens & Ingredients</option>
                    <option value="Cooking Time & Temp">Cooking Time & Temp</option>
                    <option value="Spice Level (Kids/Elders)">Spice Level (Kids/Elders)</option>
                    <option value="Storage & Packaging">Storage & Packaging</option>
                    <option value="Other Hygiene Info">Other Hygiene Info</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value)}
                    placeholder="e.g., Are there cashews or peanuts in the paneer gravy?"
                    className="min-w-[200px] flex-1 rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs focus:border-violet-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busyKey === 'ask-new' || newQuestion.trim().length < 5}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Send Question
                  </button>
                </div>
              </form>
            )}

            {/* Queries List */}
            <div className="mt-5 space-y-3">
              {filteredQueries.length === 0 ? (
                <p className="rounded-xl border border-dashed border-violet-200 p-5 text-center text-xs text-[#5C5272]">
                  No questions match this filter.
                </p>
              ) : (
                filteredQueries.map((q) => {
                  const don = donations.find((d) => d.id === q.donationId);
                  return (
                    <div
                      key={q.id}
                      className={`rounded-xl border p-4 text-xs ${
                        q.status === 'open'
                          ? 'border-fuchsia-200 bg-fuchsia-50/50'
                          : 'border-violet-200/80 bg-[#FAF8FC]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C5272]">
                        <span>
                          <strong className="text-[#1D1530]">{q.riderName}</strong> ·{' '}
                          <span className="font-mono font-semibold text-violet-800">{don?.passportCode ?? q.donationId}</span>{' '}
                          · {q.gapCategory}
                        </span>
                        <span className={q.status === 'answered' ? 'font-semibold text-violet-800' : 'font-semibold text-fuchsia-800'}>
                          {q.status === 'answered' ? 'Answered' : 'Needs Answer'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-[#1D1530]">{q.question}</p>

                      {q.status === 'answered' && q.donorReply ? (
                        <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-violet-100/70 px-3 py-2 text-violet-950">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-700" aria-hidden="true" />
                          <span>
                            <strong>Answer:</strong> {q.donorReply}
                          </span>
                        </div>
                      ) : (
                        <div className="mt-3 space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'Nut-free & mild spice — safe for orphanage kids',
                              'Held hot at 68°C in sealed steel trays',
                              'Veg & non-veg packed separately with labels',
                            ].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setReplyDrafts((prev) => ({ ...prev, [q.id]: preset }))}
                                className="rounded border border-violet-200 bg-white px-2 py-1 text-[11px] text-[#3B3054] hover:bg-violet-50"
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              aria-label={`Reply for ${q.id}`}
                              value={replyDrafts[q.id] ?? ''}
                              onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                              placeholder="Write a clear answer for the rider..."
                              className="min-w-[180px] flex-1 rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs focus:border-violet-700 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busyKey === q.id || (replyDrafts[q.id] ?? '').trim().length < 2}
                              onClick={async () => {
                                const text = (replyDrafts[q.id] ?? '').trim();
                                if (text.length < 2) return;
                                setBusyKey(q.id);
                                try {
                                  await onReplyQualityQuery(q.id, text);
                                  setReplyDrafts((prev) => ({ ...prev, [q.id]: '' }));
                                  setNotice('Answer sent to the rider.');
                                } finally {
                                  setBusyKey(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50 whitespace-nowrap"
                            >
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                              Send Reply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        {/* Right: Donor-Rider Live Chat Hub */}
        <section className="rounded-2xl border border-violet-200/80 bg-white p-6 lg:col-span-5">
          <div className="aspect-[16/9] overflow-hidden rounded-xl bg-violet-100">
            <img
              src="/src/assets/images/feature_lilac_live_chat_1797606085468.jpg"
              alt="Kitchen staff chatting with riders about sealed food boxes"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <h2 className="mt-4 flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
            <MessageCircle className="h-5 w-5 text-violet-700" aria-hidden="true" />
            Live Donor–Rider Chat
          </h2>
          <p className="mt-0.5 text-xs text-[#5C5272]">
            Open any food chat as the Donor or the Rider to test live messaging.
          </p>

          <div className="mt-4 divide-y divide-violet-100">
            {donations.map((don) => {
              const msgs = chatMessages.filter((m) => m.donationId === don.id);
              const lastMsg = msgs[msgs.length - 1];
              return (
                <div key={don.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold text-violet-800">
                        {don.passportCode} · {msgs.length} msg{msgs.length === 1 ? '' : 's'}
                      </p>
                      <p className="truncate text-sm font-bold text-[#1D1530]">{don.foodTitle}</p>
                      {lastMsg ? (
                        <p className="mt-0.5 truncate text-xs text-[#5C5272]">
                          Last ({lastMsg.senderRole}): “{lastMsg.message}”
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-[#5C5272]">No messages yet — say hello</p>
                      )}
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenChat(don, UserRole.DONOR)}
                      className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-900 hover:bg-violet-100 whitespace-nowrap"
                    >
                      Chat as Donor
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChat(don, UserRole.RIDER)}
                      className="rounded-lg bg-violet-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
                    >
                      Chat as Rider
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* QR Food Safety Passport Vault */}
      <section className="mt-8 rounded-2xl border border-violet-200/80 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
              <QrCode className="h-5 w-5 text-violet-700" aria-hidden="true" />
              QR Food Safety Passports
            </h2>
            <p className="mt-0.5 text-xs text-[#5C5272]">
              Every food order has its own QR code, cooking time, photo, and 3-hour freshness timer.
            </p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5C5272]" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search safety passports"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search passport or donor..."
              className="rounded-lg border border-violet-200 bg-[#FAF8FC] py-1.5 pl-8 pr-3 text-xs text-[#1D1530] focus:border-violet-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDonations.map((don) => {
            const minsLeft = minutesUntilExpiry(don.safeUntil, nowMs);
            return (
              <article
                key={don.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-violet-200/80 bg-[#FAF8FC]"
              >
                <div className="relative aspect-[16/9] bg-violet-100">
                  <img
                    src={don.photoUrl || '/src/assets/images/feature_lilac_safety_passport_1797606080998.jpg'}
                    alt={don.foodTitle}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-violet-800">{don.passportCode}</span>
                      <span className="font-semibold text-fuchsia-800">{don.dietaryType}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-sm font-bold text-[#1D1530]">{don.foodTitle}</h3>
                    <p className="mt-1 text-xs text-[#5C5272]">
                      {don.isAnonymous ? 'Anonymous Donor' : don.donorOrg} · {don.quantityKg} kg ({don.platesEstimate} meals)
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-violet-200/70 pt-3">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-violet-900">
                      <Clock className="h-3.5 w-3.5 text-fuchsia-700" aria-hidden="true" />
                      {minsLeft > 0 ? `${minsLeft}m safe` : 'Expired'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenPassport(don)}
                      className="inline-flex items-center gap-1 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
                    >
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      Open QR
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
