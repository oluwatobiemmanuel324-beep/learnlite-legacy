import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { initiateProCheckout } from '../controllers/walletController.js';

const router = Router();

router.use(protect);
router.post('/initialize-opay', initiateProCheckout);

export default router;
