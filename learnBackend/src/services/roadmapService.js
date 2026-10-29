import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';

const prisma = new PrismaClient();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Helper function to retry API calls if 503 high demand error occurs
async function generateWithRetry(prompt, retries = 3, delay = 4000) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash', // Updated to stable flash model
        contents: prompt,
      });
      return response;
    } catch (error) {
      if (
        error.message?.includes('503') || 
        error.message?.includes('high demand') || 
        error.message?.includes('UNAVAILABLE')
      ) {
        console.log(`High demand detected (503). Retrying in ${delay / 1000}s (Attempt ${i + 1}/${retries})...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay *= 2; // Exponential backoff
      } else {
        throw error;
      }
    }
  }
  throw new Error('Failed after multiple retries due to high API demand.');
}

// Dynamically generate or fetch roadmap for ANY course name typed by the student
export async function getOrGenerateCourseRoadmap(courseName) {
  const normalizedCourse = courseName.trim();

  // 1. Check if roadmap already exists in database
  let roadmap = await prisma.roadmap.findUnique({
    where: { courseName: normalizedCourse.toUpperCase() },
    include: { stages: true },
  });

  // 2. If it doesn't exist, use Gemini to generate a brand new roadmap structure for it!
  if (!roadmap) {
    console.log(`Generating dynamic roadmap for new course: "${normalizedCourse}" via Gemini...`);

    const prompt = `Act as an expert curriculum designer. 
Create a structured learning roadmap for the course: "${normalizedCourse}".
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
      const cleanJson = rawText.replace(/```json/g).replace(/```/g).trim();
      const parsedRoadmap = JSON.parse(cleanJson);

      // Create the roadmap and its stages in Prisma using the exact schema fields
      roadmap = await prisma.roadmap.create({
        data: {
          courseName: normalizedCourse.toUpperCase(),
          description: parsedRoadmap.description,
          stages: {
            create: parsedRoadmap.stages.map((stage) => ({
              stageOrder: stage.stageOrder,
              title: stage.title,
              keyTopics: stage.keyTopics, // Matches prisma RoadmapStage schema field
              description: stage.description,
            })),
          },
        },
        include: { stages: true },
      });

      console.log(`Successfully created dynamic roadmap for: "${normalizedCourse}"`);
    } catch (err) {
      console.error(`Failed to dynamically generate roadmap for "${normalizedCourse}":`, err);
      
      // Fallback fallback default roadmap if AI fails so the user isn't blocked
      roadmap = await prisma.roadmap.create({
        data: {
          courseName: normalizedCourse.toUpperCase(),
          description: `Custom learning roadmap for ${normalizedCourse}.`,
          stages: {
            create: [
              { stageOrder: 1, title: `Introduction to ${normalizedCourse}`, keyTopics: 'Basics, Core Concepts', description: 'Initial setup and overview.' },
              { stageOrder: 2, title: `Practical ${normalizedCourse}`, keyTopics: 'Application, Workflows', description: 'Practical execution.' },
              { stageOrder: 3, title: `Mastering ${normalizedCourse}`, keyTopics: 'Advanced usage, Optimization', description: 'Advanced strategies.' }
            ]
          }
        },
        include: { stages: true }
      });
    }
  }

  return roadmap;
}