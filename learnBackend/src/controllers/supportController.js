import db from '../config/db.js';

export const createTicket = async (req, res) => {
  try {
    const { subject, category, description, priority = 'MEDIUM' } = req.body;
    if (!subject || !category || !description) {
      return res.status(400).json({ success: false, message: 'Subject, category, and description required.' });
    }

    const ticket = await db.supportTicket.create({
      data: { userId: req.user.id, subject, category, description, priority, status: 'OPEN' },
    });
    return res.status(201).json({ success: true, message: 'Support ticket submitted.', data: ticket });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create ticket.' });
  }
};

export const getMyTickets = async (req, res) => {
  try {
    const tickets = await db.supportTicket.findMany({
      where: { userId: req.user.id },
      include: { responses: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
    return res.status(200).json({ success: true, data: tickets });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch tickets.' });
  }
};

export const respondToTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body;
    if (!message) return res.status(400).json({ success: false, message: 'Response message required.' });

    const response = await db.ticketResponse.create({
      data: { ticketId: id, senderId: req.user.id, message },
    });
    await db.supportTicket.update({ where: { id }, data: { updatedAt: new Date() } });
    return res.status(201).json({ success: true, data: response });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to submit response.' });
  }
};
