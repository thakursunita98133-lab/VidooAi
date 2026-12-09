import type { VoiceName } from './video';

export type PlanId = 'free' | 'pro' | 'studio';

export type CurrencyCode = 'INR' | 'USD';

export type PaymentMethod = 'upi' | 'bank_transfer';

export interface PayoutAccountDetails {
  accountHolderName: string;
  bankName: string;
  accountNumberMasked: string;
  accountNumberLast4: string;
  ifscOrSwift: string;
  upiId: string;
  billingEmail: string;
  isConfigured: boolean;
}

export interface FullPayoutAccountDetails extends PayoutAccountDetails {
  accountNumber: string;
}

export interface PricingConfig {
  currency: CurrencyCode;
  proPrice: number;
  studioPrice: number;
  freeVideoLimit: number;
}

export interface PaymentReceipt {
  id: string;
  planId: Exclude<PlanId, 'free'>;
  amount: number;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  transactionRef: string;
  payerName: string;
  payerEmail: string;
  createdAt: number;
}

export interface DeveloperConfig {
  developerEmail: string;
  maxScenesPerBatch: number;
  defaultVoice: VoiceName;
  allowPublicDirector: boolean;
  allowPublicExport: boolean;
}

export interface AuditEvent {
  id: string;
  timestamp: number;
  action:
    | 'OWNER_CLAIMED'
    | 'OWNER_UNLOCKED'
    | 'PAYOUT_UPDATED'
    | 'SUBSCRIPTION_ACTIVATED'
    | 'VIDEO_GENERATED'
    | 'VIDEO_EXPORTED'
    | 'DEV_CONFIG_UPDATED'
    | 'QUOTA_OVERRIDDEN';
  summary: string;
}

export interface EnvSecurityStatus {
  hasGeminiKey: boolean;
  hasAdminPasscode: boolean;
  hasSessionSecret: boolean;
  storeConfined: boolean;
  nodeVersion: string;
}

export interface BillingSummary {
  planId: PlanId;
  videosUsed: number;
  subscribedAt: number | null;
  pricing: PricingConfig;
  payoutAccount: PayoutAccountDetails;
  ownerClaimed: boolean;
  envPasscodeConfigured: boolean;
  paymentCount: number;
  publicLimits: {
    maxScenesPerBatch: number;
    defaultVoice: VoiceName;
    allowPublicDirector: boolean;
    allowPublicExport: boolean;
  };
  payments: PaymentReceipt[];
}

export interface OwnerDeveloperOverview {
  summary: BillingSummary;
  payments: PaymentReceipt[];
  fullPayout: FullPayoutAccountDetails;
  developerConfig: DeveloperConfig;
  auditLogs: AuditEvent[];
  envStatus: EnvSecurityStatus;
}
