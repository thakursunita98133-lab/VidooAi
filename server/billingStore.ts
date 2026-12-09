import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AuditEvent,
  BillingSummary,
  CurrencyCode,
  DeveloperConfig,
  EnvSecurityStatus,
  FullPayoutAccountDetails,
  OwnerDeveloperOverview,
  PaymentMethod,
  PaymentReceipt,
  PlanId,
  PricingConfig,
} from '../src/types/billing';
import type { VoiceName } from '../src/types/video';
import {
  canCreateVideo,
  clampDeveloperBatchSize,
  isValidDeveloperEmail,
  maskAccountNumber,
  sanitizeBackupState,
} from '../src/utils/billingRules';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'billing-store.json');

if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid billing store path configuration.');
}

const SESSION_SIGNING_KEY = process.env.SESSION_SECRET
  ? Buffer.from(process.env.SESSION_SECRET, 'utf8')
  : crypto.randomBytes(32);

const ALLOWED_VOICES: VoiceName[] = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];

interface StoredPayoutAccount {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscOrSwift: string;
  upiId: string;
  billingEmail: string;
}

interface BillingStoreState {
  planId: PlanId;
  videosUsed: number;
  subscribedAt: number | null;
  pricing: PricingConfig;
  payoutAccount: StoredPayoutAccount;
  developerConfig: DeveloperConfig;
  ownerPasscodeSalt: string | null;
  ownerPasscodeHash: string | null;
  payments: PaymentReceipt[];
  auditLogs: AuditEvent[];
}

function getDefaultState(): BillingStoreState {
  return {
    planId: 'free',
    videosUsed: 0,
    subscribedAt: null,
    pricing: {
      currency: 'INR',
      proPrice: 499,
      studioPrice: 1499,
      freeVideoLimit: 3,
    },
    payoutAccount: {
      accountHolderName: 'Komal Rajput',
      bankName: '',
      accountNumber: '',
      ifscOrSwift: '',
      upiId: '7015749808@ptyes',
      billingEmail: 'komalrajput5515@gmail.com',
    },
    developerConfig: {
      developerEmail: 'komalrajput5515@gmail.com',
      maxScenesPerBatch: 30,
      defaultVoice: 'Kore',
      allowPublicDirector: true,
      allowPublicExport: true,
    },
    ownerPasscodeSalt: null,
    ownerPasscodeHash: null,
    payments: [],
    auditLogs: [],
  };
}

function readStore(): BillingStoreState {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return getDefaultState();
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<BillingStoreState>;
    const defaults = getDefaultState();
    return {
      ...defaults,
      ...parsed,
      pricing: { ...defaults.pricing, ...(parsed.pricing ?? {}) },
      payoutAccount: { ...defaults.payoutAccount, ...(parsed.payoutAccount ?? {}) },
      developerConfig: { ...defaults.developerConfig, ...(parsed.developerConfig ?? {}) },
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return getDefaultState();
  }
}

function writeStore(state: BillingStoreState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(state, null, 2), { mode: 0o600 });
}

