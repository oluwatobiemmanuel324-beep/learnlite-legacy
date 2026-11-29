import jwt from 'jsonwebtoken';
import prisma from '../config/db.js';

export const verifyAdminToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Admin authorization token required.'
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({
      success: false,
      message: 'JWT configuration error.'
    });
  }

  try {
    const decoded = jwt.verify(token, secret);
    const adminUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        role: true,
        adminRole: true,
        honorCertStatus: true,
        honorTitle: true,
      }
    });

    if (!adminUser || adminUser.adminRole === 'NONE') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Active administrative role required.'
      });
    }

    req.admin = adminUser;
    req.user = adminUser;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_EXPIRED',
        message: 'Admin session expired. Please sign in again.'
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authorization token.'
    });
  }
};

export const requireRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({ success: false, message: 'Unauthenticated.' });
    }
    // ROOT_ADMIN has universal access across all modules
    if (req.admin.adminRole === 'ROOT_ADMIN') {
      return next();
    }
    if (!allowedRoles.includes(req.admin.adminRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Requires one of [${allowedRoles.join(', ')}] role.`
      });
    }
    next();
  };
};

export const createAuditLog = async ({ adminId, adminRole, actionType, targetId, reason }) => {
  try {
    return await prisma.adminAuditLog.create({
      data: {
        adminId,
        adminRole,
        actionType,
        targetId: String(targetId || 'SYSTEM'),
        reason: reason || 'Administrative action executed via portal',
      }
    });
  } catch (error) {
    console.error('[Audit Log] Failed to record admin audit log:', error.message);
    return null;
  }
};
