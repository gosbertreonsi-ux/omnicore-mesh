import { expect, test, describe, beforeEach, afterEach, vi } from 'vitest';
import { calculateHmacSignature, verifyHmacSignature } from './security.ts';

describe('🛡️ OmniCore Security Layer Tests', () => {
  beforeEach(() => vi.stubEnv('HMAC_SECRET_KEY', 'test-only-fixture-not-for-production-123456'));
  afterEach(() => vi.unstubAllEnvs());
  const testPayload = { transactionId: 'tx_test_123', amount: 99.99 };

  test('PASSES completely authentic signed payloads', () => {
    const validSignature = calculateHmacSignature(testPayload);
    const result = verifyHmacSignature(testPayload, validSignature);
    expect(result).toBe(true);
  });

  test('DROPS payloads with tampered or forged signatures', () => {
    const maliciousSignature = 'fake_signature_hash_value';
    const result = verifyHmacSignature(testPayload, maliciousSignature);
    expect(result).toBe(false);
  });
  test('rejects malformed hex and tampered payloads', () => {
    expect(verifyHmacSignature(testPayload, 'z'.repeat(64))).toBe(false);
    expect(verifyHmacSignature({ ...testPayload, amount: 1 }, calculateHmacSignature(testPayload))).toBe(false);
  });
  test('fails closed without configured secret', () => {
    vi.stubEnv('HMAC_SECRET_KEY', '');
    expect(verifyHmacSignature(testPayload, 'a'.repeat(64))).toBe(false);
    expect(() => calculateHmacSignature(testPayload)).toThrow();
  });
});
