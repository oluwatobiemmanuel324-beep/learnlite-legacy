import express from 'express';
import { protect as authenticateToken } from '../middlewares/authMiddleware.js';
import { PrismaClient } from '@prisma/client';
import { getOrGenerateCourseRoadmap } from '../services/roadmapService.js';

const prisma = new PrismaClient();
const router = express.Router();
const MAX_ACTIVE_COURSES = 4;

router.get('/status', authenticateToken, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'User is authenticated for onboarding',
    user: req.user
  });
});

router.post('/complete', authenticateToken, async (req, res) => {
  try {
    const { fieldOfStudy, focusAreas } = req.body;
    const userId = req.user?.id || req.user?.userId || req.user?.sub;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication session invalid. Please log in again.'
      });
    }

    const rawInput = focusAreas || fieldOfStudy;
    if (!rawInput) {
      return res.status(400).json({ 
        success: false, 
        message: 'Field of study or focus areas are required.' 
      });
    }

    let primaryStudy = 'Cybersecurity';
    let coursesToSeed = [];

    if (Array.isArray(rawInput)) {
      primaryStudy = rawInput.length > 0 ? String(rawInput[0]) : 'Cybersecurity';
      coursesToSeed = rawInput;
    } else if (typeof rawInput === 'string') {
      try {
        const parsed = JSON.parse(rawInput);
        if (Array.isArray(parsed)) {
          primaryStudy = parsed[0] || 'Cybersecurity';
          coursesToSeed = parsed;
        } else {
          primaryStudy = rawInput;
          coursesToSeed = [rawInput];
        }
      } catch (e) {
        primaryStudy = rawInput;
        coursesToSeed = [rawInput];
      }
    }

    coursesToSeed = [...new Set(coursesToSeed.map((course) => String(course).trim()).filter(Boolean))];
    if (coursesToSeed.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one course.' });
    }
    if (coursesToSeed.length > MAX_ACTIVE_COURSES) {
      return res.status(400).json({
        success: false,
        message: `You can have a maximum of ${MAX_ACTIVE_COURSES} active courses.`
      });
    }

    const activeEnrollments = await prisma.courseEnrollment.count({
      where: { userId, isActive: true }
    });
    const existingCourseNames = await prisma.courseEnrollment.findMany({
      where: { userId, isActive: true },
      include: { course: { select: { name: true } } }
    });
    const existingNames = new Set(existingCourseNames.map(({ course }) => course.name.toLowerCase()));
    const newCourseCount = coursesToSeed.filter((course) => !existingNames.has(course.toLowerCase())).length;
    if (activeEnrollments + newCourseCount > MAX_ACTIVE_COURSES) {
      return res.status(409).json({
        success: false,
        message: `You can have a maximum of ${MAX_ACTIVE_COURSES} active courses.`
      });
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: { fieldOfStudy: String(primaryStudy) }
      });

      for (const courseName of coursesToSeed) {
        const normalizedName = String(courseName).trim();
        const course = await tx.course.upsert({
          where: { name: normalizedName },
          update: { category: normalizedName.toUpperCase() },
          create: { name: normalizedName, category: normalizedName.toUpperCase() }
        });
        await tx.courseEnrollment.upsert({
          where: { userId_courseId: { userId, courseId: course.id } },
          update: { isActive: true },
          create: { userId, courseId: course.id, isActive: true }
        });
      }

      return updated;
    });

    // Auto-create communities and join user to each selected focus field
    for (const courseName of coursesToSeed) {
      if (!courseName) continue;
      const trimmedCourse = String(courseName).trim();
      const slug = trimmedCourse.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'general';

      try {
        const community = await prisma.community.upsert({
          where: { name: trimmedCourse },
          update: { slug },
          create: {
            name: trimmedCourse,
            slug,
            description: `Official learning community and public feed for ${trimmedCourse}.`
          }
        });

        await prisma.user.update({
          where: { id: userId },
          data: {
            communities: {
              connect: { id: community.id }
            }
          }
        });
        console.log(`[Onboarding] User ${userId} joined community: ${trimmedCourse} (${community.id})`);
      } catch (commErr) {
        console.warn(`[Onboarding] Community join warning for "${trimmedCourse}":`, commErr.message);
      }
    }

    await Promise.all(coursesToSeed.map((courseName) => getOrGenerateCourseRoadmap(String(courseName).trim())));

    return res.status(200).json({
      success: true,
      message: 'Onboarding completed and roadmaps generated successfully',
      user: updatedUser
    });

  } catch (error) {
    console.error('DETAILED ONBOARDING & ROADMAP ERROR:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message || 'Server error saving profile and roadmaps.' 
    });
  }
});

export default router;