function appendAudit(
  state: BillingStoreState,
  action: AuditEvent['action'],
  summary: string
): void {
  const event: AuditEvent = {
    id: `evt_${crypto.randomBytes(5).toString('hex')}`,
    timestamp: Date.now(),
    action,
    summary: summary.slice(0, 160),
  };
  state.auditLogs = [event, ...state.auditLogs].slice(0, 50);
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function issueOwnerToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'owner',
      exp: Date.now() + 2 * 60 * 60 * 1000,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyOwnerToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');
  if (!safeEqualHex(sig, expectedSig)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'owner' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function toPublicSummary(state: BillingStoreState): BillingSummary {
  const { masked, last4 } = maskAccountNumber(state.payoutAccount.accountNumber);
  const isConfigured = Boolean(
    state.payoutAccount.upiId.trim() ||
      (state.payoutAccount.accountHolderName.trim() &&
        state.payoutAccount.bankName.trim() &&
        state.payoutAccount.accountNumber.trim())
  );
  const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();

  return {
    planId: state.planId,
    videosUsed: state.videosUsed,
    subscribedAt: state.subscribedAt,
    pricing: state.pricing,
    payoutAccount: {
      accountHolderName: state.payoutAccount.accountHolderName,
      bankName: state.payoutAccount.bankName,
      accountNumberMasked: masked,
      accountNumberLast4: last4,
      ifscOrSwift: state.payoutAccount.ifscOrSwift,
      upiId: state.payoutAccount.upiId,
      billingEmail: state.payoutAccount.billingEmail,
      isConfigured,
    },
    ownerClaimed: Boolean(state.ownerPasscodeHash),
    envPasscodeConfigured: Boolean(envPasscode),
    paymentCount: state.payments.length,
    publicLimits: {
      maxScenesPerBatch: state.developerConfig.maxScenesPerBatch,
      defaultVoice: state.developerConfig.defaultVoice,
      allowPublicDirector: state.developerConfig.allowPublicDirector,
      allowPublicExport: state.developerConfig.allowPublicExport,
    },
    // Redact subscriber PII (names, emails, UTRs) from unauthenticated public responses
    payments: [],
  };
}

function toFullPayout(state: BillingStoreState): FullPayoutAccountDetails {
  const pub = toPublicSummary(state).payoutAccount;
  return {
    ...pub,
    accountNumber: state.payoutAccount.accountNumber,
  };
}

function getEnvSecurityStatus(): EnvSecurityStatus {
  return {
    hasGeminiKey: Boolean((process.env.GEMINI_API_KEY ?? '').trim()),
    hasAdminPasscode: Boolean((process.env.ADMIN_PASSCODE ?? '').trim()),
    hasSessionSecret: Boolean((process.env.SESSION_SECRET ?? '').trim()),
    storeConfined: STORE_PATH.startsWith(DATA_DIR + path.sep),
    nodeVersion: process.version,
  };
}

function buildOwnerOverview(state: BillingStoreState): OwnerDeveloperOverview {
  return {
    summary: toPublicSummary(state),
    payments: state.payments,
    fullPayout: toFullPayout(state),
    developerConfig: state.developerConfig,
    auditLogs: state.auditLogs,
    envStatus: getEnvSecurityStatus(),
  };
}

export function getBillingSummary(): BillingSummary {
  return toPublicSummary(readStore());
}

export function getDeveloperRuntimeConfig(): DeveloperConfig {
  return readStore().developerConfig;
}

export function getOwnerOverview(): OwnerDeveloperOverview {
  return buildOwnerOverview(readStore());
}

export function checkCanCreateVideo(): { allowed: boolean; summary: BillingSummary } {
  const summary = getBillingSummary();
  return {
    allowed: canCreateVideo(summary),
    summary,
  };
}

export function recordVideoUsage(source: 'director' | 'export' = 'director'): BillingSummary {
  const state = readStore();
  state.videosUsed += 1;
  appendAudit(
    state,
    source === 'export' ? 'VIDEO_EXPORTED' : 'VIDEO_GENERATED',
    source === 'export'
      ? `Video exported (total usage: ${state.videosUsed})`
      : `AI Director storyboard generated (total usage: ${state.videosUsed})`
  );
  writeStore(state);
  return toPublicSummary(state);
}

export function claimOwnerPasscode(passcode: string): {
  token: string;
  overview: OwnerDeveloperOverview;
} {
  const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
  if (envPasscode) {
    throw new Error('Owner passcode is already configured via environment secrets.');
  }

  const state = readStore();
  if (state.ownerPasscodeHash) {
    throw new Error('Owner passcode has already been claimed. Enter your passcode to unlock.');
  }

  const trimmed = passcode.trim();
  if (trimmed.length < 6 || trimmed.length > 64) {
    throw new Error('Passcode must be between 6 and 64 characters.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  state.ownerPasscodeSalt = salt;
  state.ownerPasscodeHash = hashPasscode(trimmed, salt);
  appendAudit(state, 'OWNER_CLAIMED', 'Owner and backend developer passcode initialized.');
  writeStore(state);

  return {
    token: issueOwnerToken(),
    overview: buildOwnerOverview(state),
  };
}

export function unlockOwnerSession(passcode: string): {
  token: string;
  overview: OwnerDeveloperOverview;
} {
  const trimmed = passcode.trim();
  if (!trimmed) {
    throw new Error('Please enter the owner passcode.');
  }

  const state = readStore();
  const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();

  if (envPasscode) {
    if (!safeEqualHex(trimmed, envPasscode)) {
      throw new Error('Incorrect owner passcode.');
    }
  } else {
    if (!state.ownerPasscodeHash || !state.ownerPasscodeSalt) {
      throw new Error('Owner access has not been claimed yet.');
    }
    const candidateHash = hashPasscode(trimmed, state.ownerPasscodeSalt);
    if (!safeEqualHex(candidateHash, state.ownerPasscodeHash)) {
      throw new Error('Incorrect owner passcode.');
    }
  }

  appendAudit(state, 'OWNER_UNLOCKED', 'Owner unlocked backend developer console.');
  writeStore(state);

  return {
    token: issueOwnerToken(),
    overview: buildOwnerOverview(state),
  };
}

export interface UpdatePayoutInput {
  accountHolderName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscOrSwift?: string;
  upiId?: string;
  billingEmail?: string;
  currency?: CurrencyCode;
  proPrice?: number;
  studioPrice?: number;
  freeVideoLimit?: number;
}

export function updatePayoutAndPricing(input: UpdatePayoutInput): OwnerDeveloperOverview {
  const state = readStore();

  const cleanStr = (val: unknown, maxLen: number) =>
    typeof val === 'string' ? val.trim().slice(0, maxLen) : undefined;

  const holder = cleanStr(input.accountHolderName, 80);
  const bank = cleanStr(input.bankName, 80);
  const acct = cleanStr(input.accountNumber, 34);
  const ifsc = cleanStr(input.ifscOrSwift, 24);
  const upi = cleanStr(input.upiId, 80);
  const email = cleanStr(input.billingEmail, 100);

  if (holder !== undefined) state.payoutAccount.accountHolderName = holder;
  if (bank !== undefined) state.payoutAccount.bankName = bank;
  if (acct !== undefined) state.payoutAccount.accountNumber = acct.replace(/[^a-zA-Z0-9\s-]/g, '');
  if (ifsc !== undefined) state.payoutAccount.ifscOrSwift = ifsc.toUpperCase();
  if (upi !== undefined) state.payoutAccount.upiId = upi;
  if (email !== undefined) state.payoutAccount.billingEmail = email;

  if (input.currency === 'INR' || input.currency === 'USD') {
    state.pricing.currency = input.currency;
  }
  if (typeof input.proPrice === 'number' && Number.isFinite(input.proPrice)) {
    state.pricing.proPrice = Math.max(1, Math.min(100000, Math.round(input.proPrice)));
  }
  if (typeof input.studioPrice === 'number' && Number.isFinite(input.studioPrice)) {
    state.pricing.studioPrice = Math.max(1, Math.min(250000, Math.round(input.studioPrice)));
  }
  if (typeof input.freeVideoLimit === 'number' && Number.isFinite(input.freeVideoLimit)) {
    state.pricing.freeVideoLimit = Math.max(1, Math.min(50, Math.round(input.freeVideoLimit)));
  }

  appendAudit(state, 'PAYOUT_UPDATED', 'Updated receiving payment account and plan pricing.');
  writeStore(state);
  return buildOwnerOverview(state);
}

export interface UpdateDeveloperConfigInput {
  developerEmail?: string;
  maxScenesPerBatch?: number;
  defaultVoice?: string;
  allowPublicDirector?: boolean;
  allowPublicExport?: boolean;
}

export function updateDeveloperConfig(input: UpdateDeveloperConfigInput): OwnerDeveloperOverview {
  const state = readStore();

  if (typeof input.developerEmail === 'string') {
    const email = input.developerEmail.trim();
    if (!isValidDeveloperEmail(email)) {
      throw new Error('Please enter a valid developer email address.');
    }
    state.developerConfig.developerEmail = email;
  }

  if (typeof input.maxScenesPerBatch === 'number') {
    state.developerConfig.maxScenesPerBatch = clampDeveloperBatchSize(input.maxScenesPerBatch);
  }

  if (typeof input.defaultVoice === 'string' && ALLOWED_VOICES.includes(input.defaultVoice as VoiceName)) {
    state.developerConfig.defaultVoice = input.defaultVoice as VoiceName;
  }

  if (typeof input.allowPublicDirector === 'boolean') {
    state.developerConfig.allowPublicDirector = input.allowPublicDirector;
  }

  if (typeof input.allowPublicExport === 'boolean') {
    state.developerConfig.allowPublicExport = input.allowPublicExport;
  }

  appendAudit(
    state,
    'DEV_CONFIG_UPDATED',
    `Developer limits saved (maxBatch=${state.developerConfig.maxScenesPerBatch}, publicDirector=${state.developerConfig.allowPublicDirector}, publicExport=${state.developerConfig.allowPublicExport}).`
  );
  writeStore(state);
  return buildOwnerOverview(state);
}

export interface OverrideQuotaInput {
  planId?: PlanId;
  videosUsed?: number;
}

export function setPlanAndQuota(input: OverrideQuotaInput): OwnerDeveloperOverview {
  const state = readStore();

  if (input.planId === 'free' || input.planId === 'pro' || input.planId === 'studio') {
    state.planId = input.planId;
    state.subscribedAt = input.planId === 'free' ? null : Date.now();
  }

  if (typeof input.videosUsed === 'number' && Number.isFinite(input.videosUsed)) {
    state.videosUsed = Math.max(0, Math.min(100000, Math.round(input.videosUsed)));
  }

  appendAudit(
    state,
    'QUOTA_OVERRIDDEN',
    `Plan set to ${state.planId}, usage counter at ${state.videosUsed}.`
  );
  writeStore(state);
  return buildOwnerOverview(state);
}

export function getSanitizedBackup(): Record<string, unknown> {
  const state = readStore();
  return sanitizeBackupState({
    exportedAt: new Date().toISOString(),
    ...state,
  });
}

export interface SubscribeInput {
  planId: 'pro' | 'studio';
  payerName: string;
  payerEmail: string;
  paymentMethod: PaymentMethod;
  transactionRef: string;
}

export function activateSubscription(input: SubscribeInput): BillingSummary {
  if (input.planId !== 'pro' && input.planId !== 'studio') {
    throw new Error('Select either Pro Creator or Studio Unlimited plan.');
  }
  const payerName = String(input.payerName || '').trim().slice(0, 80);
  const payerEmail = String(input.payerEmail || '').trim().slice(0, 100);
  const transactionRef = String(input.transactionRef || '').trim().slice(0, 64);

  if (!payerName) {
    throw new Error('Payer full name is required.');
  }
  if (!payerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail)) {
    throw new Error('Please enter a valid billing email address.');
  }
  if (transactionRef.length < 4) {
    throw new Error('Please enter your UPI / Bank payment reference number (min 4 chars).');
  }

  const paymentMethod: PaymentMethod =
    input.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'upi';

  const state = readStore();
  const amount =
    input.planId === 'studio' ? state.pricing.studioPrice : state.pricing.proPrice;

  const receipt: PaymentReceipt = {
    id: `pay_${crypto.randomBytes(6).toString('hex')}`,
    planId: input.planId,
    amount,
    currency: state.pricing.currency,
    paymentMethod,
    transactionRef,
    payerName,
    payerEmail,
    createdAt: Date.now(),
  };

  state.planId = input.planId;
  state.subscribedAt = Date.now();
  state.payments = [receipt, ...state.payments].slice(0, 50);
  appendAudit(
    state,
    'SUBSCRIPTION_ACTIVATED',
    `Plan ${input.planId} activated via ${paymentMethod} (${receipt.id}).`
  );
  writeStore(state);

  return toPublicSummary(state);
}
