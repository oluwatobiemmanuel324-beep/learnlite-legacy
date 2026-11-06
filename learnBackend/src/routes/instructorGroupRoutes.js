/**
 * Secure Instructor Group (Mentor Channel) Routes
 * All group endpoints use :channelToken (64-char SHA-256 hash) — never the DB UUID.
 * Unauthorized or non-existent tokens receive HTTP 404 (existence hidden).
 *
 * GET  /api/v1/instructor/group/token                         — Instructor: retrieve own token
 * GET  /api/v1/instructor/directory                           — Public instructor directory
 *
 * The following are resolved by hashToken via resolveInstructorGroup middleware:
 * GET   /api/v1/mentor/secure-channel/:channelToken           — Group info
 * POST  /api/v1/mentor/secure-channel/:channelToken/join      — Join group
 * PATCH /api/v1/mentor/secure-channel/:channelToken/settings  — Instructor: update settings
 * GET   /api/v1/mentor/secure-channel/:channelToken/messages  — Read messages
 * POST  /api/v1/mentor/secure-channel/:channelToken/messages  — Send message
 */

import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import {
  resolveInstructorGroup,
  requireGroupMembership,
  requireGroupInstructor,
} from '../services/groupSecurityService.js';
import {
  getMyGroupToken,
  getInstructorDirectory,
  getGroupInfo,
  joinInstructorGroup,
  updateGroupSettings,
  getGroupMessages,
  sendGroupMessage,
} from '../controllers/instructorGroupController.js';

const instructorRouter = Router();
const mentorRouter = Router();

// ── Instructor self-service (authenticated) ───────────────────────────────────
instructorRouter.use(protect);
instructorRouter.get('/group/token', getMyGroupToken);
instructorRouter.get('/directory', getInstructorDirectory);

// ── Secure channel routes (all resolved by hash token) ────────────────────────
// NOTE: 404 is returned for any invalid/unknown token to prevent probing.
mentorRouter.use(protect);

// Info (members only — even the mere existence is hidden from non-members)
mentorRouter.get(
  '/:channelToken',
  resolveInstructorGroup,
  requireGroupMembership,
  getGroupInfo
);

// Join (any authenticated user — membership check happens inside handler)
mentorRouter.post(
  '/:channelToken/join',
  resolveInstructorGroup,
  joinInstructorGroup
);

// Settings (instructor only)
mentorRouter.patch(
  '/:channelToken/settings',
  resolveInstructorGroup,
  requireGroupInstructor,
  updateGroupSettings
);

// Messages (members only)
mentorRouter.get(
  '/:channelToken/messages',
  resolveInstructorGroup,
  requireGroupMembership,
  getGroupMessages
);
mentorRouter.post(
  '/:channelToken/messages',
  resolveInstructorGroup,
  requireGroupMembership,
  sendGroupMessage
);

export { instructorRouter, mentorRouter };

