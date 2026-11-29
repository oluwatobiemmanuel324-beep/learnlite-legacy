import prisma from '../../config/db.js';
import { createAuditLog } from '../../middlewares/adminAuth.js';

export const listWallets = async (req, res) => {
  try {
    const { search, isFrozen } = req.query;
    const where = {};

    if (search) {
      where.user = {
        OR: [
          { email: { contains: search, mode: 'insensitive' } },
          { fullName: { contains: search, mode: 'insensitive' } },
        ]
      };
    }
    if (isFrozen !== undefined) {
      where.isFrozen = isFrozen === 'true';
    }

    const wallets = await prisma.wallet.findMany({
      where,
      orderBy: { balance: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            avatarUrl: true,
            role: true,
            isPro: true,
          }
        }
      }
    });

    return res.status(200).json({ success: true, data: wallets });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const freezeWallet = async (req, res) => {
  try {
    const { walletId } = req.params;
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'Mandatory reason required for wallet freeze.' });
    }

    const updated = await prisma.wallet.update({
      where: { id: walletId },
      data: {
        isFrozen: true,
        freezeReason: reason.trim(),
        frozenBy: req.admin.email,
        frozenAt: new Date(),
      }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'FREEZE_WALLET',
      targetId: walletId,
      reason: reason.trim(),
    });

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const unfreezeWallet = async (req, res) => {
  try {
    const { walletId } = req.params;
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'Mandatory reason required to unfreeze wallet.' });
    }

    const updated = await prisma.wallet.update({
      where: { id: walletId },
      data: {
        isFrozen: false,
        freezeReason: null,
        frozenBy: null,
        frozenAt: null,
      }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'UNFREEZE_WALLET',
      targetId: walletId,
      reason: reason.trim(),
    });

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const listGigDeals = async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status && status !== 'ALL') {
      where.escrowStatus = status;
    }

    const deals = await prisma.gigDeal.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        instructor: { select: { id: true, fullName: true, email: true, avatarUrl: true } },
        builder: { select: { id: true, fullName: true, email: true, avatarUrl: true } }
      }
    });

    return res.status(200).json({ success: true, data: deals });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const resolveGigDispute = async (req, res) => {
  try {
    const { id } = req.params;
    const { resolution, disputeNote, reason } = req.body;

    if (!['COMPLETED', 'DISPUTED'].includes(resolution)) {
      return res.status(400).json({ success: false, message: 'Invalid resolution status.' });
    }
    if (!reason || !reason.trim()) {
      return res.status(400).json({ success: false, message: 'Mandatory reason required for escrow resolution.' });
    }

    const updated = await prisma.gigDeal.update({
      where: { id },
      data: {
        escrowStatus: resolution,
        disputeNote: disputeNote || reason,
      }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'RESOLVE_ESCROW_DISPUTE',
      targetId: id,
      reason: `${resolution}: ${reason}`,
    });

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
