/**
 * Cryptographic Group URL Generator & Gated Access Middleware
 *
 * Security model:
 *  - hashToken = SHA-256( instructorId + serverSecret + epochMs ).
 *  - Stored in InstructorGroup.hashToken (indexed, unique).
 *  - All group routes use the hashToken — NOT the internal DB UUID.
 *  - Unauthorized probes receive HTTP 404 (channel existence is hidden).
 */

import crypto from 'crypto';
import db from '../config/db.js';

/**
 * Generate a cryptographically unguessable token for an instructor's group channel.
 * @param {string} instructorId
 * @returns {string} 64-char hex hash
 */
export function generateGroupHashToken(instructorId) {
  const secret = process.env.JWT_SECRET || 'learnlite-default-secret';
  const salt = crypto.randomBytes(16).toString('hex');
  const raw = `${instructorId}:${secret}:${Date.now()}:${salt}`;
  return crypto.createHash('sha256').update(raw).digest('hex');
}

/**
 * Middleware — resolve group by hashToken from route param :channelToken.
 * Returns 404 for any auth failure or non-existent token to prevent probing.
 */
export const resolveInstructorGroup = async (req, res, next) => {
  try {
    const { channelToken } = req.params;
    if (!channelToken || !/^[a-f0-9]{64}$/.test(channelToken)) {
      return res.status(404).json({ success: false, message: 'Not found.' });
    }

    const group = await db.instructorGroup.findUnique({
      where: { hashToken: channelToken },
      include: {
        instructor: { select: { id: true, fullName: true, avatarUrl: true, role: true } },
        members: { select: { userId: true } },
      },
    });

    if (!group) {
      return res.status(404).json({ success: false, message: 'Not found.' });
    }

    req.instructorGroup = group;
    next();
  } catch {
    return res.status(404).json({ success: false, message: 'Not found.' });
  }
};

/**
 * Middleware — require the requesting user to be a member of the resolved group.
 * Must run AFTER resolveInstructorGroup and protect.
 */
export const requireGroupMembership = (req, res, next) => {
  const group = req.instructorGroup;
  const userId = req.user?.id;

  if (!group || !userId) {
    return res.status(404).json({ success: false, message: 'Not found.' });
  }

  const isMember = group.members.some((m) => m.userId === userId);
  const isInstructor = group.instructor.id === userId;

  if (!isMember && !isInstructor) {
    return res.status(404).json({ success: false, message: 'Not found.' });
  }

  next();
};

/**
 * Middleware — require the requesting user to be the group's own instructor.
 */
export const requireGroupInstructor = (req, res, next) => {
  const group = req.instructorGroup;
  const userId = req.user?.id;

  if (!group || group.instructor.id !== userId) {
    return res.status(404).json({ success: false, message: 'Not found.' });
  }

  next();
};

