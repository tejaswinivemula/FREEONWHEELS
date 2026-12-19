import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { ChatMessage, Donation, UserRole } from '../shared/types';

interface DonationChatModalProps {
  donation: Donation | null;
  messages: ChatMessage[];
  perspectiveRole: UserRole.DONOR | UserRole.RIDER;
  onSendMessage: (donationId: string, message: string) => Promise<void>;
  onClose: () => void;
}

const QUICK_MESSAGES: Record<UserRole.DONOR | UserRole.RIDER, string[]> = {
  [UserRole.RIDER]: [
    'I am at the pickup gate now.',
    'Can someone help carry the big trays?',
    'Small traffic delay — I will be there in 5 minutes.',
  ],
  [UserRole.DONOR]: [
    'Food boxes are packed and waiting at the side gate.',
    'Please ask security for the kitchen manager.',
    'We packed extra spoons and warm covers too.',
  ],
};

export const DonationChatModal: React.FC<DonationChatModalProps> = ({
  donation,
  messages,
  perspectiveRole,
  onSendMessage,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, donation?.id]);

  if (!donation) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setError('');
    setSending(true);
    try {
      await onSendMessage(donation.id, text);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chat-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-violet-200/70 px-5 py-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-violet-700">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Live Donor–Rider Chat · {donation.passportCode}</span>
            </div>
            <h2 id="chat-modal-title" className="mt-1 font-display text-lg font-bold text-[#1D1530]">
              {donation.foodTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[#5C5272]">
              Donor: {donation.donorName} ({donation.donorOrg}) · Rider:{' '}
              {donation.assignedRiderNames.length > 0 ? donation.assignedRiderNames.join(', ') : 'Finding Rider'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="rounded-lg p-2 text-slate-500 hover:bg-violet-50 hover:text-[#1D1530]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Message List */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF8FC] px-5 py-4 min-h-[260px] max-h-[420px]">
          {messages.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-center text-xs text-[#5C5272]">
              <p className="font-medium text-[#1D1530]">No messages yet</p>
              <p className="mt-1">Write here about the gate, parking, or food pickup.</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderRole === perspectiveRole;
              return (
                <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] text-[#5C5272]">
                    <span className="font-semibold text-[#1D1530]">{msg.senderName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{msg.senderRole}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      isMine
                        ? 'bg-violet-700 text-white'
                        : 'border border-violet-200/80 bg-white text-[#1D1530]'
                    }`}
                  >
                    {msg.message}
                  </div>
                </div>
              );
            })
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Quick Replies + Composer */}
        <div className="border-t border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_MESSAGES[perspectiveRole].map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() => setDraft(quick)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
              >
                {quick}
              </button>
            ))}
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Chat message"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                perspectiveRole === UserRole.RIDER
                  ? 'Write to the donor about gate or pickup...'
                  : 'Write to the rider with pickup details...'
              }
              className="min-h-[44px] flex-1 rounded-xl border border-violet-200 px-3.5 py-2 text-sm focus:border-violet-700 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || draft.trim().length === 0}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-purple-800 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-900 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
