import prisma from '../../config/db.js';

export const getShowcaseData = async (req, res) => {
  try {
    const [promoBlocks, verifiedBranches, topStats] = await Promise.all([
      prisma.websitePromoBlock.findMany({
        orderBy: { sectionKey: 'asc' }
      }),
      prisma.skillBranch.findMany({
        where: { isVerified: true },
        take: 12,
        orderBy: { usageCount: 'desc' }
      }),
      Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { role: 'INSTRUCTOR' } }),
        prisma.user.count({ where: { isPro: true } }),
        prisma.roadmap.count(),
      ])
    ]);

    return res.status(200).json({
      success: true,
      data: {
        promoBlocks,
        verifiedBranches,
        stats: {
          totalUsers: topStats[0],
          totalInstructors: topStats[1],
          totalProMembers: topStats[2],
          totalRoadmaps: topStats[3],
        }
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
