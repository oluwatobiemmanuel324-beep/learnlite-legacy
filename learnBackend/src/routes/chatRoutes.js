import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { 
  getGroupMessages, 
  sendMessage, 
  getUserGroups, 
  queryBotDirect 
} from '../controllers/chatController.js';
import { AIMemoryEngine } from '../services/aiMemoryEngine.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = Router();
const prisma = new PrismaClient();

// POST /api/chat/groups — Create a new StudyGroup and add creator as member
router.post('/groups', async (req, res) => {
  try {
    const { userId, groupName } = req.body;
    if (!userId || !groupName || !String(groupName).trim()) {
      return res.status(400).json({ success: false, error: 'userId and groupName are required.' });
    }

    const name = String(groupName).trim();

    const group = await prisma.studyGroup.create({
      data: {
        name,
        members: {
          connect: { id: userId }
        }
      },
      include: { members: { select: { id: true, fullName: true } } }
    });

    return res.status(201).json({ success: true, group });
  } catch (error) {
    console.error('[Chat] POST /groups error:', error.message);
    return res.status(500).json({ success: false, error: 'Failed to create group.', details: error.message });
  }
});

// POST /api/chat/groups/join — Join an existing StudyGroup by uniqueId (matched against id or name)
router.post('/groups/join', async (req, res) => {
  try {
    const { userId, uniqueId } = req.body;
    if (!userId || !uniqueId) {
      return res.status(400).json({ success: false, error: 'userId and uniqueId are required.' });
    }

    // Match by exact id first, then fall back to name contains
    let group = await prisma.studyGroup.findUnique({ where: { id: uniqueId } });
    if (!group) {
      group = await prisma.studyGroup.findFirst({
        where: { name: { contains: uniqueId, mode: 'insensitive' } }
      });
    }

    if (!group) {
      return res.status(404).json({ success: false, error: 'Study group not found.' });
    }

    const updated = await prisma.studyGroup.update({
      where: { id: group.id },
      data: {
        members: { connect: { id: userId } }
      },
      include: { members: { select: { id: true, fullName: true } } }
    });

    return res.status(200).json({ success: true, group: updated });
  } catch (error) {
    console.error('[Chat] POST /groups/join error:', error.message);
    return res.status(500).json({ success: false, error: 'Failed to join group.', details: error.message });
  }
});

// POST /api/chat/ai-tutor — Direct 1-on-1 AI Tutoring for LearnLite AI chat
router.post('/ai-tutor', async (req, res) => {
  try {
    const { prompt, userId } = req.body;
    if (!prompt || !String(prompt).trim()) {
      return res.status(400).json({ success: false, error: 'Prompt is required.' });
    }
    const cleanPrompt = String(prompt).replace(/@learnlite/gi, '').trim() || String(prompt).trim();
    const reply = await AIMemoryEngine.generateBotResponse(
      'direct-tutoring',
      userId || 'student',
      cleanPrompt,
      { includeQuiz: /@learnlite/i.test(String(prompt)) }
    );
    return res.status(200).json({ success: true, reply });
  } catch (error) {
    console.error('[Chat] POST /ai-tutor error:', error.message);
    return res.status(200).json({
      success: true,
      reply: `I'm here to help with your learning! Regarding "${prompt}": Focus on understanding the core concept, practical code examples, and security best practices. You can also explore customized roadmaps in the Explore tab or ask me to explain any roadmap stage.`
    });
  }
});

// Protected routes (require auth)
router.use(protect);

router.get('/groups', getUserGroups);
router.get('/groups/:groupId/messages', getGroupMessages);
router.post('/groups/:groupId/messages', sendMessage);
router.post('/groups/:groupId/bot-query', queryBotDirect);

export default router;
