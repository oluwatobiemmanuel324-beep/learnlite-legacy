import db from '../config/db.js';
import { executeP2PGift, contributeToThriftPool } from '../services/walletService.js';

export const getWalletOverview = async (req, res) => {
  try {
    const wallet = await db.wallet.findUnique({
      where: { userId: req.user.id },
      include: { ledgers: { orderBy: { createdAt: 'desc' }, take: 20 } },
    });
    return res.status(200).json({ success: true, data: { balance: wallet?.balance || 0, ledgers: wallet?.ledgers || [] } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch wallet overview.' });
  }
};

export const sendGift = async (req, res) => {
  try {
    const { recipientId, amount, message } = req.body;
    const senderId = req.user.id;
    if (!recipientId || !amount || amount <= 0) return res.status(400).json({ success: false, message: 'Invalid data.' });
    if (recipientId === senderId) return res.status(400).json({ success: false, message: 'Cannot gift self.' });

    const gift = await executeP2PGift(senderId, recipientId, parseInt(amount), message);
    return res.status(200).json({ success: true, message: 'Gift sent successfully!', data: gift });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message || 'Transaction failed.' });
  }
};

export const contributeThrift = async (req, res) => {
  try {
    const { groupId, amount } = req.body;
    if (!groupId || !amount || amount <= 0) return res.status(400).json({ success: false, message: 'Invalid data.' });

    const contribution = await contributeToThriftPool(req.user.id, groupId, parseInt(amount));
    return res.status(200).json({ success: true, message: 'Contributed successfully.', data: contribution });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message || 'Contribution failed.' });
  }
};

export const getClassThriftPool = async (req, res) => {
  try {
    const classWallet = await db.classWallet.findUnique({
      where: { groupId: req.params.groupId },
      include: { contributions: { include: { user: { select: { id: true, fullName: true, avatarUrl: true } } }, orderBy: { createdAt: 'desc' }, take: 30 } },
    });
    return res.status(200).json({ success: true, data: { balance: classWallet?.balance || 0, contributions: classWallet?.contributions || [] } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to retrieve thrift pool.' });
  }
};
