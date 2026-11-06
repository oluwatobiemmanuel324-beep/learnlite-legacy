import db from '../config/db.js';
import { executeP2PGift, contributeToThriftPool } from '../services/walletService.js';

const PRO_AMOUNT_NGN = 2000;

export const activateProSubscription = async (userId, reference = `pro_${userId}_${Date.now()}`) => {
  return await db.$transaction(async (tx) => {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const user = await tx.user.update({
      where: { id: userId },
      data: {
        isPro: true,
        proActivatedAt: new Date(),
        proExpiresAt: expiresAt,
      },
    });

    const wallet = await tx.wallet.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });

    await tx.walletLedger.upsert({
      where: { reference },
      update: {
        status: 'COMPLETED',
        nairaValue: PRO_AMOUNT_NGN,
        type: 'PRO_SUBSCRIPTION',
        tokenAmount: 0,
      },
      create: {
        walletId: wallet.id,
        tokenAmount: 0,
        nairaValue: PRO_AMOUNT_NGN,
        type: 'PRO_SUBSCRIPTION',
        reference,
        status: 'COMPLETED',
        description: 'LearnLite Pro monthly subscription',
      },
    });

    const pool = await tx.royaltyPool.upsert({
      where: { id: 'royalty-pool' },
      update: { balance: { increment: PRO_AMOUNT_NGN } },
      create: { id: 'royalty-pool', balance: PRO_AMOUNT_NGN },
    });

    await tx.royaltyLedger.create({
      data: {
        poolId: pool.id,
        amount: PRO_AMOUNT_NGN,
        source: 'PRO_SUBSCRIPTION',
        reference,
        description: 'LearnLite Pro subscription contribution',
      },
    });

    return { user, wallet, pool };
  });
};

export const initiateProCheckout = async (req, res) => {
  const userId = req.user.id;
  const reference = `pro_${userId}_${Date.now()}`;
  const apiUrl = process.env.OPAY_CHECKOUT_URL || 'https://api.opaycheckout.com/api/v1/international/cashier/create';
  const merchantId = process.env.OPAY_MERCHANT_ID;
  const secretKey = process.env.OPAY_SECRET_KEY;
  if (!merchantId || !secretKey || secretKey === 'your_opay_secret_key_here') {
    return res.status(503).json({
      success: false,
      message: 'Pro payments are temporarily unavailable. Please try again later.',
    });
  }

  try {
    const wallet = await db.wallet.upsert({
      where: { userId },
      update: {},
      create: { userId }
    });

    await db.walletLedger.create({
      data: {
        walletId: wallet.id,
        tokenAmount: 0,
        nairaValue: PRO_AMOUNT_NGN,
        type: 'PRO_SUBSCRIPTION',
        status: 'PENDING',
        reference,
        description: 'LearnLite Pro monthly subscription'
      }
    });

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        MerchantId: merchantId,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        reference,
        mchShortName: process.env.OPAY_MERCHANT_NAME || 'LearnLite',
        productName: 'LearnLite Pro',
        productDesc: 'LearnLite Pro monthly subscription',
        userPhone: req.user.phone || '',
        userRequestIp: req.ip,
        amount: { total: PRO_AMOUNT_NGN, currency: 'NGN' },
        returnUrl: process.env.OPAY_RETURN_URL,
        callbackUrl: process.env.OPAY_CALLBACK_URL
      })
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok || (payload.code && payload.code !== '00000')) {
      await db.walletLedger.updateMany({
        where: { reference, status: 'PENDING' },
        data: { status: 'FAILED', description: payload.message || 'OPay checkout initialization failed' },
      });
      return res.status(502).json({
        success: false,
        reference,
        message: 'OPay checkout could not be initialized.',
      });
    }

    return res.status(201).json({
      success: true,
      reference,
      checkoutUrl: payload.data?.cashierUrl || payload.cashierUrl || null
    });
  } catch (error) {
    console.error('[OPay checkout] Initialization failed:', error.message);
    await db.walletLedger.updateMany({
      where: { reference, status: 'PENDING' },
      data: { status: 'FAILED', description: 'OPay checkout request failed' },
    }).catch((ledgerError) => console.error('[OPay checkout] Failed to mark ledger:', ledgerError.message));
    return res.status(502).json({ success: false, message: 'Failed to initialize Pro payment.' });
  }
};

export const getProStatus = async (req, res) => {
  try {
    const account = await db.user.findUnique({
      where: { id: req.user.id },
      select: { isPro: true, proActivatedAt: true, proExpiresAt: true }
    });
    if (!account) return res.status(404).json({ success: false, message: 'User account not found.' });
    const isPro = account.isPro && (!account.proExpiresAt || account.proExpiresAt > new Date());
    return res.status(200).json({ success: true, isPro, proActivatedAt: account.proActivatedAt, proExpiresAt: account.proExpiresAt });
  } catch (error) {
    console.error('[Pro status] Failed to load status:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to load Pro status.' });
  }
};

export const getWalletOverview = async (req, res) => {
  try {
    const wallet = await db.wallet.findUnique({
      where: { userId: req.user.id },
      include: { ledgers: { orderBy: { createdAt: 'desc' }, take: 20 } },
    });
    return res.status(200).json({ success: true, data: { balance: wallet?.balance || 0, ledgers: wallet?.ledgers || [] } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch wallet overview.' });
  }
};

export const sendGift = async (req, res) => {
  try {
    const { recipientId, amount, message } = req.body;
    const senderId = req.user.id;
    if (!recipientId || !amount || amount <= 0) return res.status(400).json({ success: false, message: 'Invalid data.' });
    if (recipientId === senderId) return res.status(400).json({ success: false, message: 'Cannot gift self.' });

    const gift = await executeP2PGift(senderId, recipientId, parseInt(amount), message);
    return res.status(200).json({ success: true, message: 'Gift sent successfully!', data: gift });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message || 'Transaction failed.' });
  }
};

export const contributeThrift = async (req, res) => {
  try {
    const { groupId, amount } = req.body;
    if (!groupId || !amount || amount <= 0) return res.status(400).json({ success: false, message: 'Invalid data.' });

    const contribution = await contributeToThriftPool(req.user.id, groupId, parseInt(amount));
    return res.status(200).json({ success: true, message: 'Contributed successfully.', data: contribution });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message || 'Contribution failed.' });
  }
};

export const getClassThriftPool = async (req, res) => {
  try {
    const classWallet = await db.classWallet.findUnique({
      where: { groupId: req.params.groupId },
      include: { contributions: { include: { user: { select: { id: true, fullName: true, avatarUrl: true } } }, orderBy: { createdAt: 'desc' }, take: 30 } },
    });
    return res.status(200).json({ success: true, data: { balance: classWallet?.balance || 0, contributions: classWallet?.contributions || [] } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to retrieve thrift pool.' });
  }
};
