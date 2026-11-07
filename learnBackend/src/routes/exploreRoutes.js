import express from 'express';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();

// GET all roadmaps and stages (Clean fetch, no on-the-fly seeding conflicts)
router.get('/topics', async (req, res) => {
  try {
    const roadmaps = await prisma.roadmap.findMany({
      include: {
        stages: {
          orderBy: { stageOrder: 'asc' }
        }
      }
    });

    return res.status(200).json({
      success: true,
      topics: roadmaps,
      roadmaps
    });
  } catch (error) {
    console.error('Error fetching explore topics:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Send Direct Message (Text + Media Attachments)
router.post('/messages', async (req, res) => {
  try {
    const { senderId, receiverId, text, mediaUrl, mediaType } = req.body;
    const message = await prisma.message.create({
      data: { senderId, receiverId, content: text, mediaUrl, mediaType }
    });
    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Fetch Conversation Between Two Users
router.get('/messages/:userId/:peerId', async (req, res) => {
  try {
    const { userId, peerId } = req.params;
    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: userId, receiverId: peerId },
          { senderId: peerId, receiverId: userId }
        ]
      },
      orderBy: { createdAt: 'asc' }
    });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Record a Profile Visit
router.post('/profile/visit', async (req, res) => {
  try {
    const { profileOwnerId, visitorId } = req.body;
    if (profileOwnerId === visitorId) {
      return res.status(400).json({ message: 'Self visit' });
    }
    const view = await prisma.profileView.create({
      data: { profileOwnerId, visitorId }
    });
    res.status(201).json(view);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get Profile Visitors
router.get('/profile/visitors/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const visitors = await prisma.profileView.findMany({
      where: { profileOwnerId: userId },
      include: { 
        visitor: { 
          select: { fullName: true, avatarUrl: true, fieldOfStudy: true } 
        } 
      },
      orderBy: { createdAt: 'desc' },
      take: 20
    });
    res.json(visitors);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Search App Directory Users
router.get('/users/search', async (req, res) => {
  try {
    const { q = '', field, excludeId } = req.query;
    const searchTerm = String(q).trim();
    const fieldTerm = String(field || '').trim();
    const users = await prisma.user.findMany({
      where: {
        ...(excludeId ? { id: { not: String(excludeId) } } : {}),
        ...(fieldTerm
          ? { fieldOfStudy: { contains: fieldTerm, mode: 'insensitive' } }
          : searchTerm
            ? {
                OR: [
                  { fullName: { contains: searchTerm, mode: 'insensitive' } },
                  { fieldOfStudy: { contains: searchTerm, mode: 'insensitive' } }
                ]
              }
            : {})
      },
      select: { id: true, fullName: true, avatarUrl: true, fieldOfStudy: true, role: true, builderStatus: true, subscriptionExpiresAt: true },
      take: 30
    });
    res.json(users.map((user) => (
      user.role === 'ELITE_BUILDER' && (!user.subscriptionExpiresAt || user.subscriptionExpiresAt <= new Date())
        ? { ...user, builderStatus: 'UNAVAILABLE' }
        : user
    )));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;