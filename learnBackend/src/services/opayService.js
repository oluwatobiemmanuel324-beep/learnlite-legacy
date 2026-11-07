const SANDBOX_BASE_URL = 'https://sandbox-cashierapi.opayweb.com';
const PRODUCTION_BASE_URL = 'https://api.opaycheckout.com';
const CHECKOUT_PATH = '/api/v1/international/cashier/create';

const getConfig = () => {
  const environment = process.env.OPAY_ENV === 'sandbox' ? 'sandbox' : 'production';
  return {
    environment,
    baseUrl: environment === 'sandbox'
      ? SANDBOX_BASE_URL
      : (process.env.OPAY_BASE_URL || PRODUCTION_BASE_URL),
    merchantId: process.env.OPAY_MERCHANT_ID,
    publicKey: process.env.OPAY_PUBLIC_KEY,
    secretKey: process.env.OPAY_SECRET_KEY,
  };
};

export const isOpayConfigured = () => {
  const { merchantId, publicKey, secretKey } = getConfig();
  return Boolean(
    merchantId &&
    publicKey &&
    secretKey &&
    ![merchantId, publicKey, secretKey].some((value) => String(value).includes('your_opay_'))
  );
};

export async function createOpayCheckout({ reference, productName, productDesc, amount, returnUrl, callbackUrl, userPhone, userRequestIp }) {
  const config = getConfig();
  if (!isOpayConfigured()) {
    const error = new Error('OPay is not configured.');
    error.code = 'OPAY_NOT_CONFIGURED';
    throw error;
  }

  const response = await fetch(`${config.baseUrl}${process.env.OPAY_CHECKOUT_PATH || CHECKOUT_PATH}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.secretKey}`,
      MerchantId: config.merchantId,
      PublicKey: config.publicKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      reference,
      mchShortName: process.env.OPAY_MERCHANT_NAME || 'LearnLite',
      productName,
      productDesc,
      userPhone: userPhone || '',
      userRequestIp: userRequestIp || '',
      amount: { total: amount, currency: 'NGN' },
      returnUrl,
      callbackUrl,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  console.log('[OPay] Checkout response', {
    environment: config.environment,
    reference,
    status: response.status,
    code: payload.code,
  });

  if (!response.ok || (payload.code && payload.code !== '00000')) {
    const error = new Error(payload.message || 'OPay checkout failed.');
    error.code = 'OPAY_CHECKOUT_FAILED';
    error.payload = payload;
    throw error;
  }

  return payload;
}

export function logOpayWebhook(reference, payload) {
  console.log('[OPay] Webhook received', {
    reference,
    status: payload?.status,
    amount: payload?.amount,
    event: payload?.event,
  });
}
