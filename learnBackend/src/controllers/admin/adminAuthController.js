import prisma from '../../config/db.js';
import jwt from 'jsonwebtoken';

export const getMe = async (req, res) => {
  try {
    const admin = await prisma.user.findUnique({
      where: { id: req.admin.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        role: true,
        adminRole: true,
        honorCertStatus: true,
        honorTitle: true,
        honorAwardedAt: true,
        createdAt: true,
      }
    });
    return res.status(200).json({ success: true, data: admin });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const listDemoAdmins = async (req, res) => {
  try {
    const admins = await prisma.user.findMany({
      where: { adminRole: { not: 'NONE' } },
      select: {
        id: true,
        email: true,
        fullName: true,
        adminRole: true,
        avatarUrl: true,
      },
      orderBy: { createdAt: 'asc' }
    });
    return res.status(200).json({ success: true, data: admins });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const switchPerspective = async (req, res) => {
  try {
    // Only ROOT_ADMIN can switch perspectives
    if (req.admin.adminRole !== 'ROOT_ADMIN') {
      return res.status(403).json({ success: false, message: 'Only ROOT_ADMIN can switch perspectives.' });
    }

    const { targetAdminId, targetRole } = req.body;
    let targetUser;

    if (targetAdminId) {
      targetUser = await prisma.user.findUnique({ where: { id: targetAdminId } });
    } else if (targetRole) {
      targetUser = await prisma.user.findFirst({ where: { adminRole: targetRole } });
    }

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target admin user not found.' });
    }

    const token = jwt.sign(
      {
        id: targetUser.id,
        email: targetUser.email,
        role: targetUser.role,
        adminRole: targetUser.adminRole,
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    return res.status(200).json({
      success: true,
      token,
      admin: {
        id: targetUser.id,
        email: targetUser.email,
        fullName: targetUser.fullName,
        adminRole: targetUser.adminRole,
        avatarUrl: targetUser.avatarUrl,
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
