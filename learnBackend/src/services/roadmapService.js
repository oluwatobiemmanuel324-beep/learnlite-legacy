import prisma from '../config/db.js';
import { GoogleGenAI } from '@google/genai';
import { searchYouTubeVideos } from './contentService.js';
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const CANDIDATE_MODELS = ['gemini-3.8-flash', 'gemini-1.5-flash'];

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
        questionText: `Which key skills are developed during ${safeStage}?`,
        options: [
          `Conceptual understanding and real-world implementation`,
          `Security-first thinking and defensive principles`,
          `Ignoring syntax errors and production monitoring`,
          `Deleting audit ledgers and database backups`
        ],
        correctAnswers: [
          `Conceptual understanding and real-world implementation`,
          `Security-first thinking and defensive principles`
        ],
        explanation: `Comprehensive mastery requires both conceptual understanding and defensive engineering practices.`
      },
      {
        id: 'q3',
        type: 'TRUE_FALSE',
        questionText: `True or False: Practical lab exercises and code reviews are critical for retaining ${safeStage} knowledge.`,
        options: ['True', 'False'],
        correctAnswer: 'True',
        explanation: `Hands-on practice directly reinforces core concepts and bridges theory with real production workflows.`
      },
      {
        id: 'q4',
        type: 'FILL_BLANK',
        questionText: `In ${safeCourse}, mastering core patterns allows developers to build _______ systems.`,
        correctAnswers: ['scalable', 'resilient', 'secure'],
        explanation: `Core architectural patterns ensure systems are scalable, resilient, and maintainable.`
      },
      {
        id: 'q5',
        type: 'DRAG_DROP',
        questionText: `Match ${safeStage} concepts with their definitions:`,
        pairs: [
          { item: 'Architecture', target: 'Structural design and system boundaries', left: 'Architecture', right: 'Structural design and system boundaries' },
          { item: 'Implementation', target: 'Hands-on practical code execution', left: 'Implementation', right: 'Hands-on practical code execution' },
          { item: 'Optimization', target: 'Refining performance and resource usage', left: 'Optimization', right: 'Refining performance and resource usage' }
        ],
        explanation: `Understanding these three pillars ensures end-to-end engineering excellence.`
      }
    ]
  };
}

