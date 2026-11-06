import express from 'express';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

// Gemini setup (mirrors roadmapRoutes pattern)
const feedGeminiApiKey = process.env.GEMINI_API_KEY;
const feedAi = new GoogleGenAI(feedGeminiApiKey ? { apiKey: feedGeminiApiKey } : {});
const FEED_CANDIDATE_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash'];

async function callFeedGeminiWithRetry(prompt, retries = 2, delayMs = 1500) {
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    for (const modelName of FEED_CANDIDATE_MODELS) {
      try {
        const response = await feedAi.models.generateContent({
          model: modelName,
          contents: prompt,
          config: { responseMimeType: 'application/json' }
        });
        if (response && response.text) return response.text.trim();
      } catch (err) {
        lastError = err;
        console.warn(`[Feed Gemini] Model '${modelName}' attempt ${attempt + 1} failed:`, err.message);
      }
    }
    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
    }
  }
  throw lastError || new Error('All candidate AI models failed to return content.');
}

// GET /api/feed?course=CYBERSECURITY
router.get('/', async (req, res) => {
  const { course, category, courseId } = req.query;

  try {
    const categoryFilter = category || course;
    let where = null;
    if (courseId) {
      const selectedCourse = await prisma.course.findUnique({ where: { id: String(courseId) } });
      where = selectedCourse
        ? { category: { equals: selectedCourse.category, mode: 'insensitive' } }
        : { category: { equals: '__NO_MATCHING_COURSE__', mode: 'insensitive' } };
    } else if (categoryFilter) {
      where = { category: { equals: String(categoryFilter).trim(), mode: 'insensitive' } };
    }
    if (!where) {
      return res.status(400).json({
        success: false,
        error: 'A course scope is required to fetch the feed.'
      });
    }
    const posts = await prisma.post.findMany({
      where,
      include: {
        user: {
          select: { id: true, fullName: true, role: true },
        },
        comments: true,
        likes: true,
      },
      orderBy: { createdAt: 'desc' }, // Displays newest automated posts + student posts together
    });

    res.json(posts);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch course feed' });
  }
});

const AI_TRIVIA_TOPICS = ['Cybersecurity', 'Software Engineering', 'Data Science', 'Cloud Infrastructure', 'UI/UX Design'];

// POST /api/feed/ai-trivia — Generate 3 AI trivia posts about a random topic using Gemini
router.post('/ai-trivia', async (req, res) => {
  try {
    const topic = AI_TRIVIA_TOPICS[Math.floor(Math.random() * AI_TRIVIA_TOPICS.length)];

    const prompt = `You are LearnLite AI, an expert educational content creator specializing in tech topics.
Generate exactly 3 engaging, factual trivia posts about the topic: "${topic}".

Return ONLY a strict JSON array with no markdown wrappers, matching this exact structure:
[
  {
    "id": "trivia_1",
    "author": "LearnLite AI",
    "handle": "@learnlite_ai",
    "avatar": "🤖",
    "topic": "${topic}",
    "headline": "A concise, attention-grabbing headline about a ${topic} fact or concept",
    "summary": "A 2-3 sentence informative summary expanding on the headline with real-world context.",
    "takeaway": "One clear, actionable takeaway or key insight the reader should remember.",
    "quiz": {
      "question": "A specific multiple-choice question testing knowledge of this trivia post's content.",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option A"
    }
  },
  {
    "id": "trivia_2",
    "author": "LearnLite AI",
    "handle": "@learnlite_ai",
    "avatar": "🤖",
    "topic": "${topic}",
    "headline": "A different concise headline about another ${topic} fact",
    "summary": "A 2-3 sentence informative summary for this second trivia item.",
    "takeaway": "One clear, actionable takeaway for this second item.",
    "quiz": {
      "question": "A specific multiple-choice question for this second post.",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option B"
    }
  },
  {
    "id": "trivia_3",
    "author": "LearnLite AI",
    "handle": "@learnlite_ai",
    "avatar": "🤖",
    "topic": "${topic}",
    "headline": "A third concise headline about yet another ${topic} fact",
    "summary": "A 2-3 sentence informative summary for this third trivia item.",
    "takeaway": "One clear, actionable takeaway for this third item.",
    "quiz": {
      "question": "A specific multiple-choice question for this third post.",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Option C"
    }
  }
]`;

    const rawText = await callFeedGeminiWithRetry(prompt, 2, 1200);
    let cleanText = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    // Extract JSON array if wrapped in other text
    const arrayMatch = cleanText.match(/\[[\s\S]*\]/);
    if (arrayMatch) cleanText = arrayMatch[0];

    const triviaItems = JSON.parse(cleanText);

    if (!Array.isArray(triviaItems) || triviaItems.length === 0) {
      throw new Error('AI returned invalid trivia structure.');
    }

    // Ensure required fields are present on every item
    const sanitized = triviaItems.map((item, idx) => ({
      id: item.id || `trivia_${idx + 1}`,
      author: 'LearnLite AI',
      handle: '@learnlite_ai',
      avatar: '🤖',
      topic: item.topic || topic,
      headline: item.headline || `${topic} Fact #${idx + 1}`,
      summary: item.summary || '',
      takeaway: item.takeaway || '',
      quiz: {
        question: item.quiz?.question || '',
        options: Array.isArray(item.quiz?.options) ? item.quiz.options : [],
        answer: item.quiz?.answer || ''
      }
    }));

    return res.status(200).json(sanitized);
  } catch (error) {
    console.error('[Feed AI Trivia] Error:', error.message);
    return res.status(500).json({ error: 'Failed to generate AI trivia posts.', details: error.message });
  }
});

export default router;