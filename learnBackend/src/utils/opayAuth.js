import crypto from 'crypto';

export const verifyOpaySignature = (payload, signature, secretKey) => {
  if (!signature || !secretKey) return false;
  const hmac = crypto.createHmac('sha512', secretKey).update(JSON.stringify(payload)).digest('hex');
  return hmac === signature;
};
