import { PrismaClient } from '@prisma/client';
import { getOrGenerateCourseRoadmap } from '../services/roadmapService.js';

const prisma = new PrismaClient();

export async function completeOnboarding(req, res) {
  try {
    const userId = req.user.id; // Extracted from authMiddleware
    const { fieldOfStudy } = req.body;

    if (!fieldOfStudy) {
      return res.status(400).json({ error: 'Field of study is required.' });
    }

    const normalizedField = fieldOfStudy.toUpperCase().trim();

    // 1. Update user profile
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { fieldOfStudy: normalizedField },
    });

    // 2. Ensure course roadmap & feed exist for this field
    await getOrGenerateCourseRoadmap(normalizedField);

    return res.status(200).json({
      message: 'Onboarding complete!',
      user: {
        id: updatedUser.id,
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        fieldOfStudy: updatedUser.fieldOfStudy,
      },
    });
  } catch (error) {
    console.error('Onboarding Error:', error);
    return res.status(500).json({ error: 'Failed to save onboarding data.' });
  }
}