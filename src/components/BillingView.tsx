import React, { useState } from 'react';
import { Check, Download, KeyRound, Lock, Save, ShieldCheck } from 'lucide-react';
import type {
  BillingSummary,
  CurrencyCode,
  OwnerDeveloperOverview,
} from '../types/billing';
import { formatPlanPrice, getRemainingFreeVideos } from '../utils/billingRules';
import {
  APP_BRAND_NAME,
  BrandLogoMark,
  downloadBrandLogoPng,
  downloadBrandLogoSvg,
} from './BrandLogo';
import { DeveloperConsoleSection } from './DeveloperConsoleSection';
import { ReleasesSection } from './ReleasesSection';
import { UpiQrCode } from './UpiQrCode';

interface BillingViewProps {
  summary: BillingSummary;
  ownerToken: string | null;
  ownerOverview: OwnerDeveloperOverview | null;
  onOwnerAuthenticated: (token: string, overview: OwnerDeveloperOverview) => void;
  onLockOwner: () => void;
  onOverviewUpdated: (overview: OwnerDeveloperOverview) => void;
  onOpenUpgrade: (plan: 'pro' | 'studio') => void;
}

export const BillingView: React.FC<BillingViewProps> = ({
  summary,
  ownerToken,
  ownerOverview,
  onOwnerAuthenticated,
  onLockOwner,
  onOverviewUpdated,
  onOpenUpgrade,
}) => {
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const unlockedPayout = ownerOverview?.fullPayout ?? null;

  // Payout edit form state (initialized when unlocked)
  const [holderName, setHolderName] = useState(
    unlockedPayout?.accountHolderName ?? summary.payoutAccount.accountHolderName
  );
  const [bankName, setBankName] = useState(
    unlockedPayout?.bankName ?? summary.payoutAccount.bankName
  );
  const [accountNumber, setAccountNumber] = useState(unlockedPayout?.accountNumber ?? '');
  const [ifscOrSwift, setIfscOrSwift] = useState(
    unlockedPayout?.ifscOrSwift ?? summary.payoutAccount.ifscOrSwift
  );
  const [upiId, setUpiId] = useState(unlockedPayout?.upiId ?? summary.payoutAccount.upiId);
  const [billingEmail, setBillingEmail] = useState(
    unlockedPayout?.billingEmail ?? summary.payoutAccount.billingEmail
  );
  const [currency, setCurrency] = useState<CurrencyCode>(summary.pricing.currency);
  const [proPrice, setProPrice] = useState(summary.pricing.proPrice);
  const [studioPrice, setStudioPrice] = useState(summary.pricing.studioPrice);
  const [freeVideoLimit, setFreeVideoLimit] = useState(summary.pricing.freeVideoLimit);
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const remaining = getRemainingFreeVideos(summary);
  const needsFirstRunClaim = !summary.ownerClaimed && !summary.envPasscodeConfigured;

  const syncFormFields = (overview: OwnerDeveloperOverview) => {
    const full = overview.fullPayout;
    const nextSum = overview.summary;
    setHolderName(full.accountHolderName);
    setBankName(full.bankName);
    setAccountNumber(full.accountNumber);
    setIfscOrSwift(full.ifscOrSwift);
    setUpiId(full.upiId);
    setBillingEmail(full.billingEmail);
    setCurrency(nextSum.pricing.currency);
    setProPrice(nextSum.pricing.proPrice);
    setStudioPrice(nextSum.pricing.studioPrice);
    setFreeVideoLimit(nextSum.pricing.freeVideoLimit);
  };

  const handleOwnerAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = needsFirstRunClaim ? '/api/billing/claim-owner' : '/api/billing/unlock';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Owner authentication failed.');
      }
      setPasscodeInput('');
      syncFormFields(data.overview);
      onOwnerAuthenticated(data.token, data.overview);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Unable to verify passcode.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerToken) return;
    setSaveError(null);
    setSaveMessage(null);
    setSaveLoading(true);
    try {
      const res = await fetch('/api/billing/payout-account', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          accountHolderName: holderName,
          bankName,
          accountNumber,
          ifscOrSwift,
          upiId,
          billingEmail,
          currency,
          proPrice: Number(proPrice),
          studioPrice: Number(studioPrice),
          freeVideoLimit: Number(freeVideoLimit),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save payment account details.');
      }
      onOverviewUpdated(data.overview);
      setSaveMessage('Payment account and plan settings saved.');
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : 'Could not save payment account.');
    } finally {
      setSaveLoading(false);
    }
  };

  const visiblePayments = ownerOverview ? ownerOverview.payments : [];

  return (
    <div className="max-w-5xl mx-auto w-full py-8 px-4 space-y-8">
      {/* Header & Usage Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-50 tracking-tight">
            Plans, Payment Account & Developer Access
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage subscription plans, payout account details, and owner-only backend developer controls.
          </p>
        </div>

        <div className="text-xs font-mono-tabular text-slate-300 bg-[#11151e] border border-slate-800 rounded-lg px-4 py-2.5 whitespace-nowrap shrink-0">
          {summary.planId === 'free' ? (
            <span>
              Free Starter · {summary.videosUsed} / {summary.pricing.freeVideoLimit} videos used ·{' '}
              {remaining} remaining
            </span>
          ) : (
            <span>
              {summary.planId === 'studio' ? 'Studio Unlimited' : 'Pro Creator'} ·{' '}
              {summary.videosUsed} videos created · Unlimited
            </span>
          )}
        </div>
      </div>

      {/* Section 1: Subscription Tiers */}
      <section aria-label="Subscription plans" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#11151e] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="text-xs text-slate-400 mb-1">For trying out AI video</div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-display font-semibold text-slate-100">Free Starter</h2>
              <span className="font-mono-tabular text-lg font-bold text-slate-100">
                {formatPlanPrice(0, summary.pricing.currency)}
              </span>
            </div>
            <ul className="mt-4 space-y-2 text-xs text-slate-300">
              <li>Up to {summary.pricing.freeVideoLimit} AI videos or full exports</li>
              <li>720p HD WebM export</li>
              <li>All narration voices & motion presets</li>
            </ul>
          </div>

          <div className="pt-3 border-t border-slate-800/70 text-xs text-slate-400">
            {summary.planId === 'free' ? 'Current active plan' : 'Included baseline'}
          </div>
        </div>

        <div
          className={`bg-[#11151e] border rounded-xl p-5 flex flex-col justify-between gap-4 ${
            summary.planId === 'pro' ? 'border-blue-500' : 'border-slate-800/80'
          }`}
        >
          <div>
            <div className="text-xs text-slate-400 mb-1">For regular YouTube & social creators</div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-display font-semibold text-slate-100">Pro Creator</h2>
              <span className="font-mono-tabular text-lg font-bold text-slate-100">
                {formatPlanPrice(summary.pricing.proPrice, summary.pricing.currency)}/mo
              </span>
            </div>
            <ul className="mt-4 space-y-2 text-xs text-slate-300">
              <li>Unlimited AI video generation & exports</li>
              <li>1080p Full HD WebM export</li>
              <li>Unlimited scene extensions per video</li>
            </ul>
          </div>

          {summary.planId === 'pro' ? (
            <div className="pt-3 border-t border-slate-800/70 text-xs text-blue-400 font-medium inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Active Subscription</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenUpgrade('pro')}
              className="w-full py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
            >
              Subscribe to Pro
            </button>
          )}
        </div>

        <div
          className={`bg-[#11151e] border rounded-xl p-5 flex flex-col justify-between gap-4 ${
            summary.planId === 'studio' ? 'border-blue-500' : 'border-slate-800/80'
          }`}
        >
          <div>
            <div className="text-xs text-slate-400 mb-1">For agencies & long-form teams</div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-display font-semibold text-slate-100">
                Studio Unlimited
              </h2>
              <span className="font-mono-tabular text-lg font-bold text-slate-100">
                {formatPlanPrice(summary.pricing.studioPrice, summary.pricing.currency)}/mo
              </span>
            </div>
            <ul className="mt-4 space-y-2 text-xs text-slate-300">
              <li>Unlimited AI videos, 1080p HD & 30fps</li>
              <li>Priority batch voice synthesis</li>
              <li>Commercial usage & multi-project library</li>
            </ul>
          </div>

          {summary.planId === 'studio' ? (
            <div className="pt-3 border-t border-slate-800/70 text-xs text-blue-400 font-medium inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Active Subscription</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenUpgrade('studio')}
              className="w-full py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              Subscribe to Studio
            </button>
          )}
        </div>
      </section>

      {/* Section 2: Receiving Payment Account Details & Owner Access Gate */}
      <section
        aria-label="Payment account details"
        className="bg-[#11151e] border border-slate-800/80 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-lg font-display font-semibold text-slate-100">
              Payment Account & Owner Access
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Bank account and UPI details shown to subscribers when upgrading. Only the owner passcode unlocks editing and backend developer controls.
            </p>
          </div>

          {ownerToken && (
            <button
              type="button"
              onClick={onLockOwner}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lock Owner Session</span>
            </button>
          )}
        </div>

        {/* Public Masked Preview of Configured Payout Details */}
        <div className="bg-[#0b0d12] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          {summary.payoutAccount.isConfigured ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-2.5 text-xs flex-1">
                <div>
                  <span className="block text-slate-500">Account Holder</span>
                  <span className="text-slate-100 font-medium">
                    {summary.payoutAccount.accountHolderName || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Bank Name</span>
                  <span className="text-slate-100 font-medium">
                    {summary.payoutAccount.bankName || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Account Number</span>
                  <span className="text-slate-100 font-mono-tabular">
                    {summary.payoutAccount.accountNumberMasked || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">IFSC / SWIFT</span>
                  <span className="text-slate-100 font-mono-tabular">
                    {summary.payoutAccount.ifscOrSwift || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">UPI ID</span>
                  <span className="text-slate-100 font-mono-tabular">
                    {summary.payoutAccount.upiId || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Support Email</span>
                  <span className="text-slate-100">
                    {summary.payoutAccount.billingEmail || '—'}
                  </span>
                </div>
              </div>

              {summary.payoutAccount.upiId && (
                <UpiQrCode
                  upiId={summary.payoutAccount.upiId}
                  payeeName={summary.payoutAccount.accountHolderName}
                  amount={summary.pricing.proPrice}
                  currency={summary.pricing.currency}
                  planName="Pro Creator"
                  size={84}
                />
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">
              No payment account details saved yet. Unlock with your owner passcode below to add bank details or manage the backend.
            </p>
          )}
        </div>

        {/* Owner Access Gate or Full Editor */}
        {!ownerToken ? (
          <form
            onSubmit={handleOwnerAuthSubmit}
            className="border-t border-slate-800/80 pt-5 flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="flex-1 max-w-md">
              <label htmlFor="owner-passcode-input" className="block text-xs font-medium text-slate-300 mb-1">
                {needsFirstRunClaim
                  ? 'Set Private Owner & Backend Passcode (min 6 chars, separate from UPI ID)'
                  : 'Enter Private Owner Passcode to Unlock Backend & Payment Editor'}
              </label>
              <input
                id="owner-passcode-input"
                type="password"
                required
                minLength={needsFirstRunClaim ? 6 : 1}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={needsFirstRunClaim ? 'Choose private owner passcode...' : 'Owner passcode...'}
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {needsFirstRunClaim ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Claim Owner & Developer Access</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unlock Owner Console</span>
                </>
              )}
            </button>

            {authError && (
              <p role="alert" className="text-xs text-red-400 sm:ml-2">
                {authError}
              </p>
            )}
          </form>
        ) : (
          <form onSubmit={handleSavePayout} className="border-t border-slate-800/80 pt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="payout-holder" className="block text-xs font-medium text-slate-400 mb-1">
                  Account Holder Name
                </label>
                <input
                  id="payout-holder"
                  type="text"
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  placeholder="Komal Rajput"
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="payout-bank" className="block text-xs font-medium text-slate-400 mb-1">
                  Bank Name
                </label>
                <input
                  id="payout-bank"
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="HDFC Bank / SBI"
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="payout-acct" className="block text-xs font-medium text-slate-400 mb-1">
                  Account Number
                </label>
                <input
                  id="payout-acct"
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Enter bank account number"
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="payout-ifsc" className="block text-xs font-medium text-slate-400 mb-1">
                  IFSC / SWIFT Code
                </label>
                <input
                  id="payout-ifsc"
                  type="text"
                  value={ifscOrSwift}
                  onChange={(e) => setIfscOrSwift(e.target.value.toUpperCase())}
                  placeholder="HDFC0001234"
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="payout-upi" className="block text-xs font-medium text-slate-400 mb-1">
                  UPI ID (for Instant QR Pay)
                </label>
                <input
                  id="payout-upi"
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okaxis"
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="payout-email" className="block text-xs font-medium text-slate-400 mb-1">
                  Billing Contact Email
                </label>
                <input
                  id="payout-email"
                  type="email"
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  placeholder="billing@yourdomain.com"
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-800/70">
              <div>
                <label htmlFor="pricing-currency" className="block text-xs font-medium text-slate-400 mb-1">
                  Currency
                </label>
                <select
                  id="pricing-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>

              <div>
                <label htmlFor="pricing-free-limit" className="block text-xs font-medium text-slate-400 mb-1">
                  Free Videos Before Paywall
                </label>
                <input
                  id="pricing-free-limit"
                  type="number"
                  min={1}
                  max={50}
                  value={freeVideoLimit}
                  onChange={(e) => setFreeVideoLimit(Number(e.target.value) || 3)}
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="pricing-pro" className="block text-xs font-medium text-slate-400 mb-1">
                  Pro Monthly Price
                </label>
                <input
                  id="pricing-pro"
                  type="number"
                  min={1}
                  value={proPrice}
                  onChange={(e) => setProPrice(Number(e.target.value) || 499)}
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="pricing-studio" className="block text-xs font-medium text-slate-400 mb-1">
                  Studio Monthly Price
                </label>
                <input
                  id="pricing-studio"
                  type="number"
                  min={1}
                  value={studioPrice}
                  onChange={(e) => setStudioPrice(Number(e.target.value) || 1499)}
                  className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 flex-wrap pt-1">
              <div className="text-xs">
                {saveError && (
                  <span role="alert" className="text-red-400">
                    {saveError}
                  </span>
                )}
                {saveMessage && <span className="text-emerald-400">{saveMessage}</span>}
              </div>

              <button
                type="submit"
                disabled={saveLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{saveLoading ? 'Saving...' : 'Save Payment Account'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Section 3: Owner-Only Backend Developer Console */}
      {ownerToken && ownerOverview && (
        <DeveloperConsoleSection
          ownerToken={ownerToken}
          overview={ownerOverview}
          onOverviewUpdated={(nextOverview) => {
            syncFormFields(nextOverview);
            onOverviewUpdated(nextOverview);
          }}
          onLockOwner={onLockOwner}
        />
      )}

      {/* Section 4: Payment History Table (Owner-Authenticated Only) */}
      <section aria-label="Subscription payment history" className="bg-[#11151e] border border-slate-800/80 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
          <h2 className="text-sm font-display font-semibold text-slate-100">
            Subscription Payment History
          </h2>
          <span className="text-xs font-mono-tabular text-slate-400">
            {summary.paymentCount} transactions
          </span>
        </div>

        {!ownerToken ? (
          <div className="p-6 text-xs text-slate-400 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>
              Owner sign-in required to view subscriber payment records, payer emails, and transaction references.
            </span>
          </div>
        ) : visiblePayments.length === 0 ? (
          <div className="p-6 text-xs text-slate-400">
            No subscription payments recorded yet. Payments submitted during plan upgrades appear here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/80 text-slate-400">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Subscriber</th>
                  <th className="py-2.5 px-4 font-medium">Plan</th>
                  <th className="py-2.5 px-4 font-medium">Method</th>
                  <th className="py-2.5 px-4 font-medium">Reference</th>
                  <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {visiblePayments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#151a26]">
                    <td className="py-2.5 px-4 text-slate-200">
                      {p.payerName} · <span className="text-slate-400">{p.payerEmail}</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-200">
                      {p.planId === 'studio' ? 'Studio Unlimited' : 'Pro Creator'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-400">
                      {p.paymentMethod === 'upi' ? 'UPI / QR' : 'Bank Transfer'}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tabular text-slate-300">
                      {p.transactionRef}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tabular text-right text-slate-100 font-medium">
                      {formatPlanPrice(p.amount, p.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 5: Releases & Android APK Build */}
      <ReleasesSection />

      {/* Section 6: Official App Brand Name & Downloadable Logo Assets */}
      <section
        aria-label="App brand name and logo"
        className="bg-[#11151e] border border-slate-800/80 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
      >
        <div className="flex items-center gap-4 min-w-0">
          <BrandLogoMark size={52} className="shrink-0" />
          <div className="min-w-0">
            <h2 className="text-base font-display font-bold text-slate-100 truncate">
              {APP_BRAND_NAME}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Official application name & vector brand mark for channel kits, store listings, and thumbnails.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={downloadBrandLogoSvg}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Logo (.svg)</span>
          </button>

          <button
            type="button"
            onClick={() => downloadBrandLogoPng(false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Icon 1024px (.png)</span>
          </button>

          <button
            type="button"
            onClick={() => downloadBrandLogoPng(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Logo + Name (.png)</span>
          </button>
        </div>
      </section>
    </div>
  );
};
