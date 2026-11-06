import express from 'express';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

// Gemini setup for AI Companion Feed Fallback
const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI(geminiApiKey ? { apiKey: geminiApiKey } : {});
const CANDIDATE_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-2.5-flash'];

async function generateAiFallbackTrivia(topicName = 'Tech & Engineering') {
  const prompt = `You are LearnLite AI, an encouraging and intelligent AI study companion built into the LearnLite edutainment platform.
Generate 2 engaging, factual edutainment trivia poll posts for the field: "${topicName}".
Return ONLY a valid JSON array matching this exact schema:
[
  {
    "headline": "Concise attention-grabbing fact or concept headline",
    "content": "Informative 2-sentence summary explaining this core concept.",
    "takeaway": "Actionable takeaway to remember.",
    "quiz": {
      "question": "Clear test question on this concept?",
      "options": ["Correct Answer", "Distractor 1", "Distractor 2"],
      "answer": "Correct Answer"
    }
  }
]`;

  for (const model of CANDIDATE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json' }
      });
      if (response?.text) {
        let clean = response.text.trim().replace(/^```json/i, '').replace(/```$/i, '').trim();
        const arrayMatch = clean.match(/\[[\s\S]*\]/);
        if (arrayMatch) clean = arrayMatch[0];
        const parsed = JSON.parse(clean);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn(`[AI Feed Fallback] Model '${model}' failed:`, e.message);
    }
  }

  // Guaranteed fallback trivia if external API is unreachable
  return [
    {
      headline: `Core Fundamentals of ${topicName}`,
      content: `Mastering foundational concepts in ${topicName} accelerates full-stack comprehension and architectural design thinking.`,
      takeaway: 'Focus on defensive patterns, modular decoupling, and continuous validation.',
      quiz: {
        question: `What is the primary foundation for reliability in ${topicName}?`,
        options: ['Robust input validation & boundary checks', 'Eliminating unit tests', 'Hardcoding secrets in source code'],
        answer: 'Robust input validation & boundary checks'
      }
    }
  ];
}

/**
 * Human-Centric Virality Algorithm
 * Score = (Human Boost) * (Likes * 2 + Comments * 3 + Media Weight) / (Age in Hours + 2)^1.5
 * 
 * Weight Rules:
 * - isAiGenerated === false: Multiply base score by 2.0x (Favors real human content)
 * - mediaType === "VIDEO": Multiply base score by 2.5x (Favors practical user video clips)
 * - isAiGenerated === true: Multiply base score by 0.4x (Suppresses AI text spam)
 */
export function computeViralityScore(post) {
  const likes = post.likesCount || (Array.isArray(post.likes) ? post.likes.length : 0);
  const comments = post.commentsCount || (Array.isArray(post.comments) ? post.comments.length : 0);
  
  // Base engagement + baseline 1.0 to prevent 0 for newly published posts
  const baseEngagement = (likes * 2) + (comments * 3) + 1.0;
  
  // Multipliers
  const humanBoost = post.isAiGenerated ? 0.4 : 2.0;
  const isVideo = String(post.mediaType || '').toUpperCase() === 'VIDEO';
  const mediaWeight = isVideo ? 2.5 : 1.0;
  
  const createdAt = post.createdAt ? new Date(post.createdAt) : new Date();
  const ageInHours = Math.max(0, (Date.now() - createdAt.getTime()) / (1000 * 60 * 60));
  
  const score = (humanBoost * mediaWeight * baseEngagement) / Math.pow(ageInHours + 2, 1.5);
  return Number(score.toFixed(4));
}

