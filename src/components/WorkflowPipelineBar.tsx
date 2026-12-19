import React from 'react';
import { ChevronRight } from 'lucide-react';
import { buildPipelineStages, WorkflowStageId } from '../shared/architecture';
import {
  DispatchOffer,
  DispatchOfferStatus,
  Donation,
  DonationStatus,
  FoodQualityQuery,
  NgoSpot,
} from '../shared/types';

interface WorkflowPipelineBarProps {
  activeStage: WorkflowStageId;
  donations: Donation[];
  offers: DispatchOffer[];
  ngoSpots: NgoSpot[];
  qualityQueries?: FoodQualityQuery[];
  takeawayFormatsCount?: number;
  compostPartnersCount?: number;
  onSwitchStage: (stage: WorkflowStageId) => void;
}

export const WorkflowPipelineBar: React.FC<WorkflowPipelineBarProps> = ({
  activeStage,
  donations,
  offers,
  ngoSpots,
  qualityQueries = [],
  takeawayFormatsCount = 4,
  compostPartnersCount = 2,
  onSwitchStage,
}) => {
  const activeDonationsCount = donations.filter(
    (d) =>
      d.status === DonationStatus.DISPATCHING ||
      d.status === DonationStatus.ACCEPTED ||
      d.status === DonationStatus.PICKED_UP
  ).length;
  const pendingOffersCount = offers.filter((o) => o.status === DispatchOfferStatus.PENDING).length;
  const acceptingSheltersCount = ngoSpots.filter((s) => s.acceptingDeliveries).length;
  const deliveredDonationsCount = donations.filter((d) => d.status === DonationStatus.DELIVERED).length;
  const openQualityGapsCount = qualityQueries.filter((q) => q.status === 'open').length;

  const stages = buildPipelineStages({
    activeDonationsCount,
    pendingOffersCount,
    acceptingSheltersCount,
    deliveredDonationsCount,
    openQualityGapsCount,
    takeawayFormatsCount,
    compostPartnersCount,
  });

  const coreStages = stages.filter((s) => s.group === 'core');
  const featureStages = stages.filter((s) => s.group === 'feature');

  return (
    <nav
      aria-label="Live Food Rescue Workflow Stages"
      className="mb-6 space-y-2 rounded-2xl border border-violet-200/80 bg-white p-2.5"
    >
      {/* Row 1: Core Role Dashboards */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {coreStages.map((stage, idx) => {
          const isCurrent = stage.view === activeStage;
          return (
            <button
              key={stage.view}
              type="button"
              onClick={() => onSwitchStage(stage.view)}
              aria-current={isCurrent ? 'step' : undefined}
              className={`group flex items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left transition-colors ${
                isCurrent
                  ? 'bg-gradient-to-r from-[#4C1D95] to-[#6D28D9] text-white'
                  : 'bg-[#FAF8FC] text-[#1D1530] hover:bg-violet-50'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <span className={`font-mono ${isCurrent ? 'text-violet-200' : 'text-violet-700'}`}>
                    {stage.stepNum}
                  </span>
                  <span className={isCurrent ? 'text-violet-200' : 'text-[#5C5272]'}>·</span>
                  <span className={`font-mono tabular-nums ${isCurrent ? 'text-violet-100' : 'text-[#5C5272]'}`}>
                    {stage.metricText}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs font-bold">{stage.label}</p>
              </div>
              {idx < coreStages.length - 1 && (
                <ChevronRight
                  className={`h-4 w-4 shrink-0 ${
                    isCurrent ? 'text-violet-200' : 'text-violet-400 group-hover:text-violet-700'
                  }`}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Row 2: Dedicated Feature Dashboards */}
      <div className="grid gap-2 border-t border-violet-100 pt-2 sm:grid-cols-3">
        {featureStages.map((stage) => {
          const isCurrent = stage.view === activeStage;
          return (
            <button
              key={stage.view}
              type="button"
              onClick={() => onSwitchStage(stage.view)}
              aria-current={isCurrent ? 'page' : undefined}
              className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left transition-colors ${
                isCurrent
                  ? 'bg-gradient-to-r from-[#701A75] to-[#6D28D9] text-white'
                  : 'border border-violet-100 bg-white text-[#1D1530] hover:bg-fuchsia-50/60'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`font-mono text-[10px] font-bold ${
                    isCurrent ? 'text-fuchsia-200' : 'text-fuchsia-800'
                  }`}
                >
                  {stage.stepNum}
                </span>
                <span className="truncate text-xs font-bold">{stage.label}</span>
              </div>
              <span
                className={`shrink-0 font-mono text-[11px] tabular-nums ${
                  isCurrent ? 'text-violet-100' : 'text-[#5C5272]'
                }`}
              >
                {stage.metricText}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
