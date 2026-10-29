import { Router } from 'express';
import { getSuperAdminStats, getContentAdminStats, getFinanceAdminStats, getSupportAdminStats, updateTicketStatus } from '../controllers/adminController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { authorizeRoles } from '../middlewares/roleMiddleware.js';

const router = Router();
router.use(protect);

router.get('/dashboard/super', authorizeRoles('SUPER_ADMIN'), getSuperAdminStats);
router.get('/dashboard/content', authorizeRoles('CONTENT_ADMIN', 'SUPER_ADMIN'), getContentAdminStats);
router.get('/dashboard/finance', authorizeRoles('FINANCE_ADMIN', 'SUPER_ADMIN'), getFinanceAdminStats);
router.get('/dashboard/support', authorizeRoles('SUPPORT_ADMIN', 'SUPER_ADMIN'), getSupportAdminStats);
router.patch('/tickets/:id/status', authorizeRoles('SUPPORT_ADMIN', 'SUPER_ADMIN'), updateTicketStatus);

export default router;
