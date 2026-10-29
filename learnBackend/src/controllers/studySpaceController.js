import { GoogleGenerativeAI } from '@google/generative-ai';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export const createStudySpaceResearch = async (req, res) => {
  try {
    const { title, category, userId } = req.body;

    if (!title || !userId) {
      return res.status(400).json({ error: 'Title and userId are required.' });
    }

    // 1. Prompt Gemini to create a high-engagement, edutainment feed structure
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const prompt = `
      You are an AI research assistant for a high-engagement learning app.
      The student wants to learn about: "${title}" (Category: "${category || 'General'}").
      
      Generate a JSON response containing 3-4 "Pulse Feed" items.
      Each item must be engaging, bite-sized, and edutaining.
      
      Return ONLY valid JSON matching this exact structure:
      {
        "feedItems": [
          {
            "id": "1",
            "type": "BREAKING_INSIGHT",
            "headline": "Catchy short headline",
            "summary": "2-sentence simplified explanation using simple, relatable terms.",
            "takeaway": "Key practical takeaway",
            "quiz": {
              "question": "Quick 1-sentence verification question?",
              "options": ["Option A", "Option B", "Option C"],
              "answer": "Option A"
            }
          }
        ]
      }
    `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    // Clean JSON formatting if Gemini wraps it in markdown codeblocks
    const cleanJson = responseText.replace(/```json|```/g, '').trim();
    const parsedFeed = JSON.parse(cleanJson);

    // 2. Save to database via Prisma
    const newSpace = await prisma.studySpace.create({
      data: {
        title,
        category: category || 'General',
        userId,
        savedFeeds: parsedFeed,
      },
    });

    return res.status(201).json({
      success: true,
      data: newSpace,
    });
  } catch (error) {
    console.error('Study Space Research Error:', error.message);
    return res.status(500).json({
      success: false,
      error: 'Failed to generate study research feed.',
    });
  }
};