// POST /api/posts — Create a new post and persist to PostgreSQL
router.post('/', async (req, res) => {
  try {
    const { 
      content, 
      mediaUrl, 
      mediaType, 
      communityId, 
      communityName, 
      field, 
      userId, 
      isAnonymous, 
      isAiGenerated,
      title,
      takeaway 
    } = req.body;

    if (!content && !mediaUrl) {
      return res.status(400).json({ success: false, error: 'Content or media is required to create a post.' });
    }

    // Determine author ID: from body or header auth
    let effectiveUserId = userId || req.user?.id;
    if (!effectiveUserId) {
      // Find or create fallback student user so post creation never fails
      const fallbackUser = await prisma.user.findFirst();
      if (fallbackUser) {
        effectiveUserId = fallbackUser.id;
      } else {
        const createdUser = await prisma.user.create({
          data: {
            fullName: 'Student Creator',
            email: `creator_${Date.now()}@learnlite.com`
          }
        });
        effectiveUserId = createdUser.id;
      }
    }

    // Resolve Community
    let targetCommunityId = communityId;
    const targetName = communityName || field || 'General';

    if (!targetCommunityId && targetName) {
      const slug = targetName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'general';
      const comm = await prisma.community.upsert({
        where: { name: targetName },
        update: {},
        create: {
          name: targetName,
          slug,
          description: `Community hub for ${targetName}`
        }
      });
      targetCommunityId = comm.id;
    }

    // Auto-detect mediaType if not explicitly passed
    let resolvedMediaType = mediaType ? String(mediaType).toUpperCase() : null;
    if (!resolvedMediaType && mediaUrl) {
      if (mediaUrl.startsWith('data:video') || mediaUrl.includes('.mp4') || mediaUrl.includes('blob:') || mediaUrl.includes('webm')) {
        resolvedMediaType = 'VIDEO';
      } else {
        resolvedMediaType = 'IMAGE';
      }
    }
    if (!resolvedMediaType) resolvedMediaType = 'TEXT';

    const initialScore = computeViralityScore({
      likesCount: 0,
      commentsCount: 0,
      isAiGenerated: Boolean(isAiGenerated),
      mediaType: resolvedMediaType,
      createdAt: new Date()
    });

    const newPost = await prisma.post.create({
      data: {
        userId: effectiveUserId,
        communityId: targetCommunityId,
        category: targetName.trim().toUpperCase(),
        content: content || '',
        title: title || null,
        takeaway: takeaway || null,
        mediaUrl: mediaUrl || null,
        mediaType: resolvedMediaType,
        isAiGenerated: Boolean(isAiGenerated),
        isAnonymous: Boolean(isAnonymous),
        viralityScore: initialScore,
        likesCount: 0,
        commentsCount: 0
      },
      include: {
        user: {
          select: { id: true, fullName: true, avatarUrl: true, role: true, fieldOfStudy: true }
        },
        community: {
          select: { id: true, name: true, slug: true }
        },
        comments: true,
        likes: true
      }
    });

    return res.status(201).json({
      success: true,
      message: 'Post created successfully and published to community feed.',
      post: {
        ...newPost,
        author: newPost.isAnonymous ? 'Anonymous Student' : (newPost.user?.fullName || 'Student'),
        authorAvatar: newPost.isAnonymous ? '' : (newPost.user?.avatarUrl || ''),
        field: newPost.community?.name || targetName,
        likes: 0,
        comments: []
      }
    });
  } catch (error) {
    console.error('[Post API] POST / error:', error);
    return res.status(500).json({ success: false, error: 'Failed to create post.', details: error.message });
  }
});

