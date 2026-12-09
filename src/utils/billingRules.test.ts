import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUpiPaymentUri,
  canCreateVideo,
  clampDeveloperBatchSize,
  formatPlanPrice,
  generateQrMatrix,
  getMaxExportQuality,
  getRemainingFreeVideos,
  isValidDeveloperEmail,
  maskAccountNumber,
  maskSummaryPaymentsForPublic,
  sanitizeBackupState,
} from './billingRules';
import type { BillingSummary } from '../types/billing';

function makeSummary(overrides: Partial<BillingSummary> = {}): BillingSummary {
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
      accountHolderName: '',
      bankName: '',
      accountNumberMasked: '',
      accountNumberLast4: '',
      ifscOrSwift: '',
      upiId: '',
      billingEmail: '',
      isConfigured: false,
    },
    ownerClaimed: false,
    envPasscodeConfigured: false,
    paymentCount: 0,
    publicLimits: {
      maxScenesPerBatch: 30,
      defaultVoice: 'Kore',
      allowPublicDirector: true,
      allowPublicExport: true,
    },
    payments: [],
    ...overrides,
  };
}

test('canCreateVideo enforces free quota and unlocks unlimited for paid plans', () => {
  assert.equal(canCreateVideo(makeSummary({ videosUsed: 0 })), true);
  assert.equal(canCreateVideo(makeSummary({ videosUsed: 2 })), true);
  assert.equal(canCreateVideo(makeSummary({ videosUsed: 3 })), false);
  assert.equal(canCreateVideo(makeSummary({ planId: 'pro', videosUsed: 50 })), true);
  assert.equal(canCreateVideo(makeSummary({ planId: 'studio', videosUsed: 999 })), true);
});

test('getRemainingFreeVideos computes remaining count and null on paid tiers', () => {
  assert.equal(getRemainingFreeVideos(makeSummary({ videosUsed: 1 })), 2);
  assert.equal(getRemainingFreeVideos(makeSummary({ videosUsed: 5 })), 0);
  assert.equal(getRemainingFreeVideos(makeSummary({ planId: 'pro', videosUsed: 5 })), null);
});

test('getMaxExportQuality caps free tier at 720p and unlocks 1080p for paid tiers', () => {
  assert.equal(getMaxExportQuality('free'), '720p');
  assert.equal(getMaxExportQuality('pro'), '1080p');
  assert.equal(getMaxExportQuality('studio'), '1080p');
});

test('maskAccountNumber masks digits safely and exposes only last 4', () => {
  assert.deepEqual(maskAccountNumber('1234 5678 9012'), {
    masked: '•••• •••• 9012',
    last4: '9012',
  });
  assert.deepEqual(maskAccountNumber(''), { masked: '', last4: '' });
});

test('formatPlanPrice formats INR and USD cleanly', () => {
  assert.equal(formatPlanPrice(499, 'INR'), '₹499');
  assert.equal(formatPlanPrice(1499, 'INR'), '₹1,499');
  assert.equal(formatPlanPrice(19, 'USD'), '$19');
});

test('buildUpiPaymentUri and generateQrMatrix produce valid deterministic QR grid', () => {
  const uri = buildUpiPaymentUri({
    upiId: 'studio@okaxis',
    payeeName: 'Komal Studio',
    amount: 499,
    currency: 'INR',
    planName: 'Pro Creator',
  });
  assert.ok(uri.startsWith('upi://pay?pa=studio%40okaxis'));
  const matrix = generateQrMatrix(uri);
  assert.equal(matrix.length, 21);
  assert.equal(matrix[0].length, 21);
  assert.equal(matrix[0][0], true);
});

test('developer batch clamping, email check, backup sanitization, and public payment redaction', () => {
  assert.equal(clampDeveloperBatchSize(0), 1);
  assert.equal(clampDeveloperBatchSize(45), 30);
  assert.equal(clampDeveloperBatchSize(12), 12);
  assert.equal(clampDeveloperBatchSize(Number.NaN), 30);

  assert.equal(isValidDeveloperEmail('komalrajput5515@gmail.com'), true);
  assert.equal(isValidDeveloperEmail('invalid-email'), false);

  const sanitized = sanitizeBackupState({
    planId: 'pro',
    ownerPasscodeSalt: 'secret-salt',
    ownerPasscodeHash: 'secret-hash',
    developerConfig: { maxScenesPerBatch: 15 },
  });
  assert.equal('ownerPasscodeSalt' in sanitized, false);
  assert.equal('ownerPasscodeHash' in sanitized, false);
  assert.equal(sanitized.planId, 'pro');

  const redacted = maskSummaryPaymentsForPublic(
    makeSummary({
      paymentCount: 0,
      payments: [
        {
          id: 'pay_1',
          planId: 'pro',
          amount: 499,
          currency: 'INR',
          paymentMethod: 'upi',
          transactionRef: 'UTR123456',
          payerName: 'Test User',
          payerEmail: 'user@example.com',
          createdAt: 1000,
        },
      ],
    })
  );
  assert.equal(redacted.payments.length, 0);
  assert.equal(redacted.paymentCount, 1);
});
