import express from 'express';
import { protect as authenticateToken } from '../middlewares/authMiddleware.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const router = express.Router();

// Record user activity
router.post('/activity', authenticateToken, async (req, res) => {
  try {
    const { title, type, course, xpEarned, isPublic } = req.body;
    const userId = req.user.id; // from JWT middleware

    const activity = await prisma.userActivity.create({
      data: {
        userId,
        title,
        type,
        course,
        xpEarned: xpEarned || 100,
        isPublic: isPublic !== undefined ? isPublic : true
      }
    });

    return res.status(201).json({ success: true, activity });
  } catch (error) {
    console.error('Error logging activity:', error);
    return res.status(500).json({ success: false, message: 'Server error logging activity.' });
  }
});

// Get public user activities for portfolio display
router.get('/public-feed', async (req, res) => {
  try {
    const activities = await prisma.userActivity.findMany({
      where: { isPublic: true },
      orderBy: { createdAt: 'desc' },
      take: 20
    });

    return res.status(200).json({ success: true, activities });
  } catch (error) {
    console.error('Error fetching public feed:', error);
    return res.status(500).json({ success: false, message: 'Server error fetching feed.' });
  }
});

export default router;