// GET /api/posts — Fetch all posts belonging to the user's active field community with virality ranking
router.get('/', async (req, res) => {
  try {
    const { communityId, community, field, category, courseId, userId } = req.query;

    let whereClause = {};
    let hasFeedScope = false;

    // 1. By direct communityId
    if (courseId) {
      const selectedCourse = await prisma.course.findUnique({ where: { id: String(courseId) } });
      whereClause.category = {
        equals: selectedCourse?.category || '__NO_MATCHING_COURSE__',
        mode: 'insensitive'
      };
      hasFeedScope = true;
    } else if (category) {
      whereClause.category = { equals: String(category).trim(), mode: 'insensitive' };
      hasFeedScope = true;
    } else if (communityId) {
      whereClause.communityId = String(communityId);
      hasFeedScope = true;
    } 
    // 2. By community name / slug / field
    else if (community || field) {
      const searchField = String(community || field).trim();
      const matchedCommunity = await prisma.community.findFirst({
        where: {
          OR: [
            { name: { equals: searchField, mode: 'insensitive' } },
            { slug: { equals: searchField.toLowerCase(), mode: 'insensitive' } }
          ]
        }
      });
      if (matchedCommunity) {
        whereClause.communityId = matchedCommunity.id;
      } else {
        // Never fall back to an unscoped query when a requested course/community
        // has not been created yet.
        whereClause.category = { equals: searchField, mode: 'insensitive' };
      }
      hasFeedScope = true;
    } 
    // 3. By user's joined communities
    else if (userId) {
      const userWithCommunities = await prisma.user.findUnique({
        where: { id: String(userId) },
        include: { communities: { select: { id: true } } }
      });
      if (userWithCommunities?.communities?.length > 0) {
        whereClause.communityId = { in: userWithCommunities.communities.map((c) => c.id) };
        hasFeedScope = true;
      } else if (userWithCommunities?.fieldOfStudy) {
        const fields = String(userWithCommunities.fieldOfStudy)
          .split('/')
          .map((value) => value.trim())
          .filter(Boolean);
        whereClause.category = { in: fields, mode: 'insensitive' };
        hasFeedScope = true;
      }
    }

    if (!hasFeedScope) {
      return res.status(400).json({
        success: false,
        error: 'A course or community scope is required to fetch the feed.'
      });
    }

    // Fetch posts
    const rawPosts = await prisma.post.findMany({
      where: whereClause,
      include: {
        user: {
          select: { id: true, fullName: true, avatarUrl: true, role: true, fieldOfStudy: true }
        },
        community: {
          select: { id: true, name: true, slug: true }
        },
        comments: {
          include: { user: { select: { id: true, fullName: true, avatarUrl: true } } }
        },
        likes: true
      },
      orderBy: { createdAt: 'desc' }
    });

    // 4. AI Companion Feed Fallback:
    // If a community feed has zero user posts, automatically inject interactive trivia posts generated by LearnLite AI
    if (rawPosts.length === 0) {
      const targetTopic = community || field || 'Cybersecurity & Software Engineering';
      const aiTrivia = await generateAiFallbackTrivia(targetTopic);

      const fallbackPosts = aiTrivia.map((item, idx) => ({
        id: `ai-trivia-fallback-${idx + 1}`,
        author: 'LearnLite AI',
        handle: '@learnlite_ai',
        avatar: '🤖',
        field: targetTopic,
        content: item.content,
        headline: item.headline,
        summary: item.content,
        takeaway: item.takeaway,
        quiz: item.quiz,
        mediaUrl: null,
        mediaType: 'TEXT',
        isAiGenerated: true,
        isFallback: true,
        likesCount: 14,
        likes: [],
        commentsCount: 2,
        comments: [],
        createdAt: new Date().toISOString(),
        viralityScore: 1.0
      }));

      return res.status(200).json({
        success: true,
        isFallback: true,
        posts: fallbackPosts
      });
    }

    // Calculate dynamic virality score for each post and rank
    const rankedPosts = rawPosts.map((p) => {
      const currentScore = computeViralityScore(p);
      return {
        ...p,
        viralityScore: currentScore,
        author: p.isAnonymous ? 'Anonymous Student' : (p.user?.fullName || 'Student'),
        authorAvatar: p.isAnonymous ? '' : (p.user?.avatarUrl || ''),
        field: p.category || p.community?.name || 'General',
        likesCount: p.likes.length,
        commentsCount: p.comments.length
      };
    }).sort((a, b) => b.viralityScore - a.viralityScore);

    return res.status(200).json({
      success: true,
      posts: rankedPosts
    });
  } catch (error) {
    console.error('[Post API] GET / error:', error);
    return res.status(500).json({ success: false, error: 'Failed to fetch community posts.', details: error.message });
  }
});

// POST /api/posts/:postId/like — Toggle post like
router.post('/:postId/like', async (req, res) => {
  try {
    const { postId } = req.params;
    const { userId } = req.body;
    const effectiveUserId = userId || req.user?.id;

    if (!effectiveUserId) {
      return res.status(400).json({ success: false, error: 'userId is required to like.' });
    }

    const existingLike = await prisma.like.findUnique({
      where: {
        postId_userId: { postId, userId: effectiveUserId }
      }
    });

    if (existingLike) {
      await prisma.like.delete({
        where: { id: existingLike.id }
      });
      await prisma.post.update({
        where: { id: postId },
        data: { likesCount: { decrement: 1 } }
      });
      return res.status(200).json({ success: true, liked: false });
    } else {
      await prisma.like.create({
        data: { postId, userId: effectiveUserId }
      });
      await prisma.post.update({
        where: { id: postId },
        data: { likesCount: { increment: 1 } }
      });
      return res.status(200).json({ success: true, liked: true });
    }
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
