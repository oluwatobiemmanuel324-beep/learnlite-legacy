/**
 * Coin & Wallet Economy Controller
 * Handles:
 *  - OPay Bank Deposit with ₦50 flat fee
 *  - Coin purchase from wallet balance
 *  - Coin balance check
 *  - Royalties overview
 *  - Monthly creator stipend disbursement (admin-initiated)
 */

import db from '../config/db.js';
import {
  purchaseCoinsFromWallet,
  disburseRoyalties,
  royaltiesToCoins,
  ROYALTIES_PER_COIN,
  NAIRA_PER_COIN,
} from '../services/coinService.js';

const OPAY_DEPOSIT_FEE_NAIRA = 50; // ₦50 flat gateway fee on every deposit
const MONTHLY_STIPEND_ROYALTIES = 50000; // Royalties disbursed monthly to top instructors

// ─── POST /api/v1/wallet/deposit — Initiate OPay bank deposit with ₦50 fee ────
export const initiateOPayDeposit = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { amount } = req.body; // naira amount user wants deposited
    const depositAmount = parseInt(amount);

    if (!depositAmount || depositAmount < 100) {
      return res.status(400).json({
        success: false,
        message: 'Minimum deposit amount is ₦100.',
      });
    }

    const totalCharge = depositAmount + OPAY_DEPOSIT_FEE_NAIRA;
    const reference = `deposit_${userId}_${Date.now()}`;

    const wallet = await db.wallet.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });

    // Record pending ledger for the deposit (net of fee)
    await db.walletLedger.create({
      data: {
        walletId: wallet.id,
        tokenAmount: 0,
        nairaValue: depositAmount,
        type: 'DEPOSIT',
        status: 'PENDING',
        reference,
        description: `OPay deposit of ₦${depositAmount.toLocaleString()} (₦${OPAY_DEPOSIT_FEE_NAIRA} gateway fee applied, total charge ₦${totalCharge.toLocaleString()})`,
      },
    });

    // Record fee ledger
    const feeRef = `deposit_fee_${userId}_${Date.now()}`;
    await db.walletLedger.create({
      data: {
        walletId: wallet.id,
        tokenAmount: 0,
        nairaValue: OPAY_DEPOSIT_FEE_NAIRA,
        type: 'OPAY_DEPOSIT_FEE',
        status: 'COMPLETED',
        reference: feeRef,
        description: `OPay gateway flat fee for deposit ref ${reference}`,
      },
    });

    const apiUrl = process.env.OPAY_CHECKOUT_URL || 'https://api.opaycheckout.com/api/v1/international/cashier/create';
    const merchantId = process.env.OPAY_MERCHANT_ID;
    const secretKey = process.env.OPAY_SECRET_KEY;
    if (!merchantId || !secretKey || secretKey === 'your_opay_secret_key_here') {
      await db.walletLedger.updateMany({
        where: { reference, status: 'PENDING' },
        data: { status: 'FAILED', description: 'OPay payment configuration is unavailable' },
      });
      return res.status(503).json({
        success: false,
        message: 'Wallet deposits are temporarily unavailable. Please try again later.',
      });
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        MerchantId: merchantId,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference,
        mchShortName: process.env.OPAY_MERCHANT_NAME || 'LearnLite',
        productName: 'LearnLite Wallet Deposit',
        productDesc: `Deposit ₦${depositAmount.toLocaleString()} + ₦${OPAY_DEPOSIT_FEE_NAIRA} gateway fee`,
        amount: { total: totalCharge, currency: 'NGN' },
        returnUrl: process.env.OPAY_RETURN_URL,
        callbackUrl: process.env.OPAY_CALLBACK_URL,
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok || (payload.code && payload.code !== '00000')) {
      await db.walletLedger.updateMany({
        where: { reference },
        data: { status: 'FAILED', description: payload.message || 'OPay initialization failed' },
      });
      return res.status(502).json({ success: false, message: 'OPay deposit initialization failed.' });
    }

    return res.status(201).json({
      success: true,
      reference,
      depositAmount,
      fee: OPAY_DEPOSIT_FEE_NAIRA,
      totalCharge,
      checkoutUrl: payload.data?.cashierUrl || null,
      message: `Complete payment of ₦${totalCharge.toLocaleString()} (includes ₦${OPAY_DEPOSIT_FEE_NAIRA} gateway fee).`,
    });
  } catch (err) {
    console.error('[Deposit] OPay initiation error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to initiate deposit.' });
  }
};

