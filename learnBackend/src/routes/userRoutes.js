import express from 'express';
import { protect as authenticateToken } from '../middlewares/authMiddleware.js';
import prisma from '../config/db.js';

const router = express.Router();

// Get current user profile with branches & honor certificate
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        fieldOfStudy: true,
        selectedBranch: true,
        honorCertStatus: true,
        honorTitle: true,
        honorAwardedAt: true,
        avatarUrl: true,
        bio: true,
        githubUrl: true,
        linkedinUrl: true,
        isPublicProfile: true,
        isPro: true,
        walletBalance: true,
      }
    });
    const activities = await prisma.userActivity.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10
    });
    return res.status(200).json({ success: true, user, activities });
  } catch (err) {
    console.error('Error fetching profile:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch profile' });
  }
});

// Update user profile
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { 
      fullName, 
      fieldOfStudy, 
      selectedBranch, 
      avatarUrl, 
      bio, 
      githubUrl, 
      linkedinUrl, 
      isPublicProfile, 
      honorCertStatus, 
      honorTitle 
    } = req.body;

    const updateData = {};
    if (fullName) updateData.fullName = fullName.trim();
    if (fieldOfStudy) updateData.fieldOfStudy = fieldOfStudy.trim();
    if (selectedBranch) updateData.selectedBranch = selectedBranch.trim();
    if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;
    if (bio !== undefined) updateData.bio = bio;
    if (githubUrl !== undefined) updateData.githubUrl = githubUrl;
    if (linkedinUrl !== undefined) updateData.linkedinUrl = linkedinUrl;
    if (isPublicProfile !== undefined) updateData.isPublicProfile = Boolean(isPublicProfile);
    if (honorCertStatus && ['NONE', 'DEMO', 'REGISTERED'].includes(honorCertStatus)) {
      updateData.honorCertStatus = honorCertStatus;
      if (honorCertStatus === 'DEMO') {
        updateData.honorAwardedAt = new Date();
      }
    }
    if (honorTitle !== undefined) updateData.honorTitle = honorTitle?.trim() || null;

    const user = await prisma.user.update({
      where: { id: userId },
      data: updateData
    });

    return res.status(200).json({ success: true, user });
  } catch (err) {
    console.error('Error updating profile:', err);
    return res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
});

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