/**
 * Marketplace Onboarding Controller
 * Dual-role pipeline: LEARNER ("Junior Boy") | INSTRUCTOR ("Big Boy")
 */

import db from '../config/db.js';
import { createOrGetInstructorGroup } from '../controllers/instructorGroupController.js';

const VALID_ROLES = ['LEARNER', 'INSTRUCTOR', 'ELITE_BUILDER'];

// ─── POST /api/onboarding/role — Step 1: Select account role ──────────────────
export const selectRole = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { role } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Your session is invalid. Please log in again.',
      });
    }

    if (!role || !VALID_ROLES.includes(role.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: `role must be one of: ${VALID_ROLES.join(', ')}.`,
      });
    }

    const normalizedRole = role.toUpperCase();
    const updated = await db.user.update({
      where: { id: userId },
      data: {
        role: normalizedRole === 'LEARNER' ? 'LEARNER' : 'LEARNER',
        requestedRole: normalizedRole === 'LEARNER' ? null : normalizedRole,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        requestedRole: true,
        fieldOfStudy: true,
        isPro: true,
        builderStatus: true,
        subscriptionExpiresAt: true,
        languages: true,
        cvUrl: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Account type set to ${normalizedRole}.`,
      user: updated,
    });
  } catch (err) {
    console.error('[Onboarding] Role selection error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to set account role.' });
  }
};

// ─── GET /api/onboarding/roles — List available roles with descriptions ────────
export const listRoles = (req, res) => {
  return res.status(200).json({
    success: true,
    roles: [
      {
        role: 'LEARNER',
        label: 'Junior Boy',
        description: 'Access AI-generated roadmaps, browse human-verified instructor content, and join mentor groups.',
        emoji: '📚',
      },
      {
        role: 'INSTRUCTOR',
        label: 'Big Boy',
        description: 'Publish human-crafted roadmaps, create a private mentorship circle, earn Coins & Royalties from your students.',
        emoji: '🎓',
      },
      {
        role: 'ELITE_BUILDER',
        label: 'Elite Builder',
        description: 'Create structured roadmaps and study materials for instructors to earn.',
        emoji: '🛠️',
      },
    ],
  });
};

// ─── POST /api/onboarding/instructor/activate — Admin approves an instructor ───
// This triggers automatic private group creation.
export const activateInstructor = async (req, res) => {
  try {
    const adminUser = req.user;
    const { userId, domain } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId is required.' });
    }

    const target = await db.user.findUnique({ where: { id: userId } });
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (target.role !== 'INSTRUCTOR' && target.requestedRole !== 'INSTRUCTOR') {
      return res.status(400).json({
        success: false,
        message: 'User must have role=INSTRUCTOR before activation.',
      });
    }

    await db.user.update({
      where: { id: userId },
      data: { role: 'INSTRUCTOR', requestedRole: null },
    });
    const group = await createOrGetInstructorGroup(userId, domain || target.fieldOfStudy || 'General');

    console.log(
      `[Admin] Instructor ${target.fullName} activated by ${adminUser.id}. Group created: ${group.hashToken}`
    );

    return res.status(200).json({
      success: true,
      message: `Instructor "${target.fullName}" activated. Private mentor group created.`,
      instructor: {
        id: target.id,
        fullName: target.fullName,
        email: target.email,
        role: target.role,
      },
      group: {
        id: group.id,
        name: group.name,
        hashToken: group.hashToken,
        channelUrl: `/mentor/secure-channel/${group.hashToken}`,
      },
    });
  } catch (err) {
    console.error('[Admin] Instructor activation error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to activate instructor.' });
  }
};
