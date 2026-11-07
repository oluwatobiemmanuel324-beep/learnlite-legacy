import db from '../config/db.js';
import {
  purchaseCoinsFromWallet,
  disburseRoyalties,
  royaltiesToCoins,
  ROYALTIES_PER_COIN,
  NAIRA_PER_COIN,
} from '../services/coinService.js';
import { createOpayCheckout } from '../services/opayService.js';

const OPAY_DEPOSIT_FEE_NAIRA = 50;
const MONTHLY_STIPEND_ROYALTIES = 50000;

export const initiateOPayDeposit = async (req, res) => {
  const userId = req.user?.id;
  const depositAmount = parseInt(req.body.amount, 10);
  if (!depositAmount || depositAmount < 100) {
    return res.status(400).json({ success: false, message: 'Minimum deposit amount is ₦100.' });
  }

  const totalCharge = depositAmount + OPAY_DEPOSIT_FEE_NAIRA;
  const reference = `deposit_${userId}_${Date.now()}`;
  try {
    const wallet = await db.wallet.upsert({ where: { userId }, update: {}, create: { userId } });
    await db.walletLedger.create({
      data: {
        walletId: wallet.id,
        tokenAmount: 0,
        nairaValue: depositAmount,
        type: 'DEPOSIT',
        status: 'PENDING',
        reference,
        description: `OPay deposit of ₦${depositAmount.toLocaleString()} (₦${OPAY_DEPOSIT_FEE_NAIRA} gateway fee applied)`,
      },
    });
    const payload = await createOpayCheckout({
      reference,
      productName: 'LearnLite Wallet Deposit',
      productDesc: `Deposit ₦${depositAmount.toLocaleString()} + ₦${OPAY_DEPOSIT_FEE_NAIRA} gateway fee`,
      amount: totalCharge,
      returnUrl: process.env.OPAY_RETURN_URL,
      callbackUrl: process.env.OPAY_CALLBACK_URL,
    });
    return res.status(201).json({
      success: true,
      reference,
      depositAmount,
      fee: OPAY_DEPOSIT_FEE_NAIRA,
      totalCharge,
      checkoutUrl: payload.data?.cashierUrl || payload.cashierUrl || null,
    });
  } catch (error) {
    console.error('[Deposit] OPay initiation error:', error.message);
    await db.walletLedger.updateMany({
      where: { reference, status: 'PENDING' },
      data: { status: 'FAILED', description: 'OPay checkout request failed' },
    }).catch((ledgerError) => console.error('[Deposit] Failed to mark ledger:', ledgerError.message));
    return res.status(error.code === 'OPAY_NOT_CONFIGURED' ? 503 : 502)
      .json({ success: false, message: 'Failed to initiate deposit.' });
  }
};

export const getCoinBalance = async (req, res) => {
  try {
    const wallet = await db.wallet.findUnique({ where: { userId: req.user?.id } });
    return res.json({
      success: true,
      data: {
        coinBalance: wallet?.coinBalance || 0,
        royaltiesBalance: wallet?.royaltiesBalance || 0,
        nairaBalance: wallet?.balance || 0,
        pendingCoinConversion: royaltiesToCoins(wallet?.royaltiesBalance || 0),
      },
      economy: { royaltiesPerCoin: ROYALTIES_PER_COIN, nairaPerCoin: NAIRA_PER_COIN },
    });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to load coin balance.' });
  }
};

export const buyCoins = async (req, res) => {
  try {
    const coinsToBuy = parseInt(req.body.coins, 10);
    if (!coinsToBuy || coinsToBuy < 1) return res.status(400).json({ success: false, message: 'You must buy at least 1 Coin.' });
    const wallet = await purchaseCoinsFromWallet(req.user.id, coinsToBuy);
    return res.json({ success: true, message: `${coinsToBuy} Coin(s) purchased successfully!`, coinBalance: wallet.coinBalance, nairaBalance: wallet.balance });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message || 'Coin purchase failed.' });
  }
};

export const getCoinTransactionHistory = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const [transactions, total] = await Promise.all([
      db.coinTransaction.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: limit, skip: (page - 1) * limit }),
      db.coinTransaction.count({ where: { userId: req.user.id } }),
    ]);
    return res.json({ success: true, data: { transactions, total, page, limit } });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to load coin history.' });
  }
};

export const adminDisburseMonthlyStipendsHandler = async (req, res) => {
  try {
    const topInstructors = await db.instructorGroup.findMany({
      where: { activityScore: { gte: 100 } },
      orderBy: { activityScore: 'desc' },
      take: 20,
      select: { instructorId: true, activityScore: true, name: true },
    });
    const results = [];
    for (const group of topInstructors) {
      const ref = `monthly_stipend_${group.instructorId}_${Date.now()}`;
      try {
        const result = await disburseRoyalties(group.instructorId, MONTHLY_STIPEND_ROYALTIES, 'MONTHLY_STIPEND', ref);
        results.push({ instructorId: group.instructorId, name: group.name, ...result });
      } catch (error) {
        results.push({ instructorId: group.instructorId, error: error.message });
      }
    }
    return res.json({ success: true, disbursed: results.filter((result) => !result.error).length, results });
  } catch (error) {
    console.error('[Admin] Monthly stipend disbursement error:', error.message);
    return res.status(500).json({ success: false, message: 'Stipend disbursement failed.' });
  }
};
