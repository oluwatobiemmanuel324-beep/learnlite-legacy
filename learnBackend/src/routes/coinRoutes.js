/**
 * Coin Economy & OPay Deposit Routes
 * POST /api/v1/wallet/deposit          — Initiate OPay bank deposit (₦50 fee)
 * GET  /api/v1/wallet/coins            — Coin + royalty balance overview
 * POST /api/v1/wallet/coins/buy        — Purchase coins from naira wallet
 * GET  /api/v1/wallet/coins/history    — Coin transaction history
 */

import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import {
  initiateOPayDeposit,
  getCoinBalance,
  buyCoins,
  getCoinTransactionHistory,
} from '../controllers/coinWalletController.js';

const router = Router();
router.use(protect);

router.post('/deposit', initiateOPayDeposit);
router.get('/coins', getCoinBalance);
router.post('/coins/buy', buyCoins);
router.get('/coins/history', getCoinTransactionHistory);

export default router;

