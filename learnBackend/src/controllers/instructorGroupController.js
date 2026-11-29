/**
 * Instructor Group Controller
 * Secure, hash-token-based private mentor groups.
 */

import db from '../config/db.js';
import { generateGroupHashToken } from '../services/groupSecurityService.js';
import { spendCoins } from '../services/coinService.js';

// ─── Create or retrieve instructor's group (called on instructor approval) ─────
export const createOrGetInstructorGroup = async (instructorId, domain = 'General') => {
  const existing = await db.instructorGroup.findUnique({ where: { instructorId } });
  if (existing) return existing;

  const instructor = await db.user.findUnique({
    where: { id: instructorId },
    select: { fullName: true },
  });

  const hashToken = generateGroupHashToken(instructorId);

  return db.instructorGroup.create({
    data: {
      instructorId,
      name: `${instructor?.fullName || 'Instructor'}'s Mentorship Circle`,
      domain,
      description: `Private mentorship channel for students of ${instructor?.fullName || 'this instructor'}.`,
      hashToken,
      coinFee: 0,
    },
  });
};

// ─── GET /api/v1/instructor/group/token — Instructor retrieves own group token ─
export const getMyGroupToken = async (req, res) => {
  try {
    const userId = req.user?.id;
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== 'INSTRUCTOR') {
      return res.status(403).json({ success: false, message: 'Only instructors can access this.' });
    }

    const group = await db.instructorGroup.findUnique({
      where: { instructorId: userId },
      include: {
        _count: { select: { members: true, messages: true } },
      },
    });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'No group found. Ensure your account is verified by an admin.',
      });
    }

    return res.status(200).json({
      success: true,
      group: {
        id: group.id,
        name: group.name,
        domain: group.domain,
        description: group.description,
        hashToken: group.hashToken,
        channelUrl: `/mentor/secure-channel/${group.hashToken}`,
        coinFee: group.coinFee,
        memberCount: group._count.members,
        messageCount: group._count.messages,
        activityScore: group.activityScore,
        createdAt: group.createdAt,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load group info.' });
  }
};

// ─── PATCH /api/v1/mentor/secure-channel/:channelToken/settings — Update group ─
export const updateGroupSettings = async (req, res) => {
  try {
    const group = req.instructorGroup;
    const { name, description, coinFee } = req.body;

    const updated = await db.instructorGroup.update({
      where: { id: group.id },
      data: {
        name: name?.trim() || group.name,
        description: description?.trim() || group.description,
        coinFee: coinFee !== undefined ? Math.max(0, parseInt(coinFee) || 0) : group.coinFee,
      },
    });

    return res.status(200).json({ success: true, group: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update group settings.' });
  }
};

// ─── POST /api/v1/mentor/secure-channel/:channelToken/join — Learner joins ────
export const joinInstructorGroup = async (req, res) => {
  try {
    const userId = req.user?.id;
    const group = req.instructorGroup;

    const alreadyMember = group.members.some((m) => m.userId === userId);
    if (alreadyMember || group.instructor.id === userId) {
      return res.status(200).json({ success: true, message: 'Already a member.' });
    }

    let coinsPaid = 0;
    if (group.coinFee > 0) {
      const wallet = await db.wallet.findUnique({ where: { userId } });
      const userCoins = wallet?.coinBalance || 0;
      if (userCoins < group.coinFee) {
        return res.status(402).json({
          success: false,
          message: `This group requires ${group.coinFee} Coin(s) to join. You have ${userCoins}.`,
          required: group.coinFee,
          available: userCoins,
        });
      }

      await spendCoins(
        userId,
        group.coinFee,
        `Joined "${group.name}" mentorship group`,
        group.instructorId,
        'GROUP_ACCESS'
      );
      coinsPaid = group.coinFee;
    }

    await db.instructorGroupMember.create({
      data: { groupId: group.id, userId, coinsPaid },
    });

    return res.status(200).json({
      success: true,
      message: `Joined "${group.name}" successfully.`,
      coinsPaid,
    });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(200).json({ success: true, message: 'Already a member.' });
    }
    console.error('[InstructorGroup] Join error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to join group.' });
  }
};

// ─── GET /api/v1/mentor/secure-channel/:channelToken — Group info ─────────────
export const getGroupInfo = async (req, res) => {
  try {
    const group = req.instructorGroup;
    const fullGroup = await db.instructorGroup.findUnique({
      where: { id: group.id },
      include: {
        instructor: { select: { id: true, fullName: true, avatarUrl: true, fieldOfStudy: true } },
        _count: { select: { members: true } },
        members: {
          take: 10,
          orderBy: { joinedAt: 'desc' },
          include: {
            user: { select: { id: true, fullName: true, avatarUrl: true } },
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      group: {
        id: fullGroup.id,
        name: fullGroup.name,
        domain: fullGroup.domain,
        description: fullGroup.description,
        coinFee: fullGroup.coinFee,
        activityScore: fullGroup.activityScore,
        memberCount: fullGroup._count.members,
        instructor: fullGroup.instructor,
        recentMembers: fullGroup.members.map((m) => m.user),
        createdAt: fullGroup.createdAt,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load group.' });
  }
};

// ─── GET /api/v1/mentor/secure-channel/:channelToken/messages ─────────────────
export const getGroupMessages = async (req, res) => {
  try {
    const group = req.instructorGroup;
    const { cursor } = req.query;

    const messages = await db.instructorGroupMessage.findMany({
      where: {
        groupId: group.id,
        ...(cursor ? { createdAt: { lt: new Date(cursor) } } : {}),
      },
      take: 30,
      orderBy: { createdAt: 'desc' },
      include: {
        sender: { select: { id: true, fullName: true, avatarUrl: true, role: true } },
      },
    });

    return res.status(200).json({
      success: true,
      messages: messages.reverse(),
      nextCursor: messages.length === 30 ? messages[0]?.createdAt : null,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load messages.' });
  }
};

// ─── POST /api/v1/mentor/secure-channel/:channelToken/messages ────────────────
export const sendGroupMessage = async (req, res) => {
  try {
    const group = req.instructorGroup;
    const userId = req.user?.id;
    const { content, mediaUrl } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Message content is required.' });
    }

    const message = await db.instructorGroupMessage.create({
      data: {
        groupId: group.id,
        senderId: userId,
        content: content.trim(),
        mediaUrl: mediaUrl || null,
      },
      include: {
        sender: { select: { id: true, fullName: true, avatarUrl: true, role: true } },
      },
    });

    return res.status(201).json({ success: true, message });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to send message.' });
  }
};

// ─── GET /api/v1/instructor/directory — Public directory of approved instructors ─
export const getInstructorDirectory = async (req, res) => {
  try {
    const { domain } = req.query;

    const instructors = await db.user.findMany({
      where: {
        role: 'INSTRUCTOR',
        instructorGroup: { isNot: null },
        ...(domain
          ? { instructorGroup: { domain: { contains: domain, mode: 'insensitive' } } }
          : {}),
      },
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        bio: true,
        fieldOfStudy: true,
        selectedBranch: true,
        honorCertStatus: true,
        honorTitle: true,
        honorAwardedAt: true,
        instructorGroup: {
          select: {
            hashToken: true,
            name: true,
            domain: true,
            coinFee: true,
            activityScore: true,
            _count: { select: { members: true } },
          },
        },
        instructorRoadmaps: {
          where: { status: 'APPROVED', isHumanVerified: true },
          select: { id: true, title: true, domain: true, coinPrice: true },
        },
      },
      orderBy: [
        { instructorGroup: { activityScore: 'desc' } },
      ],
    });

    return res.status(200).json({
      success: true,
      instructors: instructors.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        avatarUrl: u.avatarUrl,
        bio: u.bio,
        fieldOfStudy: u.fieldOfStudy,
        selectedBranch: u.selectedBranch,
        honorCertStatus: u.honorCertStatus,
        honorTitle: u.honorTitle,
        honorAwardedAt: u.honorAwardedAt,
        group: u.instructorGroup
          ? {
              name: u.instructorGroup.name,
              domain: u.instructorGroup.domain,
              coinFee: u.instructorGroup.coinFee,
              activityScore: u.instructorGroup.activityScore,
              memberCount: u.instructorGroup._count.members,
              channelUrl: `/mentor/secure-channel/${u.instructorGroup.hashToken}`,
            }
          : null,
        approvedRoadmaps: u.instructorRoadmaps,
      })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load instructor directory.' });
  }
};

