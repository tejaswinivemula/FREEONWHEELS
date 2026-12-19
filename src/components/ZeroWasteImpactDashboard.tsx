import React, { useMemo, useState } from 'react';
import { Award, Download, HeartHandshake, Leaf, ShieldCheck } from 'lucide-react';
import { WorkflowStageId } from '../shared/architecture';
import {
  CompostPartner,
  DispatchOffer,
  Donation,
  DonationStatus,
  FoodQualityQuery,
  ImpactWallEntry,
  LivePlatformStats,
  NgoSpot,
} from '../shared/types';
import { downloadImpactCertificatePdf } from '../utils/certificatePdf';
import { WorkflowPipelineBar } from './WorkflowPipelineBar';

interface ZeroWasteImpactDashboardProps {
  stats: LivePlatformStats;
  donations: Donation[];
  offers: DispatchOffer[];
  ngoSpots: NgoSpot[];
  compostPartners: CompostPartner[];
  impactWall: ImpactWallEntry[];
  qualityQueries: FoodQualityQuery[];
  onCompostFallback: (donationId: string) => Promise<void>;
  onSwitchStage: (stage: WorkflowStageId) => void;
}

export const ZeroWasteImpactDashboard: React.FC<ZeroWasteImpactDashboardProps> = ({
  stats,
  donations,
  offers,
  ngoSpots,
  compostPartners,
  impactWall,
  qualityQueries,
  onCompostFallback,
  onSwitchStage,
}) => {
  const [wallFilter, setWallFilter] = useState<'all' | 'named' | 'anon'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const deliveredDonations = useMemo(
    () => donations.filter((d) => d.status === DonationStatus.DELIVERED),
    [donations]
  );

  const compostEligible = useMemo(
    () =>
      donations.filter(
        (d) => d.status === DonationStatus.DISPATCHING || d.status === DonationStatus.ACCEPTED
      ),
    [donations]
  );

  const compostRouted = useMemo(
    () => donations.filter((d) => d.status === DonationStatus.COMPOST_ROUTED),
    [donations]
  );

  const filteredWall = useMemo(() => {
    if (wallFilter === 'all') return impactWall;
    if (wallFilter === 'anon') return impactWall.filter((e) => e.displayDonor.toLowerCase().includes('anonymous'));
    return impactWall.filter((e) => !e.displayDonor.toLowerCase().includes('anonymous'));
  }, [impactWall, wallFilter]);

  const co2AvoidedKg = Math.round(stats.totalKgSaved * 2.5);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <WorkflowPipelineBar
        activeStage="impact"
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
            Compost & Impact
          </h1>
          <p className="mt-1 text-sm text-[#5C5272]">
            Compost and animal-feed partners, PDF certificates, and the community impact wall.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSwitchStage('admin')}
          className="rounded-lg border border-violet-300 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-100 whitespace-nowrap"
        >
          Open Admin Page
        </button>
      </div>

      {/* Impact Hero Banner */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-violet-300/60 bg-gradient-to-br from-[#2E1065] via-[#4C1D95] to-[#701A75] text-white">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="p-6 lg:col-span-8">
            <div className="flex items-center gap-2 text-xs font-semibold text-violet-200">
              <Leaf className="h-4 w-4" aria-hidden="true" />
              <span>Zero Food Waste & Clean Planet</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold">
              No food goes in the trash — good food feeds people, scraps help soil
            </h2>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                <p className="text-[11px] text-violet-200">Meals Shared</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums">
                  {stats.totalMealsRescued.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                <p className="text-[11px] text-violet-200">Food Saved</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums">
                  {stats.totalKgSaved.toLocaleString('en-IN')} kg
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                <p className="text-[11px] text-violet-200">Sent to Compost</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-fuchsia-200">
                  {stats.zeroWasteKgDiverted} kg
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3">
                <p className="text-[11px] text-violet-200">CO₂ Saved</p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums">
                  {co2AvoidedKg.toLocaleString('en-IN')} kg
                </p>
              </div>
            </div>
          </div>
          <div className="relative hidden min-h-[200px] lg:col-span-4 lg:block">
            <img
              src="/src/assets/images/compost_lilac_zero_waste_1797605429106.jpg"
              alt="Eco boxes and purple planters used for compost"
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

      {/* Split: Certificates Vault & Compost Recovery Network */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Left: PDF Impact Certificates Vault */}
        <section className="rounded-2xl border border-violet-200/80 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
                <Award className="h-5 w-5 text-violet-700" aria-hidden="true" />
                PDF Certificates
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5272]">
                Download a thank-you PDF certificate after a food delivery is complete.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-violet-800">
              {deliveredDonations.length} ready
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {deliveredDonations.length === 0 ? (
              <p className="rounded-xl border border-dashed border-violet-200 p-6 text-center text-xs text-[#5C5272]">
                Finish a delivery on the Rider page to unlock a PDF certificate.
              </p>
            ) : (
              deliveredDonations.map((don) => (
                <div
                  key={don.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={don.photoUrl || '/src/assets/images/feature_lilac_impact_certificate_1797606082681.jpg'}
                      alt={don.foodTitle}
                      referrerPolicy="no-referrer"
                      className="h-14 w-16 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-semibold text-violet-800">
                        {don.passportCode} · {don.isAnonymous ? 'Anonymous Donor' : don.donorOrg}
                      </p>
                      <h3 className="truncate text-sm font-bold text-[#1D1530]">{don.foodTitle}</h3>
                      <p className="text-xs text-[#5C5272]">
                        {don.quantityKg} kg ({don.platesEstimate} meals) · Delivered to {don.targetNgoName ?? 'Shelter'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      downloadImpactCertificatePdf(don);
                      setNotice(`Downloaded PDF certificate for ${don.passportCode}.`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download PDF
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Right: Zero-Waste Compost & Animal-Feed Recovery */}
        <section className="rounded-2xl border border-violet-200/80 bg-white p-6 lg:col-span-5">
          <div className="aspect-[16/9] overflow-hidden rounded-xl bg-violet-100">
            <img
              src="/src/assets/images/feature_lilac_impact_certificate_1797606082681.jpg"
              alt="Thank-you certificate next to packed food boxes"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <h2 className="mt-4 flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
            <ShieldCheck className="h-5 w-5 text-purple-700" aria-hidden="true" />
            Compost & Animal-Feed Partners
          </h2>
          <p className="mt-0.5 text-xs text-[#5C5272]">
            Food that is too old or unsafe to eat goes to trusted compost and animal-feed farms instead of the trash.
          </p>

          <div className="mt-4 space-y-2.5">
            {compostPartners.map((partner) => (
              <div key={partner.id} className="rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-3.5 text-xs">
                <p className="font-bold text-[#1D1530]">{partner.name}</p>
                <p className="mt-0.5 text-[#5C5272]">
                  {partner.type} · {partner.address}
                </p>
              </div>
            ))}
          </div>

          {compostEligible.length > 0 && (
            <div className="mt-4 border-t border-violet-100 pt-4">
              <p className="text-xs font-bold text-violet-900">Send Food to Compost</p>
              <div className="mt-2 space-y-2">
                {compostEligible.slice(0, 2).map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#FAF8FC] p-2.5 text-xs">
                    <span className="truncate font-medium text-[#1D1530]">
                      {d.passportCode} · {d.quantityKg} kg
                    </span>
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={async () => {
                        setBusyId(d.id);
                        try {
                          await onCompostFallback(d.id);
                          setNotice(`Sent ${d.passportCode} to the nearest compost partner.`);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-fuchsia-300 bg-fuchsia-50 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-900 hover:bg-fuchsia-100 whitespace-nowrap"
                    >
                      <Leaf className="h-3 w-3" aria-hidden="true" />
                      Send to Compost
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {compostRouted.length > 0 && (
            <div className="mt-4 border-t border-violet-100 pt-3">
              <p className="text-xs font-bold text-[#1D1530]">Sent to Compost ({compostRouted.length})</p>
              <div className="mt-1.5 space-y-1.5 text-xs text-[#5C5272]">
                {compostRouted.map((c) => (
                  <p key={c.id}>
                    <span className="font-mono font-semibold text-purple-800">{c.passportCode}</span> · {c.quantityKg} kg →{' '}
                    {c.compostPartnerName ?? 'Compost Partner'}
                  </p>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Public Impact Wall */}
      <section className="mt-8 rounded-2xl border border-violet-200/80 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1530]">
              <HeartHandshake className="h-5 w-5 text-violet-700" aria-hidden="true" />
              Community Impact Wall
            </h2>
            <p className="mt-0.5 text-xs text-[#5C5272]">
              Recent deliveries shared live. Donors can choose to stay anonymous.
            </p>
          </div>
          <div className="flex rounded-lg bg-violet-50 p-0.5 text-xs">
            {(['all', 'named', 'anon'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setWallFilter(f)}
                className={`rounded-md px-2.5 py-1 font-semibold whitespace-nowrap ${
                  wallFilter === f ? 'bg-white text-violet-900 shadow-sm' : 'text-[#5C5272]'
                }`}
              >
                {f === 'all' ? 'All Deliveries' : f === 'named' ? 'Named Donors' : 'Anonymous'}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredWall.map((entry) => (
            <article key={entry.id} className="rounded-xl border border-violet-200/80 bg-[#FAF8FC] p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C5272]">
                <span className="font-semibold text-violet-800">{entry.displayDonor}</span>
                <span className="font-mono font-bold tabular-nums text-fuchsia-800">
                  {entry.mealsRescued} meals
                </span>
              </div>
              <h3 className="mt-2 font-display text-sm font-bold text-[#1D1530]">{entry.foodSummary}</h3>
              <p className="mt-1.5 text-xs text-[#5C5272]">
                Delivered to <strong className="text-[#1D1530]">{entry.ngoName}</strong> by {entry.riderName}
              </p>
              <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#5C5272]">
                {entry.kgSaved} kg saved · {new Date(entry.deliveredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
