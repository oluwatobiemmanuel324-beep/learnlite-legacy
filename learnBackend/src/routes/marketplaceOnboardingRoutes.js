/**
 * Marketplace Onboarding Routes
 * GET  /api/onboarding/roles              — List roles with descriptions
 * POST /api/onboarding/role              — Select LEARNER or INSTRUCTOR role
 *
 * (existing /complete route stays untouched in onboardingRoutes.js)
 */

import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { selectRole, listRoles } from '../controllers/marketplaceOnboardingController.js';

const router = Router();

router.get('/roles', listRoles);
router.post('/role', protect, selectRole);

export default router;

