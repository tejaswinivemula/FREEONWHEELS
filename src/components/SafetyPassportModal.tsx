import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Clock, Download, ShieldCheck, X } from 'lucide-react';
import { Donation, FoodQualityQuery } from '../shared/types';
import { downloadImpactCertificatePdf } from '../utils/certificatePdf';

interface SafetyPassportModalProps {
  donation: Donation | null;
  qualityQueries?: FoodQualityQuery[];
  onClose: () => void;
}

export const SafetyPassportModal: React.FC<SafetyPassportModalProps> = ({
  donation,
  qualityQueries = [],
  onClose,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [remainingText, setRemainingText] = useState<string>('');

  useEffect(() => {
    if (!donation) return;
    const payload = JSON.stringify({
      passport: donation.passportCode,
      donor: donation.isAnonymous ? 'Anonymous' : donation.donorOrg,
      food: donation.foodTitle,
      kg: donation.quantityKg,
      preparedAt: donation.preparedAt,
      safeUntil: donation.safeUntil,
      status: donation.status,
    });
    QRCode.toDataURL(payload, {
      width: 168,
      margin: 1,
      color: { dark: '#1D1530', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [donation]);

  useEffect(() => {
    if (!donation) return;
    const updateTimer = () => {
      const diffMs = new Date(donation.safeUntil).getTime() - Date.now();
      if (diffMs <= 0) {
        setRemainingText('Time Over (Not Safe)');
        return;
      }
      const hrs = Math.floor(diffMs / 3_600_000);
      const mins = Math.floor((diffMs % 3_600_000) / 60_000);
      const secs = Math.floor((diffMs % 60_000) / 1000);
      setRemainingText(`${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [donation]);

  if (!donation) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="passport-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-violet-700">QR Record · {donation.passportCode}</p>
            <h2 id="passport-modal-title" className="mt-1 font-display text-xl font-bold text-[#1D1530]">
              Safety Passport
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Food Safety Passport"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-[168px_1fr]">
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${donation.passportCode}`}
                className="h-36 w-36 rounded-md"
              />
            ) : (
              <div className="flex h-36 w-36 items-center justify-center text-xs text-slate-500">
                Generating QR
              </div>
            )}
            <span className="mt-2 font-mono text-xs text-slate-700">{donation.passportCode}</span>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">{donation.foodTitle}</h3>
              <p className="mt-0.5 text-sm text-slate-600">
                {donation.isAnonymous ? 'Anonymous Donor' : donation.donorOrg} · {donation.quantityKg} kg ·{' '}
                {donation.platesEstimate} plates
              </p>
            </div>

            <div className="rounded-xl border border-fuchsia-200 bg-fuchsia-50/70 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-fuchsia-900">
                <Clock className="h-4 w-4" />
                3h Safety Timer
              </div>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-fuchsia-950">{remainingText}</p>
              <p className="text-xs text-fuchsia-900">
                Cooked {new Date(donation.preparedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ·
                Use by {new Date(donation.safeUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#5C5272]">
              <ShieldCheck className="h-4 w-4 text-violet-700" />
              <span>
                {donation.safetyChecklist
                  ? 'Rider checked heat, boxes, and freshness'
                  : 'Waiting for rider food safety check'}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <img
            src={donation.dropoffPhotoUrl || donation.photoUrl}
            alt={donation.foodTitle}
            referrerPolicy="no-referrer"
            className="h-48 w-full object-cover"
          />
          <div className="flex items-center justify-between bg-white px-4 py-2 text-xs text-slate-600">
            <span>{donation.dropoffPhotoUrl ? 'Photo Proof (Delivery)' : 'Photo Proof (Kitchen)'}</span>
            <span className="font-mono">{new Date(donation.createdAt).toLocaleString()}</span>
          </div>
        </div>

        {qualityQueries.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs font-bold text-slate-900">Food Questions</p>
            <div className="mt-2 space-y-2">
              {qualityQueries.map((q) => (
                <div key={q.id} className="rounded-lg bg-white p-2.5 text-xs border border-slate-200">
                  <p className="font-semibold text-slate-800">{q.gapCategory}: {q.question}</p>
                  <p className="mt-1 text-violet-800">
                    {q.donorReply ? `Donor Answer: ${q.donorReply}` : 'Waiting for donor answer'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => downloadImpactCertificatePdf(donation)}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Download Certificate (PDF)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
