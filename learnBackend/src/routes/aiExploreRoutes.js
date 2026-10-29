import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Helper to map reliable educational fallback videos by course keyword if needed
const getReliableEmbedUrl = (topic = '') => {
  const query = topic.toLowerCase();
  if (query.includes('cyber') || query.includes('security') || query.includes('buffer')) {
    return 'https://www.youtube.com/embed/3Kq1MIfTWCE'; // Cybersecurity / Ethical hacking masterclass
  } else if (query.includes('react') || query.includes('node') || query.includes('javascript')) {
    return 'https://www.youtube.com/embed/Ke90Tje7VS0'; // Web dev masterclass
  }
  return 'https://www.youtube.com/embed/8jOG_pnuThw'; // General tech engineering masterclass
};

router.post('/generate-stage-content', async (req, res) => {
  try {
    const { stageId, stageTitle, courseName } = req.body;

    // 1. Check database cache first for instant loading (0ms delay if seeded)
    if (stageId) {
      const existingStage = await prisma.roadmapStage.findUnique({
        where: { id: stageId }
      });

      if (existingStage && existingStage.description && existingStage.quizQuestions) {
        return res.status(200).json({
          success: true,
          cached: true,
          data: {
            comprehensiveGuide: existingStage.description,
            videoRecommendation: existingStage.videoRecommendation,
            questions: existingStage.quizQuestions
          }
        });
      }
    }

    // 2. Generate precise content & relevant video mapping via Gemini
    const prompt = `
      Act as an elite senior technical instructor. 
      Create a comprehensive learning module for the course "${courseName}", stage: "${stageTitle}".
      
      Return ONLY a strict JSON object with no markdown wrappers, matching this exact structure:
      {
        "comprehensiveGuide": "A deeply detailed, highly professional markdown guide explaining core concepts, practical workflows, and industry best practices for this stage.",
        "videoRecommendation": {
          "title": "Exact title for a masterclass tutorial on ${stageTitle}",
          "channel": "Expert Tech Academy",
          "embedUrl": "${getReliableEmbedUrl(stageTitle)}"
        },
        "questions": [
          {
            "id": 1,
            "question": "A technical question testing core understanding of ${stageTitle}?",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correct": 0
          },
          {
            "id": 2,
            "question": "A second technical scenario question?",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correct": 2
          },
          {
            "id": 3,
            "question": "A practical troubleshooting question?",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correct": 1
          }
        ]
      }
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash', // Updated to active model version
      contents: prompt,
    });

    const rawText = response.text.trim();
    const cleanJson = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsedData = JSON.parse(cleanJson);

    // 3. Cache it in database so future loads are instant
    if (stageId) {
      await prisma.roadmapStage.update({
        where: { id: stageId },
        data: {
          description: parsedData.comprehensiveGuide,
          videoRecommendation: parsedData.videoRecommendation,
          quizQuestions: parsedData.questions
        }
      });
    }

    return res.status(200).json({ success: true, cached: false, data: parsedData });
  } catch (error) {
    console.error('AI generation error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch guide.' });
  }
});

export default router;