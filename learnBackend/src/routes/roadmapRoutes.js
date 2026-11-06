import express from 'express';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const router = express.Router();
const prisma = new PrismaClient();

// 1. Gemini SDK Initialization & Verification
const geminiApiKey = process.env.GEMINI_API_KEY;
if (!geminiApiKey) {
  console.warn('[Roadmap API] WARNING: process.env.GEMINI_API_KEY is not defined. Ensure it is set in your .env file.');
}

const ai = new GoogleGenAI(geminiApiKey ? { apiKey: geminiApiKey } : {});

// Supported active Gemini models with fallback sequence
const CANDIDATE_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash'];

/**
 * Resilient Gemini invocation helper that handles temporary 503/high-demand spikes
 */
async function callGeminiWithRetry(prompt, retries = 2, delayMs = 1500) {
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    for (const modelName of CANDIDATE_MODELS) {
      try {
        console.log(`[Gemini API] Invoking '${modelName}' (attempt ${attempt + 1}/${retries + 1})...`);
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            responseMimeType: 'application/json'
          }
        });

        if (response && response.text) {
          console.log(`[Gemini API] Success with model '${modelName}'`);
          return response.text.trim();
        }
      } catch (err) {
        lastError = err;
        console.warn(`[Gemini API] Model '${modelName}' attempt ${attempt + 1} failed:`, err.message);
      }
    }
    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
    }
  }
  throw lastError || new Error('All candidate AI models failed to return content.');
}

// Curated authentic educational video fallbacks for computer science and tech
const DEFAULT_EDUCATIONAL_VIDEOS = [
  { id: 'kUMe1FH4CHE', title: 'Learn Programming in 10 Minutes - freeCodeCamp' },
  { id: 'zOjov-2OZ0E', title: 'Introduction to Computer Science - CS50' },
  { id: 'hdI2bqOjy3c', title: 'JavaScript Crash Course - Traversy Media' },
  { id: 'inWWhr5tnEA', title: 'Cybersecurity Fundamentals in 10 Minutes' },
  { id: 'aircAruvnKk', title: 'Neural Networks & Deep Learning - 3Blue1Brown' },
  { id: 'dQw4w9WgXcQ', title: 'Core Concepts Overview' }
];

function sanitizeYoutubeVideoId(rawId, index = 0) {
  if (typeof rawId === 'string' && rawId.trim()) {
    const trimmed = rawId.trim();
    const match = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if (match) return match[1];
    if (/^[\w-]{11}$/.test(trimmed)) return trimmed;
  }
  const fallback = DEFAULT_EDUCATIONAL_VIDEOS[index % DEFAULT_EDUCATIONAL_VIDEOS.length];
  return fallback.id;
}

/**
 * Deterministic, subject-tailored 5-type quiz generator fallback
 */
function generateDefaultQuiz(stageTitle, courseName, stageOrder) {
  const safeStage = stageTitle || `Stage ${stageOrder || 1}`;
  const safeCourse = courseName || 'Selected Subject';

  return {
    title: `${safeStage} Knowledge Assessment`,
    questions: [
      {
        id: 'q1',
        type: 'SINGLE',
        questionText: `What is the primary core objective when mastering ${safeStage} in ${safeCourse}?`,
        options: [
          `To establish strong architectural foundations and practical mastery in ${safeStage}`,
          `To bypass structural testing, error boundaries, and security validation`,
          `To deprecate standard industry workflows in favor of unverified practices`,
          `To eliminate documentation and automated telemetry`
        ],
        correctAnswer: `To establish strong architectural foundations and practical mastery in ${safeStage}`,
        explanation: `Mastering ${safeStage} provides essential foundational concepts, patterns, and practical competencies required for advanced workflows in ${safeCourse}.`
      },
      {
        id: 'q2',
        type: 'MULTIPLE',
        questionText: `Which of the following represent proven best practices when working in ${safeStage}? (Select all that apply)`,
        options: [
          'Rigorous input validation and defensive error handling',
          'Modular decoupling of core business logic from presentation',
          'Hardcoding secret keys and environment variables in public repos',
          'Automated verification and unit testing across boundary conditions'
        ],
        correctAnswers: [
          'Rigorous input validation and defensive error handling',
          'Modular decoupling of core business logic from presentation',
          'Automated verification and unit testing across boundary conditions'
        ],
        explanation: 'Input validation, clean modular design, and comprehensive test coverage are essential pillars of production excellence.'
      },
      {
        id: 'q3',
        type: 'TRUE_FALSE',
        questionText: `In ${safeCourse}, mastery of concepts introduced in ${safeStage} directly dictates system scalability and production reliability.`,
        options: ['True', 'False'],
        correctAnswer: 'True',
        explanation: `Foundational mastery in ${safeStage} ensures subsequent modules build upon solid engineering and conceptual discipline.`
      },
      {
        id: 'q4',
        type: 'FILL_BLANK',
        questionText: `The architectural principle that prevents tight coupling by isolating responsibilities in ${safeStage} is called _______.`,
        correctAnswers: ['abstraction', 'modular design', 'modularity', 'separation of concerns', 'encapsulation'],
        explanation: 'Separation of concerns (or modularity/abstraction) ensures individual components remain maintainable, independently testable, and robust.'
      },
      {
        id: 'q5',
        type: 'DRAG_DROP',
        questionText: 'Match each architectural concept with its primary operational purpose:',
        pairs: [
          { item: 'Telemetry & Observability', target: 'Live error diagnostics and system health tracking', left: 'Telemetry & Observability', right: 'Live error diagnostics and system health tracking' },
          { item: 'Validation Boundary', target: 'Preventing malformed or malicious payload processing', left: 'Validation Boundary', right: 'Preventing malformed or malicious payload processing' },
          { item: 'CI/CD Automated Pipelines', target: 'Reliable regression testing and continuous deployment', left: 'CI/CD Automated Pipelines', right: 'Reliable regression testing and continuous deployment' }
        ],
        explanation: 'Telemetry provides runtime transparency, validation protects system state, and CI/CD ensures deployment integrity.'
      }
    ]
  };
}

