import prisma from '../../config/db.js';
import { createAuditLog } from '../../middlewares/adminAuth.js';

export const listUsers = async (req, res) => {
  try {
    const { search, role, adminRole, honorStatus, page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where = {};
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (role && role !== 'ALL') where.role = role;
    if (adminRole && adminRole !== 'ALL') where.adminRole = adminRole;
    if (honorStatus && honorStatus !== 'ALL') where.honorCertStatus = honorStatus;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          fullName: true,
          email: true,
          avatarUrl: true,
          role: true,
          adminRole: true,
          isPro: true,
          honorCertStatus: true,
          honorTitle: true,
          honorAwardedAt: true,
          fieldOfStudy: true,
          selectedBranch: true,
          createdAt: true,
          wallet: {
            select: { id: true, balance: true, coinBalance: true, isFrozen: true, freezeReason: true }
          }
        }
      }),
      prisma.user.count({ where })
    ]);

    return res.status(200).json({
      success: true,
      data: users,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateHonorCertificate = async (req, res) => {
  try {
    const { userId } = req.params;
    const { honorCertStatus, honorTitle, reason } = req.body;

    if (!['NONE', 'DEMO', 'REGISTERED'].includes(honorCertStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid honor status. Allowed: NONE, DEMO, REGISTERED' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        honorCertStatus,
        honorTitle: honorTitle || null,
        honorAwardedAt: honorCertStatus !== 'NONE' ? new Date() : null,
      }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'UPDATE_HONOR_CERT',
      targetId: userId,
      reason: reason || `Updated honor certificate to ${honorCertStatus} (${honorTitle || 'No Title'})`,
    });

    return res.status(200).json({ success: true, data: updatedUser });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const listAdminStaff = async (req, res) => {
  try {
    const admins = await prisma.user.findMany({
      where: { adminRole: { not: 'NONE' } },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        adminRole: true,
        role: true,
        createdAt: true,
      }
    });
    return res.status(200).json({ success: true, data: admins });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const provisionAdmin = async (req, res) => {
  try {
    if (req.admin.adminRole !== 'ROOT_ADMIN') {
      return res.status(403).json({ success: false, message: 'Only ROOT_ADMIN can provision or pre-register administrators.' });
    }

    const { email, fullName, adminRole, reason } = req.body;

    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Valid email address is required.' });
    }

    const validRoles = ['CONTENT_ADMIN', 'TRUST_ADMIN', 'GROWTH_WEB_ADMIN', 'AD_CREATIVE_ADMIN', 'ROOT_ADMIN'];
    if (!validRoles.includes(adminRole)) {
      return res.status(400).json({ success: false, message: `Invalid admin role. Allowed: ${validRoles.join(', ')}` });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Prevent modifying primary Root Admin
    if (normalizedEmail === 'oluwatobiemmanuel324@gmail.com' && adminRole !== 'ROOT_ADMIN') {
      return res.status(403).json({ success: false, message: 'Primary ROOT_ADMIN account cannot be demoted or altered.' });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    });

    let targetUser;
    let actionDesc;

    if (existingUser) {
      targetUser = await prisma.user.update({
        where: { email: normalizedEmail },
        data: {
          adminRole,
          hasCompletedOnboarding: true,
          ...(fullName && fullName.trim() && { fullName: fullName.trim() }),
        }
      });
      actionDesc = `Promoted existing user "${targetUser.email}" to ${adminRole}`;
    } else {
      const defaultName = fullName && fullName.trim()
        ? fullName.trim()
        : normalizedEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

      targetUser = await prisma.user.create({
        data: {
          email: normalizedEmail,
          fullName: defaultName,
          adminRole,
          role: 'INSTRUCTOR',
          hasCompletedOnboarding: true,
          fieldOfStudy: 'Platform Administration & Governance',
        }
      });
      actionDesc = `Pre-registered and provisioned new administrator "${targetUser.email}" as ${adminRole}`;
    }

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'PROVISION_ADMIN',
      targetId: targetUser.id,
      reason: reason ? `${reason.trim()} (${actionDesc})` : actionDesc,
    });

    return res.status(200).json({
      success: true,
      message: actionDesc,
      data: targetUser
    });
  } catch (error) {
    console.error('Error provisioning admin:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateAdminRole = async (req, res) => {
  try {
    if (req.admin.adminRole !== 'ROOT_ADMIN') {
      return res.status(403).json({ success: false, message: 'Only ROOT_ADMIN can assign admin roles.' });
    }

    const { userId } = req.params;
    const { adminRole, reason } = req.body;

    const validRoles = ['NONE', 'ROOT_ADMIN', 'CONTENT_ADMIN', 'TRUST_ADMIN', 'GROWTH_WEB_ADMIN', 'AD_CREATIVE_ADMIN'];
    if (!validRoles.includes(adminRole)) {
      return res.status(400).json({ success: false, message: `Invalid admin role. Allowed: ${validRoles.join(', ')}` });
    }

    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Protect primary root admin
    if (targetUser.email === 'oluwatobiemmanuel324@gmail.com' && adminRole !== 'ROOT_ADMIN') {
      return res.status(403).json({ success: false, message: 'Primary ROOT_ADMIN account cannot be demoted or revoked.' });
    }

    // Protect self-demotion
    if (req.admin.id === targetUser.id && adminRole === 'NONE') {
      return res.status(403).json({ success: false, message: 'You cannot revoke your own administrator privileges.' });
    }

    const isRevocation = adminRole === 'NONE';
    const actionType = isRevocation ? 'REVOKE_ADMIN_ROLE' : 'UPDATE_ADMIN_ROLE';
    const actionDesc = isRevocation
      ? `Revoked administrative privileges for ${targetUser.email}`
      : `Changed admin role for ${targetUser.email} from ${targetUser.adminRole} to ${adminRole}`;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { adminRole }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType,
      targetId: userId,
      reason: reason ? `${reason.trim()} (${actionDesc})` : actionDesc,
    });

    return res.status(200).json({ success: true, message: actionDesc, data: updatedUser });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
