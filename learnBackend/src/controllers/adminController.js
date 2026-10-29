import db from '../config/db.js';

export const getSuperAdminStats = async (req, res) => {
  try {
    const [totalUsers, totalGroups, totalTokensInCirculation, openTicketsCount] = await Promise.all([
      db.user.count(),
      db.studyGroup.count(),
      db.wallet.aggregate({ _sum: { balance: true } }),
      db.supportTicket.count({ where: { status: 'OPEN' } }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalGroups,
        tokensInCirculation: totalTokensInCirculation._sum.balance || 0,
        openSupportTickets: openTicketsCount,
        serverStatus: 'ONLINE',
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch Super Admin stats.' });
  }
};

export const getContentAdminStats = async (req, res) => {
  try {
    const [totalExamDrills, totalNotes, totalAiGenerations] = await Promise.all([
      db.examDrill.count(),
      db.personalNote.count(),
      db.examDrill.aggregate({ _sum: { totalQuestions: true } }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalExamDrillsGenerated: totalExamDrills,
        totalPersonalNotesCreated: totalNotes,
        totalQuestionsGeneratedByAI: totalAiGenerations._sum.totalQuestions || 0,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch Content Admin stats.' });
  }
};

export const getFinanceAdminStats = async (req, res) => {
  try {
    const [totalDeposits, totalGifts, thriftPoolBalances] = await Promise.all([
      db.walletLedger.aggregate({ where: { type: 'DEPOSIT', status: 'COMPLETED' }, _sum: { nairaValue: true, tokenAmount: true } }),
      db.p2PGift.aggregate({ _sum: { amount: true } }),
      db.classWallet.aggregate({ _sum: { balance: true } }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalRevenueNaira: totalDeposits._sum.nairaValue || 0,
        totalTokensMinted: totalDeposits._sum.tokenAmount || 0,
        totalTokensGiftedP2P: totalGifts._sum.amount || 0,
        totalThriftPoolSavingsTokens: thriftPoolBalances._sum.balance || 0,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch Finance Admin stats.' });
  }
};

export const getSupportAdminStats = async (req, res) => {
  try {
    const [openTickets, pendingTickets, resolvedTickets, recentTickets] = await Promise.all([
      db.supportTicket.count({ where: { status: 'OPEN' } }),
      db.supportTicket.count({ where: { status: 'IN_PROGRESS' } }),
      db.supportTicket.count({ where: { status: 'RESOLVED' } }),
      db.supportTicket.findMany({ take: 15, orderBy: { createdAt: 'desc' }, include: { user: { select: { id: true, fullName: true, email: true } } } }),
    ]);

    return res.status(200).json({ success: true, data: { metrics: { openTickets, pendingTickets, resolvedTickets }, recentTickets } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch Support Admin stats.' });
  }
};

export const updateTicketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const updatedTicket = await db.supportTicket.update({ where: { id }, data: { status } });
    return res.status(200).json({ success: true, message: `Ticket status updated to ${status}.`, data: updatedTicket });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update ticket status.' });
  }
};