// GET all roadmaps and stages (supports both / and /topics)
const handleGetRoadmaps = async (req, res) => {
  try {
    const requestedCourses = String(req.query.courseName || '')
      .split(',')
      .map((course) => course.trim())
      .filter(Boolean);
    const roadmaps = await prisma.roadmap.findMany({
      where: requestedCourses.length > 0
        ? {
            OR: requestedCourses.map((courseName) => ({
              courseName: { equals: courseName, mode: 'insensitive' }
            }))
          }
        : undefined,
      include: {
        stages: {
          orderBy: { stageOrder: 'asc' }
        },
        specializations: {
          include: {
            stages: { orderBy: { stageOrder: 'asc' } }
          }
        },
        parentRoadmap: {
          select: { id: true, courseName: true }
        }
      }
    });

    // Ensure every stage has precision-targeted video queries and quiz populated even for legacy records
    const sanitizedRoadmaps = roadmaps.map((r) => ({
      ...r,
      stages: r.stages.map((st, idx) => {
        const title = st.title || `Stage ${st.stageOrder}`;
        const youtubeQuery = st.youtubeQuery && st.youtubeQuery.trim()
          ? st.youtubeQuery.trim()
          : `${r.courseName} ${title} tutorial crash course under 10 minutes`;
        const videoSearchKeywords = st.videoSearchKeywords && st.videoSearchKeywords.trim()
          ? st.videoSearchKeywords.trim()
          : `${r.courseName} ${title} hands-on tutorial`;
        const recommendedChannel = st.recommendedChannel && st.recommendedChannel.trim()
          ? st.recommendedChannel.trim()
          : 'FreeCodeCamp / Fireship';

        const videoRecommendation = st.videoRecommendation || {
          title: `${r.courseName} Tutorial: ${title}`,
          query: youtubeQuery,
          keywords: videoSearchKeywords,
          channel: recommendedChannel,
          embedUrl: `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(youtubeQuery)}`
        };

        return {
          ...st,
          youtubeQuery,
          videoSearchKeywords,
          recommendedChannel,
          videoRecommendation,
          youtubeVideoId: st.youtubeVideoId && st.youtubeVideoId.trim() ? st.youtubeVideoId.trim() : sanitizeYoutubeVideoId(null, idx),
          youtubeTitle: st.youtubeTitle || `${title} Tutorial`,
          quiz: st.quiz || generateDefaultQuiz(title, r.courseName, st.stageOrder)
        };
      })
    }));

    return res.status(200).json({
      success: true,
      topics: sanitizedRoadmaps,
      roadmaps: sanitizedRoadmaps
    });
  } catch (error) {
    console.error('Detailed Error fetching roadmap topics:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

router.get('/topics', handleGetRoadmaps);
router.get('/', handleGetRoadmaps);

// GET /stages/:stageId: Detailed Stage Curriculum, Video Reference & Real-Time Catalog
router.get('/stages/:stageId', async (req, res) => {
  try {
    const { stageId } = req.params;
    if (!stageId) {
      return res.status(400).json({ success: false, error: 'stageId parameter is required.' });
    }

    // 1. Fetch stage with parent roadmap details
    const stage = await prisma.roadmapStage.findUnique({
      where: { id: stageId },
      include: {
        roadmap: {
          select: {
            id: true,
            courseName: true,
            description: true,
            createdAt: true
          }
        }
      }
    });

    if (!stage) {
      return res.status(404).json({ success: false, error: 'Roadmap stage not found.' });
    }

    const courseTitle = stage.roadmap?.courseName || 'Selected Course';

    // 2. Resolve or fallback precision-targeted video parameters
    const youtubeQuery = stage.youtubeQuery && stage.youtubeQuery.trim()
      ? stage.youtubeQuery.trim()
      : `${courseTitle} ${stage.title} tutorial crash course under 10 minutes`;
    const videoSearchKeywords = stage.videoSearchKeywords && stage.videoSearchKeywords.trim()
      ? stage.videoSearchKeywords.trim()
      : `${courseTitle} ${stage.title} hands-on tutorial`;
    const recommendedChannel = stage.recommendedChannel && stage.recommendedChannel.trim()
      ? stage.recommendedChannel.trim()
      : 'FreeCodeCamp / NetworkChuck / Fireship';

    const videoRecommendation = stage.videoRecommendation || {
      title: `${courseTitle} Tutorial: ${stage.title}`,
      query: youtubeQuery,
      keywords: videoSearchKeywords,
      channel: recommendedChannel,
      embedUrl: `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(youtubeQuery)}`
    };

    const youtubeVideoId = stage.youtubeVideoId && stage.youtubeVideoId.trim()
      ? stage.youtubeVideoId.trim()
      : sanitizeYoutubeVideoId(null, stage.stageOrder - 1);
    const youtubeTitle = stage.youtubeTitle || `${stage.title} Video Tutorial`;
    const quiz = stage.quiz || generateDefaultQuiz(stage.title, courseTitle, stage.stageOrder);

    // 3. Check if rich catalog is already cached in database
    let catalog = null;
    if (stage.quizQuestions && typeof stage.quizQuestions === 'object' && stage.quizQuestions.detailedCatalog) {
      catalog = stage.quizQuestions.detailedCatalog;
    }

    // 4. If catalog is not yet generated, generate a comprehensive module catalog with Gemini
    if (!catalog) {
      const prompt = `You are a principal university curriculum designer and industry technical instructor.
Create an exhaustive, highly practical step-by-step module catalog breakdown for:
Course: "${courseTitle}"
Stage ${stage.stageOrder}: "${stage.title}"
Key Topics: "${stage.keyTopics}"

Return ONLY a strict JSON object with this exact structure:
{
  "estimatedHours": "12-15 hours",
  "difficulty": "${stage.stageOrder === 1 ? 'Beginner' : stage.stageOrder === 2 ? 'Intermediate' : 'Advanced'}",
  "overview": "Comprehensive practical overview of what students accomplish in ${stage.title} for ${courseTitle}.",
  "modules": [
    {
      "step": 1,
      "title": "Specific authentic step title",
      "summary": "Detailed technical explanation of what to learn and build in this step.",
      "estimatedMinutes": 90,
      "learningObjectives": ["Specific skill A", "Specific skill B"]
    },
    {
      "step": 2,
      "title": "Specific authentic step title",
      "summary": "Detailed technical explanation of what to learn and build in this step.",
      "estimatedMinutes": 120,
      "learningObjectives": ["Specific skill C", "Specific skill D"]
    },
    {
      "step": 3,
      "title": "Specific authentic step title",
      "summary": "Detailed technical explanation of practical lab or implementation.",
      "estimatedMinutes": 150,
      "learningObjectives": ["Specific skill E", "Specific skill F"]
    }
  ],
  "readingMaterials": [
    {
      "title": "Recommended documentation or book chapter",
      "type": "Documentation",
      "description": "Essential reading for this module."
    },
    {
      "title": "In-depth architectural guide or technical whitepaper",
      "type": "Article",
      "description": "Practical application and best practices reference."
    }
  ],
  "practicalExercises": [
    {
      "title": "Hands-on Project Lab",
      "description": "Real-world project scenario or code exercise the student must complete.",
      "deliverable": "Working demo, repository, or portfolio artifact"
    }
  ],
  "keyTakeaways": [
    "Core takeaway 1",
    "Core takeaway 2",
    "Core takeaway 3"
  ]
}`;

      try {
        const rawText = await callGeminiWithRetry(prompt, 2, 1200);
        let cleanText = rawText
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        const match = cleanText.match(/\{[\s\S]*\}/);
        if (match) cleanText = match[0];
        catalog = JSON.parse(cleanText);

        // Cache catalog in PostgreSQL alongside video fields & quiz if missing
        const updatedQuizQuestions = {
          ...(typeof stage.quizQuestions === 'object' && stage.quizQuestions ? stage.quizQuestions : {}),
          detailedCatalog: catalog
        };

        await prisma.roadmapStage.update({
          where: { id: stage.id },
          data: {
            quizQuestions: updatedQuizQuestions,
            youtubeQuery: stage.youtubeQuery || youtubeQuery,
            videoSearchKeywords: stage.videoSearchKeywords || videoSearchKeywords,
            recommendedChannel: stage.recommendedChannel || recommendedChannel,
            videoRecommendation,
            youtubeVideoId: stage.youtubeVideoId || youtubeVideoId,
            youtubeTitle: stage.youtubeTitle || youtubeTitle,
            quiz: stage.quiz || quiz
          }
        }).catch((err) => console.error('[Stage Catalog API] Failed to cache catalog to DB:', err.message));
      } catch (err) {
        console.warn(`[Stage Catalog API] Real-time AI generation failed for stage ${stage.id}:`, err.message);
      }
    }

    // 5. Deterministic subject-specific fallback catalog if AI was completely unreachable
    if (!catalog) {
      catalog = {
        estimatedHours: '10-12 hours',
        difficulty: stage.stageOrder === 1 ? 'Beginner' : stage.stageOrder === 2 ? 'Intermediate' : 'Advanced',
        overview: stage.description,
        modules: stage.keyTopics.split(',').map((topic, idx) => ({
          step: idx + 1,
          title: topic.trim(),
          summary: `In-depth analysis, foundational mastery, and practical lab exercises covering ${topic.trim()} for ${stage.roadmap?.courseName || 'the course'}.`,
          estimatedMinutes: 75,
          learningObjectives: [`Master principles of ${topic.trim()}`, `Apply ${topic.trim()} in practical scenarios`]
        })),
        readingMaterials: [
          {
            title: `${stage.title} Core Reference Guide`,
            type: 'Documentation',
            description: `Primary technical reference and learning guide for ${stage.title}.`
          }
        ],
        practicalExercises: [
          {
            title: `${stage.title} Milestone Lab`,
            description: `Hands-on project implementing concepts from ${stage.keyTopics}.`,
            deliverable: 'Functional project submission or lab summary'
          }
        ],
        keyTakeaways: stage.keyTopics.split(',').map((t) => `Applied competence in ${t.trim()}`)
      };
    }

    return res.status(200).json({
      success: true,
      stage: {
        id: stage.id,
        stageOrder: stage.stageOrder,
        title: stage.title,
        description: stage.description,
        keyTopics: stage.keyTopics,
        youtubeQuery,
        videoSearchKeywords,
        recommendedChannel,
        videoRecommendation,
        youtubeVideoId,
        youtubeTitle,
        quiz,
        catalog,
        roadmap: stage.roadmap
      }
    });

  } catch (error) {
    console.error('Detailed Error in GET /stages/:stageId:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to retrieve stage catalog.',
      details: error.message
    });
  }
});

// POST: Generate custom roadmap for a new/unlisted course using AI & save it globally
router.post('/custom-roadmap', async (req, res) => {
  try {
    const { courseName, specialization } = req.body;
    if (!courseName || !courseName.trim()) {
      return res.status(400).json({ 
        success: false, 
        error: 'Course name is required.',
        details: 'Missing or empty courseName in request body.' 
      });
    }

    const formattedCourseName = courseName.trim();
    const formattedSpecialization = specialization && String(specialization).trim() ? String(specialization).trim() : '';
    const targetCourseName = formattedSpecialization
      ? `${formattedCourseName} - ${formattedSpecialization}`
      : formattedCourseName;

    // Resolve parent roadmap if this is a sub-specialization
    let parentRoadmap = null;
    if (formattedSpecialization) {
      parentRoadmap = await prisma.roadmap.findFirst({
        where: { courseName: { equals: formattedCourseName, mode: 'insensitive' } },
        select: { id: true, courseName: true }
      });
    }

    // 1. Check if an authentic roadmap already exists for this exact course / specialization
    const existingRoadmap = await prisma.roadmap.findFirst({
      where: { courseName: { equals: targetCourseName, mode: 'insensitive' } },
      include: { stages: { orderBy: { stageOrder: 'asc' } } }
    });

    // Detect if this record was created by old stale template fallbacks or lacks quiz/youtubeQuery
    const isGenericStaleData = existingRoadmap?.stages?.some((s) => 
      s.title.startsWith('Foundations of') || 
      s.keyTopics.includes('Fundamentals, Core Principles, Architecture') ||
      !s.quiz ||
      !s.youtubeQuery
    );

    if (existingRoadmap && !isGenericStaleData) {
      return res.status(200).json({ 
        success: true, 
        roadmap: existingRoadmap, 
        message: 'Existing roadmap retrieved.' 
      });
    }

    // 2. Generate curriculum via Gemini with explicit course-specific dynamic prompt including precision-targeted YouTube video metadata
    const prompt = `You are a distinguished university dean, principal architect, and curriculum designer.
Create a deeply authentic, rigorous, and highly subject-specific 3-stage learning curriculum strictly designed for the course: "${targetCourseName}"${formattedSpecialization ? ` (specialization in ${formattedSpecialization})` : ''}.

CRITICAL INSTRUCTIONS:
- You MUST design modules specifically and exclusively tailored to "${targetCourseName}".
- DO NOT use generic template titles like "Foundations of ${targetCourseName}", "Practical Application", or "Advanced Topics".
- Invent realistic, specialized stage titles (e.g., for "Quantum Physics": "Wave Mechanics, Hilbert Spaces & Operator Theory"; for "Cybersecurity - Penetration Testing": "Reconnaissance, Exploitation Frameworks & Privilege Escalation").
- For each stage:
  1. Provide an authentic, in-depth description detailing what the student learns.
  2. Provide 5 to 7 specific key topics/tools/principles separated by commas.
  3. Provide a precision-targeted "youtubeQuery" strictly formatted using "${targetCourseName}" and the stage title: "${targetCourseName} [Stage Title] tutorial crash course under 10 minutes".
  4. Provide a "videoSearchKeywords" string strictly formatted as: "${targetCourseName} [Stage Title] hands-on tutorial".
  5. Provide a "recommendedChannel" string (e.g., "FreeCodeCamp / NetworkChuck / Fireship").
  6. Provide an exact 11-character direct YouTube video ID ("youtubeVideoId") for a concise educational tutorial (<10 mins) matching the stage topic.
  7. Provide a descriptive "youtubeTitle" for the video (e.g., "5-Minute Tutorial on [Topic]").
  8. Provide a rich "quiz" object featuring all 5 distinct question types:
     - Question 1: "SINGLE" (single choice radio, has "options" [4 choices], "correctAnswer" [exact matching choice string], and "explanation")
     - Question 2: "MULTIPLE" (multiple choice checkboxes, has "options" [4 choices], "correctAnswers" [array of correct choices], and "explanation")
     - Question 3: "TRUE_FALSE" (true/false, has "options": ["True", "False"], "correctAnswer": "True" or "False", and "explanation")
     - Question 4: "FILL_BLANK" (fill in the blank, has "questionText" containing "_______", "correctAnswers" [array of acceptable strings], and "explanation")
     - Question 5: "DRAG_DROP" (matching, has "pairs" array of 3 objects with { "item": "term", "target": "definition", "left": "term", "right": "definition" }, and "explanation")

Return ONLY a strict JSON object with no markdown wrappers or extraneous commentary, matching this exact structure:
{
  "description": "Comprehensive, authentic course overview explaining why mastering ${targetCourseName} is vital and its real-world impact.",
  "stages": [
    {
      "stageOrder": 1,
      "title": "Authentic, specialized title for Stage 1",
      "description": "Thorough, course-specific summary of core concepts mastered in stage 1.",
      "keyTopics": "Topic 1, Topic 2, Topic 3, Topic 4, Topic 5",
      "youtubeQuery": "${targetCourseName} Stage 1 Title tutorial crash course under 10 minutes",
      "videoSearchKeywords": "${targetCourseName} Stage 1 Title hands-on tutorial",
      "recommendedChannel": "FreeCodeCamp / NetworkChuck / Fireship",
      "youtubeVideoId": "dQw4w9WgXcQ",
      "youtubeTitle": "5-Minute Tutorial on Stage 1 Core Concepts",
      "quiz": {
        "title": "Stage 1 Knowledge Assessment",
        "questions": [
          {
            "id": "q1",
            "type": "SINGLE",
            "questionText": "Subject-specific single choice question?",
            "options": ["Choice A", "Choice B", "Choice C", "Choice D"],
            "correctAnswer": "Choice A",
            "explanation": "Detailed rationale..."
          },
          {
            "id": "q2",
            "type": "MULTIPLE",
            "questionText": "Subject-specific multi-select question?",
            "options": ["Choice 1", "Choice 2", "Choice 3", "Choice 4"],
            "correctAnswers": ["Choice 1", "Choice 3"],
            "explanation": "Detailed rationale..."
          },
          {
            "id": "q3",
            "type": "TRUE_FALSE",
            "questionText": "Subject-specific statement evaluated as True or False.",
            "options": ["True", "False"],
            "correctAnswer": "True",
            "explanation": "Detailed rationale..."
          },
          {
            "id": "q4",
            "type": "FILL_BLANK",
            "questionText": "In ${targetCourseName}, the standard mechanism used for X is _______.",
            "correctAnswers": ["term", "Term"],
            "explanation": "Detailed rationale..."
          },
          {
            "id": "q5",
            "type": "DRAG_DROP",
            "questionText": "Match each core concept with its operational definition:",
            "pairs": [
              { "item": "Concept A", "target": "Definition A", "left": "Concept A", "right": "Definition A" },
              { "item": "Concept B", "target": "Definition B", "left": "Concept B", "right": "Definition B" },
              { "item": "Concept C", "target": "Definition C", "left": "Concept C", "right": "Definition C" }
            ],
            "explanation": "Detailed rationale..."
          }
        ]
      }
    },
    {
      "stageOrder": 2,
      "title": "Authentic, specialized title for Stage 2",
      "description": "Thorough, course-specific summary of intermediate implementation, methodologies, and workflows.",
      "keyTopics": "Topic 6, Topic 7, Topic 8, Topic 9, Topic 10",
      "youtubeQuery": "${targetCourseName} Stage 2 Title tutorial crash course under 10 minutes",
      "videoSearchKeywords": "${targetCourseName} Stage 2 Title hands-on tutorial",
      "recommendedChannel": "FreeCodeCamp / NetworkChuck / Fireship",
      "youtubeVideoId": "dQw4w9WgXcQ",
      "youtubeTitle": "5-Minute Tutorial on Stage 2 Implementation",
      "quiz": {
        "title": "Stage 2 Knowledge Assessment",
        "questions": [
          {
            "id": "q1",
            "type": "SINGLE",
            "questionText": "Stage 2 single choice question?",
            "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
            "correctAnswer": "Option 1",
            "explanation": "Explanation..."
          },
          {
            "id": "q2",
            "type": "MULTIPLE",
            "questionText": "Stage 2 multi choice question?",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correctAnswers": ["Option A", "Option B"],
            "explanation": "Explanation..."
          },
          {
            "id": "q3",
            "type": "TRUE_FALSE",
            "questionText": "Stage 2 true or false question.",
            "options": ["True", "False"],
            "correctAnswer": "True",
            "explanation": "Explanation..."
          },
          {
            "id": "q4",
            "type": "FILL_BLANK",
            "questionText": "The protocol used in stage 2 is _______.",
            "correctAnswers": ["protocol", "Protocol"],
            "explanation": "Explanation..."
          },
          {
            "id": "q5",
            "type": "DRAG_DROP",
            "questionText": "Match Stage 2 concepts:",
            "pairs": [
              { "item": "Tool 1", "target": "Role 1", "left": "Tool 1", "right": "Role 1" },
              { "item": "Tool 2", "target": "Role 2", "left": "Tool 2", "right": "Role 2" },
              { "item": "Tool 3", "target": "Role 3", "left": "Tool 3", "right": "Role 3" }
            ],
            "explanation": "Explanation..."
          }
        ]
      }
    },
    {
      "stageOrder": 3,
      "title": "Authentic, specialized title for Stage 3",
      "description": "Thorough, course-specific summary of advanced production mastery, optimization, and specialization.",
      "keyTopics": "Topic 11, Topic 12, Topic 13, Topic 14, Topic 15",
      "youtubeQuery": "${targetCourseName} Stage 3 Title tutorial crash course under 10 minutes",
      "videoSearchKeywords": "${targetCourseName} Stage 3 Title hands-on tutorial",
      "recommendedChannel": "FreeCodeCamp / NetworkChuck / Fireship",
      "youtubeVideoId": "dQw4w9WgXcQ",
      "youtubeTitle": "5-Minute Tutorial on Advanced Stage 3 Systems",
      "quiz": {
        "title": "Stage 3 Knowledge Assessment",
        "questions": [
          {
            "id": "q1",
            "type": "SINGLE",
            "questionText": "Stage 3 single choice question?",
            "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
            "correctAnswer": "Option 1",
            "explanation": "Explanation..."
          },
          {
            "id": "q2",
            "type": "MULTIPLE",
            "questionText": "Stage 3 multi choice question?",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correctAnswers": ["Option A", "Option B"],
            "explanation": "Explanation..."
          },
          {
            "id": "q3",
            "type": "TRUE_FALSE",
            "questionText": "Stage 3 true or false question.",
            "options": ["True", "False"],
            "correctAnswer": "True",
            "explanation": "Explanation..."
          },
          {
            "id": "q4",
            "type": "FILL_BLANK",
            "questionText": "Advanced optimization pattern in stage 3 is _______.",
            "correctAnswers": ["pattern", "Pattern"],
            "explanation": "Explanation..."
          },
          {
            "id": "q5",
            "type": "DRAG_DROP",
            "questionText": "Match Stage 3 components:",
            "pairs": [
              { "item": "Component 1", "target": "Function 1", "left": "Component 1", "right": "Function 1" },
              { "item": "Component 2", "target": "Function 2", "left": "Component 2", "right": "Function 2" },
              { "item": "Component 3", "target": "Function 3", "left": "Component 3", "right": "Function 3" }
            ],
            "explanation": "Explanation..."
          }
        ]
      }
    }
  ]
}
`;

    // 3. Resilient AI call with retry across active models
    let generatedData = null;
    let lastAiError = null;

    try {
      const rawText = await callGeminiWithRetry(prompt, 2, 1200);
      let cleanJsonText = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const jsonMatch = cleanJsonText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        cleanJsonText = jsonMatch[0];
      }

      generatedData = JSON.parse(cleanJsonText);

      if (!generatedData || !Array.isArray(generatedData.stages) || generatedData.stages.length === 0) {
        throw new Error('AI output missing valid stages array.');
      }
    } catch (err) {
      lastAiError = err;
      console.error('[Roadmap API] AI generation failed:', err.message);
    }

    if (!generatedData) {
      console.warn(`[Roadmap API] Gemini response unavailable, using subject-tailored curriculum for "${targetCourseName}"`);
      generatedData = {
        description: `Comprehensive mastery curriculum for ${targetCourseName}.`,
        stages: [
          {
            stageOrder: 1,
            title: `${formattedCourseName} Architecture & Core Foundations`,
            description: `Foundational core concepts, environment setup, and architectural standards for ${targetCourseName}.`,
            keyTopics: `${formattedCourseName} fundamentals, Environment setup, Core principles, Architecture, Defensive patterns`,
            youtubeQuery: `${targetCourseName} Architecture and Core Foundations tutorial crash course under 10 minutes`,
            videoSearchKeywords: `${targetCourseName} fundamentals hands-on tutorial`,
            recommendedChannel: 'FreeCodeCamp / NetworkChuck',
            youtubeVideoId: 'kUMe1FH4CHE',
            youtubeTitle: `${targetCourseName} Fundamentals Tutorial`,
            quiz: generateDefaultQuiz(`${formattedCourseName} Foundations`, targetCourseName, 1)
          },
          {
            stageOrder: 2,
            title: `Hands-on ${formattedSpecialization || formattedCourseName} Implementation`,
            description: `Practical lab exercises, tooling integration, and implementation workflows for ${targetCourseName}.`,
            keyTopics: `Applied workflows, Tooling integration, Real-world scenarios, Code patterns, Performance debugging`,
            youtubeQuery: `${targetCourseName} Hands-on Implementation tutorial crash course under 10 minutes`,
            videoSearchKeywords: `${targetCourseName} implementation hands-on tutorial`,
            recommendedChannel: 'Traversy Media / Fireship',
            youtubeVideoId: 'hdI2bqOjy3c',
            youtubeTitle: `${targetCourseName} Implementation Tutorial`,
            quiz: generateDefaultQuiz(`${formattedSpecialization || formattedCourseName} Implementation`, targetCourseName, 2)
          },
          {
            stageOrder: 3,
            title: `Advanced Systems, Security & Optimization in ${formattedSpecialization || formattedCourseName}`,
            description: `Enterprise-grade optimization, performance scaling, auditing, and defensive standards for ${targetCourseName}.`,
            keyTopics: `Production optimization, Security hardening, Auditing, Defensive architecture, Enterprise deployment`,
            youtubeQuery: `${targetCourseName} Advanced Systems and Optimization tutorial crash course under 10 minutes`,
            videoSearchKeywords: `${targetCourseName} advanced optimization tutorial`,
            recommendedChannel: 'FreeCodeCamp / Fireship',
            youtubeVideoId: 'inWWhr5tnEA',
            youtubeTitle: `${targetCourseName} Advanced Systems Tutorial`,
            quiz: generateDefaultQuiz(`${formattedSpecialization || formattedCourseName} Mastery`, targetCourseName, 3)
          }
        ]
      };
    }

    // 4. Prisma Database Transaction & Persistence Verification
    // Link parent Roadmap and stages atomically with foreign key relations (roadmapId)
    let savedRoadmap;
    try {
      savedRoadmap = await prisma.$transaction(async (tx) => {
        let targetRoadmap;

        if (existingRoadmap && isGenericStaleData) {
          // Delete stale stages and update parent description
          await tx.roadmapStage.deleteMany({ where: { roadmapId: existingRoadmap.id } });
          targetRoadmap = await tx.roadmap.update({
            where: { id: existingRoadmap.id },
            data: {
              description: String(generatedData.description || `Learning path for ${targetCourseName}.`),
              specialization: formattedSpecialization || null,
              parentRoadmapId: parentRoadmap?.id || null
            }
          });
        } else {
          // Create brand new roadmap record
          targetRoadmap = await tx.roadmap.create({
            data: {
              courseName: targetCourseName,
              description: String(generatedData.description || `Learning path for ${targetCourseName}.`),
              specialization: formattedSpecialization || null,
              parentRoadmapId: parentRoadmap?.id || null
            }
          });
        }

        const stagesToCreate = generatedData.stages.map((st, index) => {
          const stageOrder = Number(st.stageOrder) || (index + 1);
          const title = String(st.title || `Stage ${stageOrder}`);
          const description = String(st.description || `Specialized stage ${stageOrder} for ${targetCourseName}`);
          const keyTopics = typeof st.keyTopics === 'string' && st.keyTopics.trim()
            ? st.keyTopics.trim()
            : Array.isArray(st.keyTopics) && st.keyTopics.length > 0
              ? st.keyTopics.join(', ')
              : 'Core subject fundamentals';
          
          const youtubeQuery = String(
            st.youtubeQuery && st.youtubeQuery.trim()
              ? st.youtubeQuery.trim()
              : `${targetCourseName} ${title} tutorial crash course under 10 minutes`
          );
          const videoSearchKeywords = String(
            st.videoSearchKeywords && st.videoSearchKeywords.trim()
              ? st.videoSearchKeywords.trim()
              : `${targetCourseName} ${title} hands-on tutorial`
          );
          const recommendedChannel = String(
            st.recommendedChannel && st.recommendedChannel.trim()
              ? st.recommendedChannel.trim()
              : 'FreeCodeCamp / NetworkChuck / Fireship'
          );

          const youtubeVideoId = sanitizeYoutubeVideoId(st.youtubeVideoId, index);
          const youtubeTitle = String(st.youtubeTitle || `${title} Tutorial`);

          const videoRecommendation = {
            title: `${targetCourseName} Tutorial: ${title}`,
            query: youtubeQuery,
            keywords: videoSearchKeywords,
            channel: recommendedChannel,
            embedUrl: `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(youtubeQuery)}`
          };
          
          let quiz = st.quiz;
          if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
            quiz = generateDefaultQuiz(title, targetCourseName, stageOrder);
          }

          return {
            roadmapId: targetRoadmap.id,
            stageOrder,
            title,
            description,
            keyTopics,
            youtubeQuery,
            videoSearchKeywords,
            recommendedChannel,
            videoRecommendation,
            youtubeVideoId,
            youtubeTitle,
            quiz
          };
        });

        if (stagesToCreate.length > 0) {
          await tx.roadmapStage.createMany({
            data: stagesToCreate
          });
        }

        return await tx.roadmap.findUnique({
          where: { id: targetRoadmap.id },
          include: {
            stages: {
              orderBy: { stageOrder: 'asc' }
            }
          }
        });
      });
    } catch (dbError) {
      if (dbError.code === 'P2002') {
        const concurrentRoadmap = await prisma.roadmap.findFirst({
          where: { courseName: { equals: targetCourseName, mode: 'insensitive' } },
          include: { stages: { orderBy: { stageOrder: 'asc' } } }
        });
        if (concurrentRoadmap) {
          return res.status(200).json({
            success: true,
            roadmap: concurrentRoadmap,
            message: 'Existing roadmap retrieved.'
          });
        }
      }
      throw dbError;
    }

    return res.status(201).json({
      success: true,
      roadmap: savedRoadmap,
      message: `New custom roadmap for ${formattedCourseName} generated and saved successfully!`
    });

  } catch (error) {
    console.error('Detailed Error:', error);
    return res.status(500).json({ 
      success: false, 
      error: 'Failed to generate custom roadmap. Please try again.',
      details: error.message 
    });
  }
});

