import { Router } from 'express';
import { getWalletOverview, sendGift, contributeThrift, getClassThriftPool } from '../controllers/walletController.js';
import { handleOpayDepositWebhook } from '../controllers/depositWebhookController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = Router();
router.post('/webhook/opay', handleOpayDepositWebhook);

router.use(protect);
router.get('/', getWalletOverview);
router.post('/gift', sendGift);
router.post('/thrift/contribute', contributeThrift);
router.get('/thrift/:groupId', getClassThriftPool);

export default router;
