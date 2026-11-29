import db from '../config/db.js';
import { executeP2PGift, contributeToThriftPool } from '../services/walletService.js';
import { createOpayCheckout } from '../services/opayService.js';

const PRO_AMOUNT_NGN = 2000;

export const activateProSubscription = async (userId, reference = `pro_${userId}_${Date.now()}`) => (
  db.$transaction(async (tx) => {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);
    const user = await tx.user.update({
      where: { id: userId },
      data: { isPro: true, proActivatedAt: new Date(), proExpiresAt: expiresAt },
    });
    const wallet = await tx.wallet.upsert({ where: { userId }, update: {}, create: { userId } });
    await tx.walletLedger.upsert({
      where: { reference },
      update: { status: 'COMPLETED', nairaValue: PRO_AMOUNT_NGN, type: 'PRO_SUBSCRIPTION', tokenAmount: 0 },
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
  })
);

export const initiateProCheckout = async (req, res) => {
  const userId = req.user.id;
  // OPay limits reference length to [1~50] chars.
  // 'pro_' (4) + UUID (36) + '_' (1) + base36 timestamp (<=8) = 49 chars maximum.
  const shortTimestamp = Date.now().toString(36);
  const reference = `pro_${userId}_${shortTimestamp}`;
  try {
    const wallet = await db.wallet.upsert({ where: { userId }, update: {}, create: { userId } });
    await db.walletLedger.create({
      data: {
        walletId: wallet.id,
        tokenAmount: 0,
        nairaValue: PRO_AMOUNT_NGN,
        type: 'PRO_SUBSCRIPTION',
        status: 'PENDING',
        reference,
        description: 'LearnLite Pro monthly subscription',
      },
    });
    const payload = await createOpayCheckout({
      reference,
      productName: 'LearnLite Pro',
      productDesc: 'LearnLite Pro monthly subscription',
      userPhone: req.user.phone,
      userRequestIp: req.ip,
      amount: PRO_AMOUNT_NGN,
      returnUrl: process.env.OPAY_RETURN_URL,
      callbackUrl: process.env.OPAY_CALLBACK_URL,
    });
    const cashierUrl = payload.data?.cashierUrl || payload.cashierUrl || null;
    return res.status(200).json({
      success: true,
      reference,
      cashierUrl,
      checkoutUrl: cashierUrl,
    });
  } catch (error) {
    console.error('[OPay checkout] Initialization failed:', error.message);
    await db.walletLedger.updateMany({
      where: { reference, status: 'PENDING' },
      data: { status: 'FAILED', description: 'OPay checkout request failed' },
    }).catch((ledgerError) => console.error('[OPay checkout] Failed to mark ledger:', ledgerError.message));
    return res.status(error.code === 'OPAY_NOT_CONFIGURED' ? 503 : 502)
      .json({ success: false, message: 'Failed to initialize Pro payment.' });
  }
};

export const getProStatus = async (req, res) => {
  try {
    const account = await db.user.findUnique({
      where: { id: req.user.id },
      select: { isPro: true, proActivatedAt: true, proExpiresAt: true },
    });
    if (!account) return res.status(404).json({ success: false, message: 'User account not found.' });
    const isPro = account.isPro && (!account.proExpiresAt || account.proExpiresAt > new Date());
    return res.json({ success: true, isPro, proActivatedAt: account.proActivatedAt, proExpiresAt: account.proExpiresAt });
  } catch (error) {
    console.error('[Pro status] Failed to load status:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to load Pro status.' });
  }
};

export const getWalletOverview = async (req, res) => {
  try {
    const wallet = await db.wallet.findUnique({
      where: { userId: req.user.id },
      include: { Ledgers: { orderBy: { createdAt: 'desc' }, take: 20 } },
    });
    return res.json({ success: true, data: { balance: wallet?.balance || 0, ledgers: wallet?.Ledgers || [] } });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to fetch wallet overview.' });
  }
};

export const sendGift = async (req, res) => {
  try {
    const { recipientId, amount, message } = req.body;
    if (!recipientId || !amount || amount <= 0) return res.status(400).json({ success: false, message: 'Invalid data.' });
    if (recipientId === req.user.id) return res.status(400).json({ success: false, message: 'Cannot gift self.' });
    const gift = await executeP2PGift(req.user.id, recipientId, parseInt(amount, 10), message);
    return res.json({ success: true, message: 'Gift sent successfully!', data: gift });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message || 'Transaction failed.' });
  }
};

export const contributeThrift = async (req, res) => {
  try {
    const { groupId, amount } = req.body;
    if (!groupId || !amount || amount <= 0) return res.status(400).json({ success: false, message: 'Invalid data.' });
    const contribution = await contributeToThriftPool(req.user.id, groupId, parseInt(amount, 10));
    return res.json({ success: true, message: 'Contributed successfully.', data: contribution });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message || 'Contribution failed.' });
  }
};

export const getClassThriftPool = async (req, res) => {
  try {
    const classWallet = await db.classWallet.findUnique({
      where: { groupId: req.params.groupId },
      include: {
        contributions: {
          include: { user: { select: { id: true, fullName: true, avatarUrl: true } } },
          orderBy: { createdAt: 'desc' },
          take: 30,
        },
      },
    });
    return res.json({ success: true, data: { balance: classWallet?.balance || 0, contributions: classWallet?.contributions || [] } });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to retrieve thrift pool.' });
  }
};
