import prisma from '../../config/db.js';

export const getDashboardStats = async (req, res) => {
  try {
    const [
      totalUsers,
      learnersCount,
      instructorsCount,
      buildersCount,
      proUsersCount,
      totalRoadmaps,
      verifiedRoadmaps,
      totalSkillBranches,
      verifiedSkillBranches,
      totalWallets,
      frozenWalletsCount,
      totalGigDeals,
      disputedGigsCount,
      openTicketsCount,
      totalAuditLogs,
      pendingQueriesCount,
      recentLogs,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'LEARNER' } }),
      prisma.user.count({ where: { role: 'INSTRUCTOR' } }),
      prisma.user.count({ where: { role: 'ELITE_BUILDER' } }),
      prisma.user.count({ where: { isPro: true } }),
      prisma.roadmap.count(),
      prisma.instructorRoadmap.count({ where: { isHumanVerified: true } }),
      prisma.skillBranch.count(),
      prisma.skillBranch.count({ where: { isVerified: true } }),
      prisma.wallet.count(),
      prisma.wallet.count({ where: { isFrozen: true } }),
      prisma.gigDeal.count(),
      prisma.gigDeal.count({ where: { escrowStatus: 'DISPUTED' } }),
      prisma.supportTicket.count({ where: { status: 'OPEN' } }),
      prisma.adminAuditLog.count(),
      prisma.adminQuery.count({ where: { status: 'PENDING' } }),
      prisma.adminAuditLog.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: {
          admin: {
            select: { id: true, fullName: true, email: true, adminRole: true }
          }
        }
      })
    ]);

    return res.status(200).json({
      success: true,
      data: {
        users: {
          total: totalUsers,
          learners: learnersCount,
          instructors: instructorsCount,
          builders: buildersCount,
          proUsers: proUsersCount,
        },
        roadmaps: {
          total: totalRoadmaps,
          verified: verifiedRoadmaps,
        },
        skillBranches: {
          total: totalSkillBranches,
          verified: verifiedSkillBranches,
        },
        wallets: {
          total: totalWallets,
          frozen: frozenWalletsCount,
        },
        escrowGigs: {
          total: totalGigDeals,
          disputed: disputedGigsCount,
        },
        support: {
          openTickets: openTicketsCount,
        },
        governance: {
          totalLogs: totalAuditLogs,
          pendingQueries: pendingQueriesCount,
        },
        recentLogs,
      }
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
