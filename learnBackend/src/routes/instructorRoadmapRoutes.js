/**
 * Instructor Roadmap Routes
 * POST   /api/v1/instructor/roadmaps           — Upload roadmap (instructor only)
 * GET    /api/v1/instructor/roadmaps           — My roadmaps (instructor only)
 * GET    /api/v1/instructor/roadmaps/browse    — Approved roadmaps (all learners)
 * POST   /api/v1/instructor/roadmaps/:id/access — Unlock roadmap (learner)
 * PATCH  /api/v1/instructor/roadmaps/:id/progress — Update progress (learner)
 *
 * Admin routes:
 * GET    /api/v1/admin/roadmaps                — List pending / all roadmaps
 * POST   /api/v1/admin/roadmaps/:id/approve   — Approve
 * POST   /api/v1/admin/roadmaps/:id/reject    — Reject
 */

import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { authorizeRoles } from '../middlewares/roleMiddleware.js';
import {
  uploadInstructorRoadmap,
  getMyInstructorRoadmaps,
  browseApprovedRoadmaps,
  accessInstructorRoadmap,
  updateRoadmapProgress,
  adminListPendingRoadmaps,
  adminApproveRoadmap,
  adminRejectRoadmap,
} from '../controllers/instructorRoadmapController.js';

const router = Router();

// ── Learner/public browse ─────────────────────────────────────────────────────
router.get('/browse', browseApprovedRoadmaps);

router.use(protect);

// ── Instructor-only ───────────────────────────────────────────────────────────
router.post(
  '/',
  authorizeRoles('INSTRUCTOR', 'SUPER_ADMIN', 'CONTENT_ADMIN'),
  uploadInstructorRoadmap
);
router.get(
  '/',
  authorizeRoles('INSTRUCTOR', 'SUPER_ADMIN', 'CONTENT_ADMIN'),
  getMyInstructorRoadmaps
);

// ── Learner access & progress ─────────────────────────────────────────────────
router.post('/:roadmapId/access', accessInstructorRoadmap);
router.patch('/:roadmapId/progress', updateRoadmapProgress);

export default router;

