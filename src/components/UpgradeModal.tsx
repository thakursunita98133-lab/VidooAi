import React, { useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import type { BillingSummary, PaymentMethod } from '../types/billing';
import { formatPlanPrice } from '../utils/billingRules';
import { UpiQrCode } from './UpiQrCode';

interface UpgradeModalProps {
  summary: BillingSummary;
  initialPlan?: 'pro' | 'studio';
  quotaReason?: string | null;
  onClose: () => void;
  onSubscribed: (nextSummary: BillingSummary) => void;
  onGoToPayoutSettings: () => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  summary,
  initialPlan = 'pro',
  quotaReason = null,
  onClose,
  onSubscribed,
  onGoToPayoutSettings,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'pro' | 'studio'>(initialPlan);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [payerName, setPayerName] = useState('');
  const [payerEmail, setPayerEmail] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePrice =
    selectedPlan === 'studio' ? summary.pricing.studioPrice : summary.pricing.proPrice;
  const planTitle = selectedPlan === 'studio' ? 'Studio Unlimited' : 'Pro Creator';
  const payout = summary.payoutAccount;

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/billing/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: selectedPlan,
          payerName,
          payerEmail,
          paymentMethod,
          transactionRef,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Subscription activation failed.');
      }
      onSubscribed(data.summary);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to activate subscription.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#11151e] border border-slate-800 rounded-xl overflow-hidden shadow-2xl my-auto">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 id="upgrade-modal-title" className="text-base font-display font-semibold text-slate-100">
              Upgrade to Unlimited AI Video
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Free plan includes {summary.pricing.freeVideoLimit} videos · Subscribe for unlimited generation & 1080p export
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubscribe} className="p-5 space-y-5">
          {quotaReason && (
            <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-800/60 text-xs text-amber-200">
              {quotaReason}
            </div>
          )}

          {/* Plan Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSelectedPlan('pro')}
              className={`p-4 rounded-xl border text-left transition-colors ${
                selectedPlan === 'pro'
                  ? 'border-blue-500 bg-blue-600/10'
                  : 'border-slate-800 bg-[#0b0d12] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-display font-semibold text-slate-100">Pro Creator</span>
                <span className="font-mono-tabular text-sm font-semibold text-slate-100">
                  {formatPlanPrice(summary.pricing.proPrice, summary.pricing.currency)}/mo
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                For YouTube & social creators · Unlimited videos · 1080p Full HD
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedPlan('studio')}
              className={`p-4 rounded-xl border text-left transition-colors ${
                selectedPlan === 'studio'
                  ? 'border-blue-500 bg-blue-600/10'
                  : 'border-slate-800 bg-[#0b0d12] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-display font-semibold text-slate-100">Studio Unlimited</span>
                <span className="font-mono-tabular text-sm font-semibold text-slate-100">
                  {formatPlanPrice(summary.pricing.studioPrice, summary.pricing.currency)}/mo
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                For agencies & long-form teams · Unlimited videos · Priority voice batching
              </p>
            </button>
          </div>

          {/* Payment Account Details Section */}
          <div className="bg-[#0b0d12] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-medium text-slate-300">
                Pay {formatPlanPrice(activePrice, summary.pricing.currency)} to Payment Account
              </span>

              <div className="flex items-center gap-1 bg-[#11151e] p-0.5 rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi')}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    paymentMethod === 'upi'
                      ? 'bg-slate-800 text-white font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  UPI / QR
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('bank_transfer')}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    paymentMethod === 'bank_transfer'
                      ? 'bg-slate-800 text-white font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Bank Transfer
                </button>
              </div>
            </div>

            {!payout.isConfigured ? (
              <div className="py-3 flex items-center justify-between gap-4 text-xs text-slate-400">
                <span>Receiving payment account details have not been added yet.</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToPayoutSettings();
                  }}
                  className="text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap"
                >
                  Configure Payment Account
                </button>
              </div>
            ) : paymentMethod === 'upi' && payout.upiId ? (
              <div className="flex flex-col sm:flex-row items-center gap-4 pt-1">
                <UpiQrCode
                  upiId={payout.upiId}
                  payeeName={payout.accountHolderName}
                  amount={activePrice}
                  currency={summary.pricing.currency}
                  planName={planTitle}
                  size={112}
                />
                <div className="space-y-1.5 text-xs text-slate-300 min-w-0">
                  <div>
                    <span className="text-slate-500">Payee: </span>
                    <span className="font-medium text-slate-100">
                      {payout.accountHolderName || 'FrameCraft Studio'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">UPI ID: </span>
                    <span className="font-mono-tabular text-slate-100">{payout.upiId}</span>
                  </div>
                  {payout.billingEmail && (
                    <div>
                      <span className="text-slate-500">Support: </span>
                      <span>{payout.billingEmail}</span>
                    </div>
                  )}
                  <p className="text-slate-400 pt-1">
                    Scan the QR or pay to the UPI ID above, then enter your transaction reference below.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <span className="block text-slate-500">Account Holder</span>
                  <span className="text-slate-100 font-medium">
                    {payout.accountHolderName || 'Not provided'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Bank Name</span>
                  <span className="text-slate-100 font-medium">
                    {payout.bankName || 'Not provided'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Account Number</span>
                  <span className="text-slate-100 font-mono-tabular">
                    {payout.accountNumberMasked || 'Not provided'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">IFSC / SWIFT</span>
                  <span className="text-slate-100 font-mono-tabular">
                    {payout.ifscOrSwift || 'Not provided'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Payer Confirmation Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="sub-payer-name" className="block text-xs font-medium text-slate-400 mb-1">
                Your Full Name
              </label>
              <input
                id="sub-payer-name"
                type="text"
                required
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="sub-payer-email" className="block text-xs font-medium text-slate-400 mb-1">
                Billing Email
              </label>
              <input
                id="sub-payer-email"
                type="email"
                required
                value={payerEmail}
                onChange={(e) => setPayerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="sub-txn-ref" className="block text-xs font-medium text-slate-400 mb-1">
                Payment Reference / UTR
              </label>
              <input
                id="sub-txn-ref"
                type="text"
                required
                minLength={4}
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="UTR / Ref ID"
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Activating...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Activate {planTitle}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
