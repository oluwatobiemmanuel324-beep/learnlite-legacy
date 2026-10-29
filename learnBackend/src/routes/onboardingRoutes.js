import express from 'express';
import { protect as authenticateToken } from '../middlewares/authMiddleware.js';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';

const prisma = new PrismaClient();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const router = express.Router();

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

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { fieldOfStudy: String(primaryStudy) }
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

    for (const courseName of coursesToSeed) {
      if (!courseName) continue;
      
      const trimmedCourse = String(courseName).trim();
      
      let roadmap = await prisma.roadmap.findFirst({
        where: { courseName: trimmedCourse }
      });

      if (!roadmap) {
        console.log(`Generating dynamic roadmap for new course: "${trimmedCourse}" via Gemini...`);

        const prompt = `Act as an expert curriculum designer and senior technical instructor. 
Create a completely custom, professional, and detailed learning roadmap for the course/subject: "${trimmedCourse}".
Return ONLY a strict JSON object with no markdown wrappers, matching this exact structure:
{
  "description": "A comprehensive overview explaining why mastering ${trimmedCourse} is essential and what the student will achieve.",
  "stages": [
    {
      "stageOrder": 1,
      "title": "Foundational Principles of ${trimmedCourse}",
      "keyTopics": "Core terminology, fundamental theories, and basic setup",
      "description": "A deep dive into the absolute essentials and foundational core of ${trimmedCourse}."
    },
    {
      "stageOrder": 2,
      "title": "Applied Workflows & Practical Implementation",
      "keyTopics": "Practical methodologies, standard tools, and real-world execution",
      "description": "Hands-on techniques, problem-solving, and practical workflows for ${trimmedCourse}."
    },
    {
      "stageOrder": 3,
      "title": "Advanced Mastery, Scaling & Best Practices",
      "keyTopics": "Advanced strategies, optimization, edge cases, and industry standards",
      "description": "Expert-level concepts, scaling strategies, and professional mastery of ${trimmedCourse}."
    }
  ]
}`;

        try {
          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
          });

          const rawText = response.text.trim();
          const cleanJson = rawText.replace(/```json/g).replace(/```/g).trim();
          const parsedRoadmap = JSON.parse(cleanJson);

          roadmap = await prisma.roadmap.create({
            data: {
              courseName: trimmedCourse,
              description: parsedRoadmap.description || `Generated automated learning path for ${trimmedCourse}.`,
              stages: {
                create: parsedRoadmap.stages.map((stage) => ({
                  stageOrder: stage.stageOrder,
                  title: stage.title,
                  keyTopics: stage.keyTopics, // Properly mapped to RoadmapStage model
                  description: stage.description,
                }))
              }
            }
          });
          console.log(`Successfully created dynamic roadmap for: "${trimmedCourse}"`);
        } catch (aiErr) {
          console.error(`AI Generation failed for "${trimmedCourse}", falling back to default structure:`, aiErr.message);
          
          // Safe fallback if AI call encounters issues
          roadmap = await prisma.roadmap.create({
            data: {
              courseName: trimmedCourse,
              description: `Generated automated learning path and curriculum for ${trimmedCourse}.`,
              stages: {
                create: [
                  { 
                    title: `Introduction & Core Concepts of ${trimmedCourse}`, 
                    stageOrder: 1,
                    keyTopics: 'Core Fundamentals, Terminology',
                    description: `Foundational principles and setup for ${trimmedCourse}.`
                  },
                  { 
                    title: 'Intermediate Architecture & Practical Setup', 
                    stageOrder: 2,
                    keyTopics: 'Practical Application, Workflows',
                    description: 'Hands-on configuration, tooling, and workflow integration.'
                  },
                  { 
                    title: 'Advanced Security & Performance Optimization', 
                    stageOrder: 3,
                    keyTopics: 'Optimization, Best Practices',
                    description: 'Enterprise-grade scaling, auditing, and best practices.'
                  }
                ]
              }
            }
          });
        }
      }
    }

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