// ─── GET /api/v1/wallet/coins — Coin balance & economy overview ────────────────
export const getCoinBalance = async (req, res) => {
  try {
    const userId = req.user?.id;
    const wallet = await db.wallet.findUnique({ where: { userId } });
    if (!wallet) {
      return res.status(200).json({
        success: true,
        data: { coinBalance: 0, royaltiesBalance: 0, nairaBalance: 0 },
        economy: { royaltiesPerCoin: ROYALTIES_PER_COIN, nairaPerCoin: NAIRA_PER_COIN },
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        coinBalance: wallet.coinBalance,
        royaltiesBalance: wallet.royaltiesBalance,
        nairaBalance: wallet.balance,
        pendingCoinConversion: royaltiesToCoins(wallet.royaltiesBalance),
      },
      economy: { royaltiesPerCoin: ROYALTIES_PER_COIN, nairaPerCoin: NAIRA_PER_COIN },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load coin balance.' });
  }
};

// ─── POST /api/v1/wallet/coins/buy — Purchase coins from wallet balance ────────
export const buyCoins = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { coins } = req.body;
    const coinsToBuy = parseInt(coins);

    if (!coinsToBuy || coinsToBuy < 1) {
      return res.status(400).json({ success: false, message: 'You must buy at least 1 Coin.' });
    }

    const wallet = await purchaseCoinsFromWallet(userId, coinsToBuy);

    return res.status(200).json({
      success: true,
      message: `${coinsToBuy} Coin(s) purchased successfully!`,
      coinBalance: wallet.coinBalance,
      nairaBalance: wallet.balance,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message || 'Coin purchase failed.' });
  }
};

// ─── GET /api/v1/wallet/coins/history — CoinTransaction history ────────────────
export const getCoinTransactionHistory = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [transactions, total] = await Promise.all([
      db.coinTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit),
        skip,
      }),
      db.coinTransaction.count({ where: { userId } }),
    ]);

    return res.status(200).json({
      success: true,
      data: { transactions, total, page: parseInt(page), limit: parseInt(limit) },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load coin history.' });
  }
};

// ─── POST /api/v1/admin/wallet/stipend — Admin disbursement of monthly creator stipend ─
export const adminDisburseMonthlyStipendsHandler = async (req, res) => {
  try {
    // Find top-tier verified instructors by activity score
    const topInstructors = await db.instructorGroup.findMany({
      where: { activityScore: { gte: 100 } },
      orderBy: { activityScore: 'desc' },
      take: 20,
      select: { instructorId: true, activityScore: true, name: true },
    });

    if (topInstructors.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No qualifying instructors for monthly stipend.',
        disbursed: 0,
      });
    }

    const results = [];
    for (const group of topInstructors) {
      const ref = `monthly_stipend_${group.instructorId}_${Date.now()}`;
      try {
        const result = await disburseRoyalties(
          group.instructorId,
          MONTHLY_STIPEND_ROYALTIES,
          'MONTHLY_STIPEND',
          ref
        );
        results.push({ instructorId: group.instructorId, name: group.name, ...result });
      } catch (err) {
        results.push({ instructorId: group.instructorId, error: err.message });
      }
    }

    return res.status(200).json({
      success: true,
      message: `Monthly stipends disbursed to ${results.filter((r) => !r.error).length} instructors.`,
      results,
    });
  } catch (err) {
    console.error('[Admin] Monthly stipend disbursement error:', err.message);
    return res.status(500).json({ success: false, message: 'Stipend disbursement failed.' });
  }
};
