/**
 * Instructor Roadmap Controller
 * Handles upload, listing, access-gating and admin moderation.
 */

import db from '../config/db.js';
import { spendCoins } from '../services/coinService.js';

const ALLOWED_FILE_TYPES = ['pdf', 'docx', 'txt', 'md'];

function detectFileType(fileName) {
  const ext = (fileName || '').split('.').pop().toLowerCase();
  if (ext === 'pdf') return 'PDF';
  if (ext === 'docx') return 'DOCX';
  if (['txt', 'md'].includes(ext)) return 'TEXT';
  return null;
}

// ─── Instructor: Upload a new roadmap ────────────────────────────────────────
export const uploadInstructorRoadmap = async (req, res) => {
  try {
    const userId = req.user?.id;
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== 'INSTRUCTOR') {
      return res.status(403).json({ success: false, message: 'Only instructors can upload roadmaps.' });
    }

    const { title, domain, description, coinPrice, content, stages } = req.body;
    if (!title || !domain) {
      return res.status(400).json({ success: false, message: 'title and domain are required.' });
    }

    // In a real deployment, req.file would come from multer disk/cloud storage.
    // We support text/structured content for now; file metadata is accepted as body fields.
    const fileName = req.body.fileName || null;
    const fileUrl = req.body.fileUrl || null;
    const fileType = fileName ? detectFileType(fileName) : null;

    if (fileName && !fileType) {
      return res.status(400).json({
        success: false,
        message: `Unsupported file type. Allowed: ${ALLOWED_FILE_TYPES.join(', ')}.`,
      });
    }

    let parsedStages = null;
    if (stages) {
      try {
        parsedStages = typeof stages === 'string' ? JSON.parse(stages) : stages;
      } catch {
        return res.status(400).json({ success: false, message: 'stages must be valid JSON.' });
      }
    }

    const roadmap = await db.instructorRoadmap.create({
      data: {
        instructorId: userId,
        title: title.trim(),
        domain: domain.trim(),
        description: description?.trim() || null,
        coinPrice: Math.max(0, parseInt(coinPrice) || 0),
        content: content?.trim() || null,
        stages: parsedStages,
        fileUrl,
        fileName,
        fileType,
        status: 'PENDING_HUMAN_REVIEW',
        isHumanVerified: false,
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Roadmap submitted for human review. You will be notified once approved.',
      roadmap: {
        id: roadmap.id,
        title: roadmap.title,
        domain: roadmap.domain,
        status: roadmap.status,
        coinPrice: roadmap.coinPrice,
        createdAt: roadmap.createdAt,
      },
    });
  } catch (err) {
    console.error('[InstructorRoadmap] Upload error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to submit roadmap.' });
  }
};

