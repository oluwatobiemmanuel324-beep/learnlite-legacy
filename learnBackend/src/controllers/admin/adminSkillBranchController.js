import prisma from '../../config/db.js';
import { createAuditLog } from '../../middlewares/adminAuth.js';

export const listSkillBranches = async (req, res) => {
  try {
    const { parentSkill, verified } = req.query;
    const where = {};
    if (parentSkill) where.parentSkill = { equals: parentSkill, mode: 'insensitive' };
    if (verified !== undefined) where.isVerified = verified === 'true';

    const branches = await prisma.skillBranch.findMany({
      where,
      orderBy: [{ isVerified: 'desc' }, { usageCount: 'desc' }]
    });

    return res.status(200).json({ success: true, data: branches });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createSkillBranch = async (req, res) => {
  try {
    const { parentSkill, branchName, isVerified = true, reason } = req.body;
    if (!parentSkill || !branchName) {
      return res.status(400).json({ success: false, message: 'parentSkill and branchName are required.' });
    }

    const branch = await prisma.skillBranch.create({
      data: {
        parentSkill: parentSkill.trim(),
        branchName: branchName.trim(),
        createdBy: req.admin.id,
        isVerified: Boolean(isVerified),
      }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'CREATE_SKILL_BRANCH',
      targetId: branch.id,
      reason: reason || `Created new branch "${branchName}" under "${parentSkill}"`,
    });

    return res.status(201).json({ success: true, data: branch });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ success: false, message: 'Skill branch already exists under this parent skill.' });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const toggleVerifyBranch = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const existing = await prisma.skillBranch.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Skill branch not found.' });
    }

    const updated = await prisma.skillBranch.update({
      where: { id },
      data: { isVerified: !existing.isVerified }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'TOGGLE_VERIFY_SKILL_BRANCH',
      targetId: id,
      reason: reason || `Toggled verification of "${updated.branchName}" to ${updated.isVerified}`,
    });

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteSkillBranch = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const branch = await prisma.skillBranch.delete({ where: { id } });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'DELETE_SKILL_BRANCH',
      targetId: id,
      reason: reason || `Deleted branch "${branch.branchName}" under "${branch.parentSkill}"`,
    });

    return res.status(200).json({ success: true, message: 'Branch deleted.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
