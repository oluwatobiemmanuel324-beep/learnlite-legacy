import crypto from 'crypto';

export const verifyOpaySignature = (payload, signature, secretKey) => {
  if (!signature || !secretKey) return false;
  const hmac = crypto.createHmac('sha512', secretKey).update(JSON.stringify(payload)).digest('hex');
  const expected = Buffer.from(hmac, 'utf8');
  const received = Buffer.from(String(signature).replace(/^Bearer\s+/i, '').trim(), 'utf8');
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};
