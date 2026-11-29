import express from 'express';
import { 
  getUserGroups, 
  getGroupMessages, 
  sendMessage, 
  queryBotDirect 
} from '../controllers/chatController.js';
import { protect } from '../middlewares/authMiddleware.js';
import db from '../config/db.js';
import { AIMemoryEngine } from '../services/aiMemoryEngine.js';

const router = express.Router();

// POST /api/chat/groups — Create a new study group
router.post('/groups', async (req, res) => {
  try {
    const { userId, groupName } = req.body;
    if (!groupName || !groupName.trim()) {
      return res.status(400).json({ success: false, error: 'groupName is required' });
    }

    const name = groupName.trim();
    let creatorId = userId;
    if (!creatorId) {
      const firstUser = await db.user.findFirst({ select: { id: true } });
      creatorId = firstUser ? firstUser.id : null;
    }

    if (!creatorId) {
      return res.status(400).json({ success: false, error: 'A valid userId or registered user is required to create a group.' });
    }

    const group = await db.group.create({
      data: {
        name,
        createdById: creatorId,
        members: {
          connect: { id: creatorId }
        }
      },
      include: {
        members: { select: { id: true, fullName: true, avatarUrl: true, role: true } }
      }
    });

    return res.status(201).json({ success: true, group });
  } catch (error) {
    console.error('[Chat] POST /groups error:', error.message);
    return res.status(500).json({ success: false, error: 'Failed to create group.', details: error.message });
  }
});

// POST /api/chat/groups/join — Join an existing study group
router.post('/groups/join', async (req, res) => {
  try {
    const { userId, groupId } = req.body;
    if (!groupId) {
      return res.status(400).json({ success: false, error: 'groupId is required.' });
    }

    const group = await db.group.findUnique({
      where: { id: groupId }
    });

    if (!group) {
      return res.status(404).json({ success: false, error: 'Study group not found.' });
    }

    let joiningUserId = userId;
    if (!joiningUserId) {
      const firstUser = await db.user.findFirst({ select: { id: true } });
      joiningUserId = firstUser ? firstUser.id : null;
    }

    const updated = await db.group.update({
      where: { id: groupId },
      data: {
        members: joiningUserId ? { connect: { id: joiningUserId } } : undefined
      },
      include: { members: { select: { id: true, fullName: true } } }
    });

    return res.status(200).json({ success: true, group: updated });
  } catch (error) {
    console.error('[Chat] POST /groups/join error:', error.message);
    return res.status(500).json({ success: false, error: 'Failed to join group.', details: error.message });
  }
});

// POST /api/chat/ai-tutor — Direct 1-on-1 AI Tutoring using real LLM API
router.post('/ai-tutor', async (req, res) => {
  try {
    const { prompt, userId, history } = req.body;
    if (!prompt || !String(prompt).trim()) {
      return res.status(400).json({ success: false, error: 'Prompt is required.' });
    }
    const cleanPrompt = String(prompt).replace(/@learnlite/gi, '').trim() || String(prompt).trim();

    const reply = await AIMemoryEngine.generateBotResponse(
      'direct-tutoring',
      userId || 'student',
      cleanPrompt,
      {
        includeQuiz: /@learnlite/i.test(String(prompt)),
        history: Array.isArray(history) ? history : [],
      }
    );

    return res.status(200).json({ success: true, reply });
  } catch (error) {
    console.error('[Chat] POST /ai-tutor error:', error.message);
    // Honest diagnostic error response instead of fake canned replies
    return res.status(502).json({
      success: false,
      error: error.message || 'AI tutor service encountered an upstream issue.',
      message: 'LearnLite AI is temporarily unable to reach the generative model. Please try again in a moment.'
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
