import https from 'node:https';
import crypto from 'node:crypto';

export const generateOpaySignature = (data, secretKey) => {
  return crypto
    .createHmac('sha512', secretKey)
    .update(JSON.stringify(data))
    .digest('hex');
};

const OPAY_SANDBOX_BASE_URL = 'https://testapi.opaycheckout.com';
const OPAY_PRODUCTION_BASE_URL = 'https://cashierapi.opaycheckout.com';
const OPAY_CHECKOUT_PATH = '/api/v1/international/cashier/create';
const LOCAL_MERCHANT_ID = '256626110711702';
const LOCAL_RETURN_URL = 'http://localhost:5173/payment/callback';
const LOCAL_CALLBACK_URL = 'http://localhost:5000/api/v1/payments/opay-webhook';

const isLocalDevelopment = () => process.env.NODE_ENV !== 'production';

function getRuntimeConfig() {
  // Resolve environment variables only when a checkout request is initialized.
  const environment = String(process.env.OPAY_ENV || 'production').toLowerCase() === 'sandbox'
    ? 'sandbox'
    : 'production';
  const useLocalFallbacks = isLocalDevelopment();
  return {
    environment,
    checkoutUrl: `${environment === 'sandbox' ? OPAY_SANDBOX_BASE_URL : OPAY_PRODUCTION_BASE_URL}${OPAY_CHECKOUT_PATH}`,
    merchantId: process.env.OPAY_MERCHANT_ID || (useLocalFallbacks ? LOCAL_MERCHANT_ID : null),
    publicKey: process.env.OPAY_PUBLIC_KEY || process.env.OPAY_SECRET_KEY,
    secretKey: process.env.OPAY_SECRET_KEY,
    returnUrl: process.env.OPAY_RETURN_URL || (useLocalFallbacks ? LOCAL_RETURN_URL : null),
    callbackUrl: process.env.OPAY_CALLBACK_URL || (useLocalFallbacks ? LOCAL_CALLBACK_URL : null),
  };
}

export function getMissingOpayConfig() {
  const { merchantId, secretKey, returnUrl, callbackUrl } = getRuntimeConfig();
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
      family: 4,
      timeout: 15000,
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
    request.on('timeout', () => {
      request.destroy();
      reject(new Error(`HTTPS request timed out after 15000ms: ${endpointUrl}`));
    });
    if (options.body) {
      request.write(options.body);
    }
    request.end();
  });
}

function createMockCheckout(returnUrl) {
  const mockReference = `MOCK_OPAY_${Date.now()}`;
  const mockReturnUrl = `${returnUrl || LOCAL_RETURN_URL}?status=SUCCESS&reference=${mockReference}`;

  console.warn('[OPay Network Alert] Falling back to Mock Checkout Mode for beta testing.');
  return {
    code: '00000',
    message: 'SUCCESS (MOCK)',
    data: {
      cashierUrl: mockReturnUrl,
      reference: mockReference,
    },
  };
}

export async function initializeOpayCheckout({
  reference,
  productName,
  productDesc,
  amount,
  returnUrl,
  callbackUrl,
  userPhone,
  userRequestIp,
}) {
  const config = getRuntimeConfig();
  const missing = [
    !config.merchantId ? 'OPAY_MERCHANT_ID' : null,
    !config.publicKey && !config.secretKey ? 'OPAY_PUBLIC_KEY / OPAY_SECRET_KEY' : null,
    !config.returnUrl ? 'OPAY_RETURN_URL' : null,
    !config.callbackUrl ? 'OPAY_CALLBACK_URL' : null,
  ].filter(Boolean);

  const mockEnabled = process.env.OPAY_MOCK === 'true';
  if (mockEnabled) {
    console.warn('[OPay] OPAY_MOCK=true detected, generating mock checkout.');
    return createMockCheckout(returnUrl || config.returnUrl);
  }

  if (missing.length > 0) {
    console.error('[OPay] Checkout unavailable; missing environment variables:', missing.join(', '));
    const error = new Error('OPay is not configured.');
    error.code = 'OPAY_NOT_CONFIGURED';
    error.missing = missing;
    throw error;
  }

  const numericAmount = Number(amount);
  if (!Number.isSafeInteger(numericAmount) || numericAmount <= 0) {
    const error = new Error('OPay checkout amount must be a positive whole number of NGN.');
    error.code = 'OPAY_INVALID_AMOUNT';
    throw error;
  }

  const endpointUrl = config.checkoutUrl;
  const payload = {
    country: 'NG',
    reference,
    amount: { total: numericAmount, currency: 'NGN' },
    returnUrl: returnUrl || config.returnUrl,
    callbackUrl: callbackUrl || config.callbackUrl,
    product: {
      name: productName || 'LearnLite Pro',
      description: productDesc || 'LearnLite Pro monthly subscription',
    },
    userPhone: userPhone || undefined,
    userRequestIp: userRequestIp || undefined,
  };

  // Compute HMAC-SHA512 signature
  const signature = generateOpaySignature(payload, config.secretKey || config.publicKey);

  const authHeader = `Bearer ${config.publicKey || config.secretKey}`;
  const requestOptions = {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      MerchantId: config.merchantId,
      Signature: signature,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  };

  console.log('[OPay Request URL]:', endpointUrl);
  console.log('[OPay Request Body]:', JSON.stringify(payload, null, 2));
  console.log('[OPay Signature]:', signature);

  let response;
  try {
    // Prefer native HTTPS agent with IPv4 resolution to prevent DNS/IPv6 routing hangs
    response = await requestWithHttpsAgent(endpointUrl, requestOptions);
  } catch (agentError) {
    console.warn('[OPay] HTTPS agent failed, attempting global fetch fallback:', agentError.message);
    try {
      response = await fetch(endpointUrl, requestOptions);
    } catch (fetchError) {
      console.error('[OPay Detailed Fetch Error]:', {
        message: fetchError.message,
        stack: fetchError.stack,
        cause: fetchError.cause,
        code: fetchError.code,
        endpoint: endpointUrl,
      });
      fetchError.agentError = agentError.message;
      throw fetchError;
    }
  }

  const responseData = await response.json().catch(() => ({}));
  console.log('[OPay API Response]:', JSON.stringify(responseData, null, 2));

  if (!response.ok || (responseData.code && responseData.code !== '00000')) {
    const error = new Error(responseData.message || 'OPay checkout failed.');
    error.code = 'OPAY_CHECKOUT_FAILED';
    error.payload = responseData;
    throw error;
  }

  return responseData;
}

export const createOpayCheckout = initializeOpayCheckout;

export function logOpayWebhook(reference, payload) {
  console.log('[OPay] Webhook received', {
    reference,
    status: payload?.status,
    amount: payload?.amount,
    event: payload?.event,
  });
}
