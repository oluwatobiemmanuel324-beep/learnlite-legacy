import https from 'node:https';

const OPAY_SANDBOX_BASE_URL = 'https://sandbox-cashierapi.opaycheckout.com';
const OPAY_PRODUCTION_BASE_URL = 'https://cashierapi.opaycheckout.com';
const CHECKOUT_PATH = '/api/v1/international/cashier/create';
const LOCAL_MERCHANT_ID = '256626110711702';
const isLocalDevelopment = () => process.env.NODE_ENV !== 'production';

const getConfig = () => {
  const environment = String(process.env.OPAY_ENV || 'production').toLowerCase() === 'sandbox'
    ? 'sandbox'
    : 'production';
  return {
    environment,
    baseUrl: environment === 'sandbox'
      ? OPAY_SANDBOX_BASE_URL
      : (process.env.OPAY_BASE_URL || OPAY_PRODUCTION_BASE_URL),
    merchantId: process.env.OPAY_MERCHANT_ID || (isLocalDevelopment() ? LOCAL_MERCHANT_ID : null),
    publicKey: process.env.OPAY_PUBLIC_KEY || null,
    secretKey: process.env.OPAY_SECRET_KEY,
    returnUrl: process.env.OPAY_RETURN_URL || (isLocalDevelopment() ? 'http://localhost:5173/payment/callback' : null),
    callbackUrl: process.env.OPAY_CALLBACK_URL || (isLocalDevelopment() ? 'http://localhost:5000/api/v1/payments/opay-webhook' : null),
  };
};

export function getMissingOpayConfig() {
  const { merchantId, secretKey, returnUrl, callbackUrl } = getConfig();
  return [
    !merchantId ? 'OPAY_MERCHANT_ID' : null,
    !secretKey ? 'OPAY_SECRET_KEY' : null,
    !returnUrl ? 'OPAY_RETURN_URL' : null,
    !callbackUrl ? 'OPAY_CALLBACK_URL' : null,
  ].filter(Boolean);
}

export const isOpayConfigured = () => getMissingOpayConfig().length === 0;

function requestWithHttpsAgent(endpointUrl, options) {
  return new Promise((resolve, reject) => {
    const endpoint = new URL(endpointUrl);
    const request = https.request(endpoint, {
      method: options.method,
      headers: options.headers,
      agent: new https.Agent({ keepAlive: true }),
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve({
          ok: response.statusCode >= 200 && response.statusCode < 300,
          status: response.statusCode,
          json: async () => {
            try {
              return body ? JSON.parse(body) : {};
            } catch {
              return {};
            }
          },
        });
      });
    });

    request.on('error', reject);
    request.write(options.body);
    request.end();
  });
}

export async function createOpayCheckout({
  reference,
  productName,
  productDesc,
  amount,
  returnUrl,
  callbackUrl,
  userPhone,
  userRequestIp,
}) {
  const config = getConfig();
  const missing = getMissingOpayConfig();
  if (missing.length > 0) {
    console.error('[OPay] Checkout unavailable; missing environment variables:', missing.join(', '));
    const error = new Error('OPay is not configured.');
    error.code = 'OPAY_NOT_CONFIGURED';
    error.missing = missing;
    throw error;
  }

  const endpointUrl = `${config.baseUrl}${process.env.OPAY_CHECKOUT_PATH || CHECKOUT_PATH}`;
  const requestOptions = {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.secretKey}`,
      MerchantId: config.merchantId,
      ...(config.publicKey ? { PublicKey: config.publicKey } : {}),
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
      returnUrl: returnUrl || config.returnUrl,
      callbackUrl: callbackUrl || config.callbackUrl,
    }),
  };

  let response;
  try {
    response = await fetch(endpointUrl, requestOptions);
  } catch (error) {
    console.error('[OPay Detailed Fetch Error]', {
      message: error.message,
      cause: error.cause,
      code: error.code,
      endpoint: endpointUrl,
    });

    try {
      console.warn('[OPay] Retrying checkout request with the HTTPS agent fallback');
      response = await requestWithHttpsAgent(endpointUrl, requestOptions);
    } catch (fallbackError) {
      console.error('[OPay HTTPS Agent Error]', {
        message: fallbackError.message,
        cause: fallbackError.cause,
        code: fallbackError.code,
        endpoint: endpointUrl,
      });
      error.fallbackError = fallbackError.message;
      throw error;
    }
  }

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
