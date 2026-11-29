import prisma from '../../config/db.js';

export const listAuditLogs = async (req, res) => {
  try {
    const { actionType, adminRole, page = 1, limit = 25 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where = {};
    if (actionType && actionType !== 'ALL') where.actionType = actionType;
    if (adminRole && adminRole !== 'ALL') where.adminRole = adminRole;

    const [logs, total] = await Promise.all([
      prisma.adminAuditLog.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          admin: {
            select: { id: true, fullName: true, email: true, adminRole: true, avatarUrl: true }
          },
          queries: {
            include: {
              queriedAdmin: {
                select: { id: true, fullName: true, email: true, adminRole: true }
              }
            }
          }
        }
      }),
      prisma.adminAuditLog.count({ where })
    ]);

    return res.status(200).json({
      success: true,
      data: logs,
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

export const createQuery = async (req, res) => {
  try {
    if (req.admin.adminRole !== 'ROOT_ADMIN') {
      return res.status(403).json({ success: false, message: 'Only ROOT_ADMIN can issue accountability queries.' });
    }

    const { auditLogId, queriedAdminId, question } = req.body;
    if (!auditLogId || !queriedAdminId || !question) {
      return res.status(400).json({ success: false, message: 'auditLogId, queriedAdminId, and question are required.' });
    }

    const query = await prisma.adminQuery.create({
      data: {
        auditLogId,
        queriedAdminId,
        question: question.trim(),
        status: 'PENDING',
      }
    });

    return res.status(201).json({ success: true, data: query });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const answerQuery = async (req, res) => {
  try {
    const { queryId } = req.params;
    const { response } = req.body;

    if (!response || !response.trim()) {
      return res.status(400).json({ success: false, message: 'Response explanation is required.' });
    }

    const query = await prisma.adminQuery.findUnique({ where: { id: queryId } });
    if (!query) {
      return res.status(404).json({ success: false, message: 'Query not found.' });
    }

    if (query.queriedAdminId !== req.admin.id && req.admin.adminRole !== 'ROOT_ADMIN') {
      return res.status(403).json({ success: false, message: 'Only the queried administrator can submit this response.' });
    }

    const updated = await prisma.adminQuery.update({
      where: { id: queryId },
      data: {
        response: response.trim(),
        status: 'ANSWERED',
      }
    });

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const clearQuery = async (req, res) => {
  try {
    if (req.admin.adminRole !== 'ROOT_ADMIN') {
      return res.status(403).json({ success: false, message: 'Only ROOT_ADMIN can clear accountability queries.' });
    }

    const { queryId } = req.params;
    const updated = await prisma.adminQuery.update({
      where: { id: queryId },
      data: { status: 'CLEARED' }
    });

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
