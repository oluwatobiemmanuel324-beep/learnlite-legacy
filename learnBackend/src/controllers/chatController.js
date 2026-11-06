import db from '../config/db.js';
import { AIMemoryEngine } from '../services/aiMemoryEngine.js';

export const getGroupMessages = async (req, res) => {
  try {
    const { groupId } = req.params;
    const messages = await db.message.findMany({
      where: { groupId },
      take: 50,
      orderBy: { createdAt: 'desc' },
      include: { sender: { select: { id: true, fullName: true, avatarUrl: true, role: true } } },
    });
    return res.status(200).json({ success: true, data: messages.reverse() });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to retrieve messages.' });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Message content is required.' });
    }

    const trimmedContent = content.trim();

    const message = await db.message.create({
      data: {
        groupId,
        senderId: req.user.id,
        content: trimmedContent,
        isBot: false,
      },
      include: {
        sender: {
          select: { id: true, fullName: true, avatarUrl: true, role: true },
        },
      },
    });

    let botMessage = null;
    // Detect @learnlite mentions using case-insensitive regex
    if (/@learnlite/i.test(trimmedContent)) {
      const cleanPrompt = trimmedContent.replace(/@learnlite/gi, '').trim() || trimmedContent;
      try {
        const botReplyText = await AIMemoryEngine.generateBotResponse(groupId, req.user.id, cleanPrompt, { includeQuiz: true });
        botMessage = await db.message.create({
          data: {
            groupId,
            senderId: null,
            isBot: true,
            content: botReplyText,
          },
        });
      } catch (botErr) {
        console.error('Failed to generate @learnlite bot response:', botErr);
      }
    }

    return res.status(201).json({ success: true, data: message, botMessage, aiResponse: botMessage?.content });
  } catch (error) {
    console.error('Send message error:', error);
    return res.status(500).json({ success: false, message: 'Failed to send message.' });
  }
};

export const getUserGroups = async (req, res) => {
  try {
    const userGroups = await db.groupMember.findMany({
      where: { userId: req.user.id },
      include: { group: { include: { _count: { select: { members: true } } } } },
    });
    return res.status(200).json({ success: true, data: userGroups.map((ug) => ({ ...ug.group, memberCount: ug.group._count.members })) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch user groups.' });
  }
};

export const queryBotDirect = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ success: false, message: 'Prompt is required.' });

    const reply = await AIMemoryEngine.generateBotResponse(groupId, req.user.id, prompt);
    return res.status(200).json({ success: true, data: { reply, botName: '@learnlite' } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Bot query failed.' });
  }
};