// POST /generate-onboarding: Fire-and-forget bulk roadmap generation for onboarding courses
router.post('/generate-onboarding', async (req, res) => {
  const { userId, courses } = req.body;

  if (!userId || !Array.isArray(courses) || courses.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'userId and a non-empty courses array are required.'
    });
  }

  // Respond immediately with 202 — generation continues asynchronously
  res.status(202).json({ success: true, message: 'Roadmap generation started' });

  // Fire-and-forget: run generation after response is sent
  (async () => {
    for (const courseName of courses) {
      if (!courseName || !String(courseName).trim()) continue;
      const formattedCourseName = String(courseName).trim();

      try {
        console.log(`[Onboarding Roadmap] Generating roadmap for: ${formattedCourseName} (userId: ${userId})`);

        // Build the same rich prompt used in POST /custom-roadmap
        const prompt = `You are a distinguished university dean, principal architect, and curriculum designer.
Create a deeply authentic, rigorous, and highly subject-specific 3-stage learning curriculum strictly designed for the course: "${formattedCourseName}".

CRITICAL INSTRUCTIONS:
- You MUST design modules specifically and exclusively tailored to "${formattedCourseName}".
- DO NOT use generic template titles like "Foundations of ${formattedCourseName}", "Practical Application", or "Advanced Topics".
- Invent realistic, specialized stage titles (e.g., for "Quantum Physics": "Wave Mechanics, Hilbert Spaces & Operator Theory"; for "Digital Painting": "Form, Anatomy, Dynamic Lighting & Brush Engines"; for "Cybersecurity": "Threat Modeling, Network Telemetry & Cryptographic Primitives").
- For each stage:
  1. Provide an authentic, in-depth description detailing what the student learns.
  2. Provide 5 to 7 specific key topics/tools/principles separated by commas.
  3. Provide a precision-targeted "youtubeQuery" strictly formatted using "${formattedCourseName}" and the stage title: "${formattedCourseName} [Stage Title] tutorial crash course under 10 minutes".
  4. Provide a "videoSearchKeywords" string strictly formatted as: "${formattedCourseName} [Stage Title] hands-on tutorial".
  5. Provide a "recommendedChannel" string (e.g., "FreeCodeCamp / NetworkChuck / Fireship").
  6. Provide an exact 11-character direct YouTube video ID ("youtubeVideoId") for a concise educational tutorial (<10 mins) matching the stage topic.
  7. Provide a descriptive "youtubeTitle" for the video (e.g., "5-Minute Tutorial on [Topic]").
  8. Provide a rich "quiz" object featuring all 5 distinct question types:
     - Question 1: "SINGLE" (single choice radio, has "options" [4 choices], "correctAnswer" [exact matching choice string], and "explanation")
     - Question 2: "MULTIPLE" (multiple choice checkboxes, has "options" [4 choices], "correctAnswers" [array of correct choices], and "explanation")
     - Question 3: "TRUE_FALSE" (true/false, has "options": ["True", "False"], "correctAnswer": "True" or "False", and "explanation")
     - Question 4: "FILL_BLANK" (fill in the blank, has "questionText" containing "_______", "correctAnswers" [array of acceptable strings], and "explanation")
     - Question 5: "DRAG_DROP" (matching, has "pairs" array of 3 objects with { "item": "term", "target": "definition", "left": "term", "right": "definition" }, and "explanation")

Return ONLY a strict JSON object with no markdown wrappers or extraneous commentary, matching this exact structure:
{
  "description": "Comprehensive, authentic course overview explaining why mastering ${formattedCourseName} is vital and its real-world impact.",
  "stages": [
    {
      "stageOrder": 1,
      "title": "Authentic, specialized title for Stage 1",
      "description": "Thorough, course-specific summary of core concepts mastered in stage 1.",
      "keyTopics": "Topic 1, Topic 2, Topic 3, Topic 4, Topic 5",
      "youtubeQuery": "${formattedCourseName} Stage 1 Title tutorial crash course under 10 minutes",
      "videoSearchKeywords": "${formattedCourseName} Stage 1 Title hands-on tutorial",
      "recommendedChannel": "FreeCodeCamp / NetworkChuck / Fireship",
      "youtubeVideoId": "dQw4w9WgXcQ",
      "youtubeTitle": "5-Minute Tutorial on Stage 1 Core Concepts",
      "quiz": {
        "title": "Stage 1 Knowledge Assessment",
        "questions": [
          {
            "id": "q1",
            "type": "SINGLE",
            "questionText": "Subject-specific single choice question?",
            "options": ["Choice A", "Choice B", "Choice C", "Choice D"],
            "correctAnswer": "Choice A",
            "explanation": "Detailed rationale..."
          },
          {
            "id": "q2",
            "type": "MULTIPLE",
            "questionText": "Subject-specific multi-select question?",
            "options": ["Choice 1", "Choice 2", "Choice 3", "Choice 4"],
            "correctAnswers": ["Choice 1", "Choice 3"],
            "explanation": "Detailed rationale..."
          },
          {
            "id": "q3",
            "type": "TRUE_FALSE",
            "questionText": "Subject-specific statement evaluated as True or False.",
            "options": ["True", "False"],
            "correctAnswer": "True",
            "explanation": "Detailed rationale..."
          },
          {
            "id": "q4",
            "type": "FILL_BLANK",
            "questionText": "In ${formattedCourseName}, the standard mechanism used for X is _______.",
            "correctAnswers": ["term", "Term"],
            "explanation": "Detailed rationale..."
          },
          {
            "id": "q5",
            "type": "DRAG_DROP",
            "questionText": "Match each core concept with its operational definition:",
            "pairs": [
              { "item": "Concept A", "target": "Definition A", "left": "Concept A", "right": "Definition A" },
              { "item": "Concept B", "target": "Definition B", "left": "Concept B", "right": "Definition B" },
              { "item": "Concept C", "target": "Definition C", "left": "Concept C", "right": "Definition C" }
            ],
            "explanation": "Detailed rationale..."
          }
        ]
      }
    },
    {
      "stageOrder": 2,
      "title": "Authentic, specialized title for Stage 2",
      "description": "Thorough, course-specific summary of intermediate implementation, methodologies, and workflows.",
      "keyTopics": "Topic 6, Topic 7, Topic 8, Topic 9, Topic 10",
      "youtubeQuery": "${formattedCourseName} Stage 2 Title tutorial crash course under 10 minutes",
      "videoSearchKeywords": "${formattedCourseName} Stage 2 Title hands-on tutorial",
      "recommendedChannel": "FreeCodeCamp / NetworkChuck / Fireship",
      "youtubeVideoId": "dQw4w9WgXcQ",
      "youtubeTitle": "5-Minute Tutorial on Stage 2 Implementation",
      "quiz": {
        "title": "Stage 2 Knowledge Assessment",
        "questions": [
          {
            "id": "q1",
            "type": "SINGLE",
            "questionText": "Stage 2 single choice question?",
            "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
            "correctAnswer": "Option 1",
            "explanation": "Explanation..."
          },
          {
            "id": "q2",
            "type": "MULTIPLE",
            "questionText": "Stage 2 multi choice question?",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correctAnswers": ["Option A", "Option B"],
            "explanation": "Explanation..."
          },
          {
            "id": "q3",
            "type": "TRUE_FALSE",
            "questionText": "Stage 2 true or false question.",
            "options": ["True", "False"],
            "correctAnswer": "True",
            "explanation": "Explanation..."
          },
          {
            "id": "q4",
            "type": "FILL_BLANK",
            "questionText": "The protocol used in stage 2 is _______.",
            "correctAnswers": ["protocol", "Protocol"],
            "explanation": "Explanation..."
          },
          {
            "id": "q5",
            "type": "DRAG_DROP",
            "questionText": "Match Stage 2 concepts:",
            "pairs": [
              { "item": "Tool 1", "target": "Role 1", "left": "Tool 1", "right": "Role 1" },
              { "item": "Tool 2", "target": "Role 2", "left": "Tool 2", "right": "Role 2" },
              { "item": "Tool 3", "target": "Role 3", "left": "Tool 3", "right": "Role 3" }
            ],
            "explanation": "Explanation..."
          }
        ]
      }
    },
    {
      "stageOrder": 3,
      "title": "Authentic, specialized title for Stage 3",
      "description": "Thorough, course-specific summary of advanced production mastery, optimization, and specialization.",
      "keyTopics": "Topic 11, Topic 12, Topic 13, Topic 14, Topic 15",
      "youtubeQuery": "${formattedCourseName} Stage 3 Title tutorial crash course under 10 minutes",
      "videoSearchKeywords": "${formattedCourseName} Stage 3 Title hands-on tutorial",
      "recommendedChannel": "FreeCodeCamp / NetworkChuck / Fireship",
      "youtubeVideoId": "dQw4w9WgXcQ",
      "youtubeTitle": "5-Minute Tutorial on Advanced Stage 3 Systems",
      "quiz": {
        "title": "Stage 3 Knowledge Assessment",
        "questions": [
          {
            "id": "q1",
            "type": "SINGLE",
            "questionText": "Stage 3 single choice question?",
            "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
            "correctAnswer": "Option 1",
            "explanation": "Explanation..."
          },
          {
            "id": "q2",
            "type": "MULTIPLE",
            "questionText": "Stage 3 multi choice question?",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correctAnswers": ["Option A", "Option B"],
            "explanation": "Explanation..."
          },
          {
            "id": "q3",
            "type": "TRUE_FALSE",
            "questionText": "Stage 3 true or false question.",
            "options": ["True", "False"],
            "correctAnswer": "True",
            "explanation": "Explanation..."
          },
          {
            "id": "q4",
            "type": "FILL_BLANK",
            "questionText": "Advanced optimization pattern in stage 3 is _______.",
            "correctAnswers": ["pattern", "Pattern"],
            "explanation": "Explanation..."
          },
          {
            "id": "q5",
            "type": "DRAG_DROP",
            "questionText": "Match Stage 3 components:",
            "pairs": [
              { "item": "Component 1", "target": "Function 1", "left": "Component 1", "right": "Function 1" },
              { "item": "Component 2", "target": "Function 2", "left": "Component 2", "right": "Function 2" },
              { "item": "Component 3", "target": "Function 3", "left": "Component 3", "right": "Function 3" }
            ],
            "explanation": "Explanation..."
          }
        ]
      }
    }
  ]
}
`;

        let generatedData = null;
        try {
          const rawText = await callGeminiWithRetry(prompt, 2, 1200);
          let cleanJsonText = rawText
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          const jsonMatch = cleanJsonText.match(/\{[\s\S]*\}/);
          if (jsonMatch) cleanJsonText = jsonMatch[0];

          generatedData = JSON.parse(cleanJsonText);
        } catch (aiErr) {
          console.warn(`[Onboarding Roadmap] AI call failed for "${formattedCourseName}", using authentic fallback:`, aiErr.message);
        }

        if (!generatedData || !Array.isArray(generatedData.stages) || generatedData.stages.length === 0) {
          generatedData = {
            description: `Curated learning curriculum for ${formattedCourseName}.`,
            stages: [
              {
                stageOrder: 1,
                title: `${formattedCourseName} Architecture & Core Foundations`,
                description: `Foundational core concepts, environment setup, and architectural standards for ${formattedCourseName}.`,
                keyTopics: `${formattedCourseName} fundamentals, Environment setup, Core principles, Architecture`,
                youtubeQuery: `${formattedCourseName} Architecture and Core Foundations tutorial crash course under 10 minutes`,
                videoSearchKeywords: `${formattedCourseName} fundamentals hands-on tutorial`,
                recommendedChannel: 'FreeCodeCamp / NetworkChuck',
                youtubeVideoId: 'kUMe1FH4CHE',
                youtubeTitle: `${formattedCourseName} Fundamentals Tutorial`,
                quiz: generateDefaultQuiz(`${formattedCourseName} Foundations`, formattedCourseName, 1)
              },
              {
                stageOrder: 2,
                title: `Hands-on ${formattedCourseName} Implementation`,
                description: `Practical lab exercises, tooling integration, and implementation workflows for ${formattedCourseName}.`,
                keyTopics: `Applied workflows, Tooling integration, Real-world scenarios, Code patterns`,
                youtubeQuery: `${formattedCourseName} Hands-on Implementation tutorial crash course under 10 minutes`,
                videoSearchKeywords: `${formattedCourseName} implementation hands-on tutorial`,
                recommendedChannel: 'Traversy Media / Fireship',
                youtubeVideoId: 'hdI2bqOjy3c',
                youtubeTitle: `${formattedCourseName} Implementation Tutorial`,
                quiz: generateDefaultQuiz(`${formattedCourseName} Implementation`, formattedCourseName, 2)
              },
              {
                stageOrder: 3,
                title: `Advanced Systems & Optimization in ${formattedCourseName}`,
                description: `Enterprise-grade optimization, performance scaling, auditing, and defensive standards for ${formattedCourseName}.`,
                keyTopics: `Production optimization, Security hardening, Auditing, Defensive architecture`,
                youtubeQuery: `${formattedCourseName} Advanced Systems and Optimization tutorial crash course under 10 minutes`,
                videoSearchKeywords: `${formattedCourseName} advanced optimization tutorial`,
                recommendedChannel: 'FreeCodeCamp / Fireship',
                youtubeVideoId: 'inWWhr5tnEA',
                youtubeTitle: `${formattedCourseName} Advanced Systems Tutorial`,
                quiz: generateDefaultQuiz(`${formattedCourseName} Mastery`, formattedCourseName, 3)
              }
            ]
          };
        }

        // Upsert roadmap and store stages atomically
        await prisma.$transaction(async (tx) => {
          // Upsert the roadmap record by courseName (case-sensitive unique key)
          const upsertedRoadmap = await tx.roadmap.upsert({
            where: { courseName: formattedCourseName },
            update: {
              description: String(generatedData.description || `Learning path for ${formattedCourseName}.`)
            },
            create: {
              courseName: formattedCourseName,
              description: String(generatedData.description || `Learning path for ${formattedCourseName}.`)
            }
          });

          // Delete existing stages so we replace with fresh AI-generated ones
          await tx.roadmapStage.deleteMany({ where: { roadmapId: upsertedRoadmap.id } });

          const stagesToCreate = generatedData.stages.map((st, index) => {
            const stageOrder = Number(st.stageOrder) || (index + 1);
            const title = String(st.title || `Stage ${stageOrder}`);
            const description = String(st.description || `Specialized stage ${stageOrder} for ${formattedCourseName}`);
            const keyTopics = typeof st.keyTopics === 'string' && st.keyTopics.trim()
              ? st.keyTopics.trim()
              : Array.isArray(st.keyTopics) && st.keyTopics.length > 0
                ? st.keyTopics.join(', ')
                : 'Core subject fundamentals';

            const youtubeQuery = String(
              st.youtubeQuery && st.youtubeQuery.trim()
                ? st.youtubeQuery.trim()
                : `${formattedCourseName} ${title} tutorial crash course under 10 minutes`
            );
            const videoSearchKeywords = String(
              st.videoSearchKeywords && st.videoSearchKeywords.trim()
                ? st.videoSearchKeywords.trim()
                : `${formattedCourseName} ${title} hands-on tutorial`
            );
            const recommendedChannel = String(
              st.recommendedChannel && st.recommendedChannel.trim()
                ? st.recommendedChannel.trim()
                : 'FreeCodeCamp / NetworkChuck / Fireship'
            );

            const youtubeVideoId = sanitizeYoutubeVideoId(st.youtubeVideoId, index);
            const youtubeTitle = String(st.youtubeTitle || `${title} Tutorial`);

            const videoRecommendation = {
              title: `${formattedCourseName} Tutorial: ${title}`,
              query: youtubeQuery,
              keywords: videoSearchKeywords,
              channel: recommendedChannel,
              embedUrl: `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(youtubeQuery)}`
            };

            let quiz = st.quiz;
            if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
              quiz = generateDefaultQuiz(title, formattedCourseName, stageOrder);
            }

            return {
              roadmapId: upsertedRoadmap.id,
              stageOrder,
              title,
              description,
              keyTopics,
              youtubeQuery,
              videoSearchKeywords,
              recommendedChannel,
              videoRecommendation,
              youtubeVideoId,
              youtubeTitle,
              quiz
            };
          });

          if (stagesToCreate.length > 0) {
            await tx.roadmapStage.createMany({ data: stagesToCreate });
          }
        });

        console.log(`[Onboarding Roadmap] Successfully generated and saved roadmap for: ${formattedCourseName}`);
      } catch (err) {
        console.error(`[Onboarding Roadmap] Failed for course "${formattedCourseName}":`, err.message);
      }
    }
  })();
});

export default router;