// Helper function to retry API calls across candidate models
async function generateWithRetry(prompt, retries = 2, delay = 2000) {
  let lastError;
  for (let i = 0; i < retries; i++) {
    for (const model of CANDIDATE_MODELS) {
      try {
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('AI generation timeout after 6s')), 6000)
        );
        const apiPromise = ai.models.generateContent({
          model,
          contents: prompt,
        });
        const response = await Promise.race([apiPromise, timeoutPromise]);
        if (response?.text) return response;
      } catch (error) {
        lastError = error;
        if (
          error.message?.includes('503') || 
          error.message?.includes('high demand') || 
          error.message?.includes('UNAVAILABLE')
        ) {
          console.log(`High demand detected on '${model}'. Retrying in ${delay / 1000}s...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          delay *= 1.5;
        } else {
          console.warn(`[RoadmapService] Model '${model}' failed:`, error.message);
        }
      }
    }
  }
  throw lastError || new Error('Failed to generate roadmap after candidate retries.');
}

// Dynamically generate or fetch roadmap for ANY course name typed by the student
export async function getOrGenerateCourseRoadmap(courseName, specialization = '') {
  const normalizedCourse = courseName.trim();
  const normalizedSpecialization = specialization.trim();
  const roadmapName = normalizedSpecialization
    ? `${normalizedCourse} - ${normalizedSpecialization}`
    : normalizedCourse;
  const parentRoadmap = normalizedSpecialization
    ? await prisma.roadmap.findUnique({ where: { courseName: normalizedCourse.toUpperCase() }, select: { id: true } })
    : null;

  // 1. Check if roadmap already exists in database
  let roadmap = await prisma.roadmap.findUnique({
    where: { courseName: roadmapName.toUpperCase() },
    include: { stages: true },
  });

  // 2. If it doesn't exist, use Gemini to generate a brand new roadmap structure for it!
  if (!roadmap) {
    console.log(`Generating dynamic roadmap for new course: "${normalizedCourse}" via Gemini...`);

    const prompt = `Act as an expert curriculum designer. 
Create a structured learning roadmap for the course: "${normalizedCourse}"${normalizedSpecialization ? `, specializing in "${normalizedSpecialization}"` : ''}.
Return ONLY a strict JSON object with no markdown wrappers, matching this exact structure:
{
  "description": "A brief, compelling overview of why learning ${normalizedCourse} is valuable.",
  "stages": [
    {
      "stageOrder": 1,
      "title": "Foundations of ${normalizedCourse}",
      "keyTopics": "Core fundamentals, key terminology, and introductory concepts",
      "description": "Foundational principles and setup for ${normalizedCourse}."
    },
    {
      "stageOrder": 2,
      "title": "Intermediate Application & Tooling",
      "keyTopics": "Practical workflows, configuration, tooling, and standard practices",
      "description": "Hands-on configuration, tooling, and workflow integration."
    },
    {
      "stageOrder": 3,
      "title": "Advanced Mastery & Optimization",
      "keyTopics": "Advanced patterns, performance scaling, auditing, and best practices",
      "description": "Enterprise-grade scaling, auditing, and best practices."
    }
  ]
}`;

    try {
      const response = await generateWithRetry(prompt);
      const rawText = response.text.trim();
      let cleanJson = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const match = cleanJson.match(/\{[\s\S]*\}/);
      if (match) cleanJson = match[0];

      const parsedRoadmap = JSON.parse(cleanJson);
      const stages = await Promise.all(parsedRoadmap.stages.map(async (stage, idx) => {
        let video = { query: '', videoId: '', title: '', channelTitle: '' };
        try {
          video = await searchYouTubeVideos({
            courseName: normalizedCourse,
            specialization: normalizedSpecialization,
            stageTitle: stage.title,
            keyTopics: stage.keyTopics,
          });
        } catch (videoError) {
          console.warn(`[Roadmap] YouTube search skipped for "${stage.title}":`, videoError.message);
        }

        const query = video.query || `${normalizedCourse} ${stage.title} tutorial crash course under 10 minutes`;
        const keywords = [normalizedCourse, normalizedSpecialization, stage.title, stage.keyTopics].filter(Boolean).join(', ');
        const channel = video.channelTitle || 'FreeCodeCamp / Fireship';

        return {
          stageOrder: stage.stageOrder || (idx + 1),
          title: stage.title,
          keyTopics: stage.keyTopics,
          description: stage.description,
          youtubeVideoId: video.videoId || 'kUMe1FH4CHE',
          youtubeTitle: video.title || `${stage.title} Tutorial`,
          youtubeQuery: query,
          videoSearchKeywords: keywords,
          recommendedChannel: channel,
          quiz: generateDefaultQuiz(stage.title, normalizedCourse, stage.stageOrder || (idx + 1)),
          videoRecommendation: {
            title: `${normalizedCourse} Tutorial: ${stage.title}`,
            query,
            keywords,
            channel,
            embedUrl: `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(query)}`
          }
        };
      }));

      // Create or upsert the roadmap and its stages in Prisma
      roadmap = await prisma.roadmap.upsert({
        where: { courseName: roadmapName.toUpperCase() },
        update: {
          description: parsedRoadmap.description || `Learning roadmap for ${normalizedCourse}.`,
          specialization: normalizedSpecialization || null,
          parentRoadmapId: parentRoadmap?.id || null,
        },
        create: {
          courseName: roadmapName.toUpperCase(),
          description: parsedRoadmap.description || `Learning roadmap for ${normalizedCourse}.`,
          specialization: normalizedSpecialization || null,
          parentRoadmapId: parentRoadmap?.id || null,
          stages: {
            create: stages,
          },
        },
        include: { stages: true },
      });

      console.log(`Successfully created dynamic roadmap for: "${normalizedCourse}"`);
    } catch (err) {
      console.error(`Failed to dynamically generate roadmap for "${normalizedCourse}":`, err.message);
      
      const fallbackStages = [
        {
          stageOrder: 1,
          title: `Foundations of ${normalizedCourse}`,
          keyTopics: 'Core concepts, Architecture, Environment setup',
          description: `Initial architectural overview and foundational competencies for ${normalizedCourse}.`,
          youtubeVideoId: 'kUMe1FH4CHE',
          youtubeTitle: `${normalizedCourse} Fundamentals Tutorial`,
          youtubeQuery: `${normalizedCourse} Foundations tutorial crash course under 10 minutes`,
          videoSearchKeywords: `${normalizedCourse} fundamentals tutorial`,
          recommendedChannel: 'FreeCodeCamp / NetworkChuck',
          quiz: generateDefaultQuiz(`Foundations of ${normalizedCourse}`, normalizedCourse, 1)
        },
        {
          stageOrder: 2,
          title: `Practical ${normalizedCourse} Implementation`,
          keyTopics: 'Applied workflows, Tooling, Real-world scenarios',
          description: `Hands-on project labs and implementation techniques for ${normalizedCourse}.`,
          youtubeVideoId: 'hdI2bqOjy3c',
          youtubeTitle: `${normalizedCourse} Practical Implementation`,
          youtubeQuery: `${normalizedCourse} Practical Implementation tutorial crash course under 10 minutes`,
          videoSearchKeywords: `${normalizedCourse} hands-on practical lab`,
          recommendedChannel: 'Traversy Media / Fireship',
          quiz: generateDefaultQuiz(`Practical ${normalizedCourse}`, normalizedCourse, 2)
        },
        {
          stageOrder: 3,
          title: `Mastery & Optimization in ${normalizedCourse}`,
          keyTopics: 'Advanced patterns, Security, Auditing, Production scaling',
          description: `Enterprise-grade production scaling, optimization, and auditing in ${normalizedCourse}.`,
          youtubeVideoId: 'inWWhr5tnEA',
          youtubeTitle: `${normalizedCourse} Advanced Mastery Tutorial`,
          youtubeQuery: `${normalizedCourse} Mastery and Optimization tutorial crash course under 10 minutes`,
          videoSearchKeywords: `${normalizedCourse} advanced optimization best practices`,
          recommendedChannel: 'FreeCodeCamp / Fireship',
          quiz: generateDefaultQuiz(`Mastery in ${normalizedCourse}`, normalizedCourse, 3)
        }
      ];

      // Fallback default roadmap if AI fails so the user isn't blocked
      roadmap = await prisma.roadmap.upsert({
        where: { courseName: roadmapName.toUpperCase() },
        update: {
          description: `Comprehensive learning roadmap for ${normalizedCourse}.`,
          specialization: normalizedSpecialization || null,
          parentRoadmapId: parentRoadmap?.id || null,
        },
        create: {
          courseName: roadmapName.toUpperCase(),
          description: `Comprehensive learning roadmap for ${normalizedCourse}.`,
          specialization: normalizedSpecialization || null,
          parentRoadmapId: parentRoadmap?.id || null,
          stages: {
            create: fallbackStages
          }
        },
        include: { stages: true }
      });
    }
  }

  return roadmap;
}