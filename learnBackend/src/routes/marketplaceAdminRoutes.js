/**
 * Instructor Admin Routes
 * All require CONTENT_ADMIN or SUPER_ADMIN role.
 *
 * GET  /api/v1/admin/roadmaps              — list pending/all
 * POST /api/v1/admin/roadmaps/:id/approve — approve with Human Verified 🛡️
 * POST /api/v1/admin/roadmaps/:id/reject  — reject with reason
 * POST /api/v1/admin/instructor/activate  — activate an INSTRUCTOR and create their group
 * POST /api/v1/admin/wallet/stipend       — disburse monthly creator stipends
 */

import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { authorizeRoles } from '../middlewares/roleMiddleware.js';
import {
  adminListPendingRoadmaps,
  adminApproveRoadmap,
  adminRejectRoadmap,
} from '../controllers/instructorRoadmapController.js';
import { activateInstructor } from '../controllers/marketplaceOnboardingController.js';
import { adminDisburseMonthlyStipendsHandler } from '../controllers/coinWalletController.js';
import { syncCourseNews } from '../services/newsIngestionService.js';

const router = Router();
router.use(protect);
router.use(authorizeRoles('CONTENT_ADMIN', 'SUPER_ADMIN', 'ADMIN'));

// Roadmap moderation
router.get('/roadmaps', adminListPendingRoadmaps);
router.post('/roadmaps/:roadmapId/approve', adminApproveRoadmap);
router.post('/roadmaps/:roadmapId/reject', adminRejectRoadmap);

// Instructor account management
router.post('/instructor/activate', activateInstructor);

// Economy management
router.post('/wallet/stipend', adminDisburseMonthlyStipendsHandler);

router.post('/trigger-news-sync', async (req, res) => {
  try {
    return res.status(200).json({ success: true, results: await syncCourseNews() });
  } catch (error) {
    console.error('[Admin] News sync failed:', error);
    return res.status(502).json({ success: false, message: 'News synchronization failed.' });
  }
});

export default router;
