import type { BillingSummary, CurrencyCode, PlanId } from '../types/billing';

export function getRemainingFreeVideos(summary: BillingSummary): number | null {
  if (summary.planId !== 'free') return null;
  return Math.max(0, summary.pricing.freeVideoLimit - summary.videosUsed);
}

export function canCreateVideo(summary: BillingSummary): boolean {
  if (summary.planId === 'pro' || summary.planId === 'studio') {
    return true;
  }
  return summary.videosUsed < summary.pricing.freeVideoLimit;
}

export function getMaxExportQuality(planId: PlanId): '720p' | '1080p' {
  return planId === 'free' ? '720p' : '1080p';
}

export function maskAccountNumber(accountNumber: string): {
  masked: string;
  last4: string;
} {
  const cleaned = accountNumber.replace(/\s+/g, '');
  if (!cleaned) {
    return { masked: '', last4: '' };
  }
  if (cleaned.length <= 4) {
    return {
      masked: `•••• ${cleaned}`,
      last4: cleaned,
    };
  }
  const last4 = cleaned.slice(-4);
  return {
    masked: `•••• •••• ${last4}`,
    last4,
  };
}

export function formatPlanPrice(amount: number, currency: CurrencyCode): string {
  const safe = Math.max(0, Math.round(amount));
  if (currency === 'INR') {
    return `₹${safe.toLocaleString('en-IN')}`;
  }
  return `$${safe.toLocaleString('en-US')}`;
}

export function clampDeveloperBatchSize(value: number): number {
  if (!Number.isFinite(value)) return 30;
  return Math.max(1, Math.min(30, Math.round(value)));
}

export function isValidDeveloperEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 120) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function sanitizeBackupState<T extends Record<string, unknown>>(
  raw: T
): Omit<T, 'ownerPasscodeSalt' | 'ownerPasscodeHash'> {
  const clone = { ...raw };
  delete clone.ownerPasscodeSalt;
  delete clone.ownerPasscodeHash;
  return clone as Omit<T, 'ownerPasscodeSalt' | 'ownerPasscodeHash'>;
}

export function maskSummaryPaymentsForPublic(summary: BillingSummary): BillingSummary {
  return {
    ...summary,
    paymentCount: summary.paymentCount || summary.payments.length,
    payments: [],
  };
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  currency: CurrencyCode;
  planName: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.payeeName.trim() || 'FrameCraft Studio');
  const tn = encodeURIComponent(`FrameCraft ${params.planName}`);
  const cu = params.currency === 'INR' ? 'INR' : 'USD';
  const am = Math.max(1, Math.round(params.amount));
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=${cu}&tn=${tn}`;
}

/**
 * Generates a deterministic 21x21 visual QR-style matrix with standard finder patterns
 * from a payment URI string (zero external image requests).
 */
export function generateQrMatrix(seedText: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCenter;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }

      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = ((hash >>> 16) & 1) === 1;
    }
  }

  return grid;
}