// ─── Instructor: List own roadmaps ───────────────────────────────────────────
export const getMyInstructorRoadmaps = async (req, res) => {
  try {
    const userId = req.user?.id;
    const roadmaps = await db.instructorRoadmap.findMany({
      where: { instructorId: userId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { accesses: true } } },
    });

    return res.status(200).json({
      success: true,
      roadmaps: roadmaps.map((r) => ({
        id: r.id,
        title: r.title,
        domain: r.domain,
        status: r.status,
        isHumanVerified: r.isHumanVerified,
        coinPrice: r.coinPrice,
        completionCount: r.completionCount,
        totalAccesses: r._count.accesses,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load your roadmaps.' });
  }
};

// ─── Learner: Browse approved instructor roadmaps ─────────────────────────────
export const browseApprovedRoadmaps = async (req, res) => {
  try {
    const { domain, free } = req.query;

    const where = {
      status: 'APPROVED',
      isHumanVerified: true,
    };

    if (domain) where.domain = { contains: domain, mode: 'insensitive' };
    if (free === 'true') where.coinPrice = 0;

    const roadmaps = await db.instructorRoadmap.findMany({
      where,
      orderBy: { completionCount: 'desc' },
      include: {
        instructor: { select: { id: true, fullName: true, avatarUrl: true } },
        _count: { select: { accesses: true } },
      },
    });

    return res.status(200).json({
      success: true,
      roadmaps: roadmaps.map((r) => ({
        id: r.id,
        title: r.title,
        domain: r.domain,
        description: r.description,
        coinPrice: r.coinPrice,
        isHumanVerified: r.isHumanVerified,
        completionCount: r.completionCount,
        totalAccesses: r._count.accesses,
        instructor: r.instructor,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to browse roadmaps.' });
  }
};

// ─── Learner: Access / unlock a specific instructor roadmap ───────────────────
export const accessInstructorRoadmap = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { roadmapId } = req.params;

    const roadmap = await db.instructorRoadmap.findUnique({
      where: { id: roadmapId },
      include: { instructor: { select: { id: true, fullName: true } } },
    });

    if (!roadmap || roadmap.status !== 'APPROVED') {
      return res.status(404).json({ success: false, message: 'Roadmap not found or not yet approved.' });
    }

    // Check if already unlocked
    const existing = await db.instructorRoadmapAccess.findUnique({
      where: { roadmapId_learnerId: { roadmapId, learnerId: userId } },
    });
    if (existing) {
      const full = await db.instructorRoadmap.findUnique({
        where: { id: roadmapId },
        include: { instructor: { select: { id: true, fullName: true, avatarUrl: true } } },
      });
      return res.status(200).json({ success: true, roadmap: full, access: existing, alreadyUnlocked: true });
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      include: { wallet: true },
    });

    let paidWith = 'FREE';
    let coinsPaid = 0;

    if (roadmap.coinPrice > 0) {
      const isPro = user?.isPro && (!user?.proExpiresAt || user.proExpiresAt > new Date());
      if (isPro) {
        paidWith = 'PRO_SUBSCRIPTION';
      } else {
        // Must pay with coins
        const coins = user?.wallet?.coinBalance || 0;
        if (coins < roadmap.coinPrice) {
          return res.status(402).json({
            success: false,
            message: `This roadmap costs ${roadmap.coinPrice} Coin(s). You have ${coins} Coin(s). Upgrade to Pro or buy more Coins.`,
            required: roadmap.coinPrice,
            available: coins,
          });
        }
        await spendCoins(
          userId,
          roadmap.coinPrice,
          `Access: "${roadmap.title}" by ${roadmap.instructor.fullName}`,
          roadmap.instructorId,
          'ROADMAP_PURCHASE'
        );
        paidWith = 'COINS';
        coinsPaid = roadmap.coinPrice;
      }
    }

    const access = await db.instructorRoadmapAccess.create({
      data: { roadmapId, learnerId: userId, paidWith, coinsPaid },
    });

    const full = await db.instructorRoadmap.findUnique({
      where: { id: roadmapId },
      include: { instructor: { select: { id: true, fullName: true, avatarUrl: true } } },
    });

    return res.status(200).json({ success: true, roadmap: full, access });
  } catch (err) {
    console.error('[InstructorRoadmap] Access error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to unlock roadmap.' });
  }
};

// ─── Learner: Update progress on an unlocked roadmap ─────────────────────────
export const updateRoadmapProgress = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { roadmapId } = req.params;
    const { progress } = req.body;

    const numProgress = Math.min(100, Math.max(0, parseFloat(progress) || 0));

    const access = await db.instructorRoadmapAccess.findUnique({
      where: { roadmapId_learnerId: { roadmapId, learnerId: userId } },
    });
    if (!access) {
      return res.status(403).json({ success: false, message: 'You have not unlocked this roadmap.' });
    }

    const isCompleted = numProgress >= 100;
    const updated = await db.instructorRoadmapAccess.update({
      where: { roadmapId_learnerId: { roadmapId, learnerId: userId } },
      data: { progress: numProgress, isCompleted },
    });

    if (isCompleted && !access.isCompleted) {
      await db.instructorRoadmap.update({
        where: { id: roadmapId },
        data: { completionCount: { increment: 1 } },
      });
    }

    return res.status(200).json({ success: true, access: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update progress.' });
  }
};

// ─── Admin: List all roadmaps pending review ─────────────────────────────────
export const adminListPendingRoadmaps = async (req, res) => {
  try {
    const { status = 'PENDING_HUMAN_REVIEW' } = req.query;
    const roadmaps = await db.instructorRoadmap.findMany({
      where: { status },
      orderBy: { createdAt: 'asc' },
      include: {
        instructor: { select: { id: true, fullName: true, email: true, avatarUrl: true } },
        _count: { select: { accesses: true } },
      },
    });

    return res.status(200).json({ success: true, count: roadmaps.length, roadmaps });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load pending roadmaps.' });
  }
};

// ─── Admin: Approve an instructor roadmap ────────────────────────────────────
export const adminApproveRoadmap = async (req, res) => {
  try {
    const adminId = req.user?.id;
    const { roadmapId } = req.params;

    const roadmap = await db.instructorRoadmap.update({
      where: { id: roadmapId },
      data: {
        status: 'APPROVED',
        isHumanVerified: true,
        verifiedByAdminId: adminId,
        rejectionReason: null,
      },
      include: { instructor: { select: { id: true, fullName: true, email: true } } },
    });

    console.log(`[Admin] Roadmap "${roadmap.title}" approved by admin ${adminId}`);
    return res.status(200).json({
      success: true,
      message: `Roadmap "${roadmap.title}" approved. Human Verified 🛡️ badge applied.`,
      roadmap: {
        id: roadmap.id,
        title: roadmap.title,
        status: roadmap.status,
        isHumanVerified: roadmap.isHumanVerified,
        instructor: roadmap.instructor,
      },
    });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Roadmap not found.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to approve roadmap.' });
  }
};

// ─── Admin: Reject an instructor roadmap ─────────────────────────────────────
export const adminRejectRoadmap = async (req, res) => {
  try {
    const { roadmapId } = req.params;
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'A rejection reason is required.' });
    }

    const roadmap = await db.instructorRoadmap.update({
      where: { id: roadmapId },
      data: {
        status: 'REJECTED',
        isHumanVerified: false,
        rejectionReason: reason.trim(),
      },
    });

    return res.status(200).json({
      success: true,
      message: `Roadmap "${roadmap.title}" rejected.`,
      roadmap: { id: roadmap.id, title: roadmap.title, status: roadmap.status, rejectionReason: roadmap.rejectionReason },
    });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ success: false, message: 'Roadmap not found.' });
    }
    return res.status(500).json({ success: false, message: 'Failed to reject roadmap.' });
  }
};

