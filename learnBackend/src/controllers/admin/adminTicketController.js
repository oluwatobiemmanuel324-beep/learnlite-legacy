import prisma from '../../config/db.js';
import { createAuditLog } from '../../middlewares/adminAuth.js';

export const listTickets = async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status && status !== 'ALL') where.status = status;

    const tickets = await prisma.supportTicket.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, fullName: true, email: true, role: true } },
        responses: {
          include: { sender: { select: { id: true, fullName: true, email: true } } },
          orderBy: { createdAt: 'asc' }
        }
      }
    });

    return res.status(200).json({ success: true, data: tickets });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const replyTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { replyMessage, status = 'RESOLVED', reason } = req.body;

    if (!replyMessage || !replyMessage.trim()) {
      return res.status(400).json({ success: false, message: 'Reply message is required.' });
    }

    const [response, updatedTicket] = await prisma.$transaction([
      prisma.ticketResponse.create({
        data: {
          ticketId: id,
          senderId: req.admin.id,
          message: replyMessage.trim(),
        }
      }),
      prisma.supportTicket.update({
        where: { id },
        data: { status }
      })
    ]);

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'REPLY_SUPPORT_TICKET',
      targetId: id,
      reason: reason || `Replied and set status to ${status}`,
    });

    return res.status(200).json({ success: true, data: { response, ticket: updatedTicket } });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
