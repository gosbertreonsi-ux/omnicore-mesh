import crypto from 'crypto';

function requiredKey(): string {
  const key = process.env.HMAC_SECRET_KEY;
  if (!key || Buffer.byteLength(key) < 32) throw new Error('HMAC_SECRET_KEY must contain at least 32 bytes');
  return key;
}

/**
 * Deterministically stringifies an object by sorting its keys alphabetically.
 * Ensures identical string hashes across networks regardless of object key order.
 */
function deterministicStringify(obj: any): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return '[' + obj.map(deterministicStringify).join(',') + ']';
  }
  const sortedKeys = Object.keys(obj).sort();
  const properties = sortedKeys.map(key => `${JSON.stringify(key)}:${deterministicStringify(obj[key])}`);
  return '{' + properties.join(',') + '}';
}

export function calculateHmacSignature(payload: object): string {
  // Use our new deterministic sort tool instead of JSON.stringify
  const serializedPayload = deterministicStringify(payload);
  return crypto
    .createHmac('sha256', requiredKey())
    .update(serializedPayload)
    .digest('hex');
}

export function verifyHmacSignature(payload: object, incomingSignature: string | undefined): boolean {
  if (typeof incomingSignature !== 'string' || !/^[a-fA-F0-9]{64}$/.test(incomingSignature)) return false;
  if (!process.env.HMAC_SECRET_KEY || Buffer.byteLength(process.env.HMAC_SECRET_KEY) < 32) return false;

  const calculatedSignature = calculateHmacSignature(payload);

  if (calculatedSignature.length !== incomingSignature.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(calculatedSignature, 'hex'),
    Buffer.from(incomingSignature, 'hex')
  );
}
