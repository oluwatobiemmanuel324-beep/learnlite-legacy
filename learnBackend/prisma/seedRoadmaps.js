import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';

const prisma = new PrismaClient();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const getReliableEmbedUrl = (topic = '') => {
  const query = topic.toLowerCase();
  if (query.includes('cyber') || query.includes('security') || query.includes('buffer') || query.includes('threat')) {
    return 'https://www.youtube.com/embed/3Kq1MIfTWCE'; // Cybersecurity masterclass
  } else if (query.includes('react') || query.includes('node') || query.includes('javascript') || query.includes('api')) {
    return 'https://www.youtube.com/embed/Ke90Tje7VS0'; // Web dev masterclass
  }
  return 'https://www.youtube.com/embed/8jOG_pnuThw'; // General tech engineering
};

// Helper function to retry API calls if 503 high demand error occurs
async function generateWithRetry(prompt, retries = 3, delay = 4000) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
      });
      return response;
    } catch (error) {
      if (error.message?.includes('503') || error.message?.includes('high demand') || error.message?.includes('UNAVAILABLE')) {
        console.log(`    ⚠️ High demand detected (503). Retrying in ${delay / 1000}s (Attempt ${i + 1}/${retries})...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay *= 2; // Exponential backoff
      } else {
        throw error;
      }
    }
  }
  throw new Error('Failed after multiple retries due to high API demand.');
}

async function main() {
  console.log('🌱 Starting AI roadmap stage pre-generation and seeding with auto-retry...');

  const roadmaps = await prisma.roadmap.findMany({
    include: { stages: true }
  });

  if (roadmaps.length === 0) {
    console.log('⚠️ No roadmaps found in database. Please create your roadmaps first.');
    return;
  }

  for (const roadmap of roadmaps) {
    console.log(`\n📚 Processing course: ${roadmap.courseName}`);

    for (const stage of roadmap.stages) {
      // Skip if already cached
      if (stage.description && stage.quizQuestions) {
        console.log(`  ⚡ Skipping stage "${stage.title}" (already cached).`);
        continue;
      }

      console.log(`  ✨ Generating AI guide & video for stage: "${stage.title}" via Gemini...`);

      try {
        const prompt = `
          Act as an elite senior technical instructor. 
          Create a comprehensive learning module for the course "${roadmap.courseName}", stage: "${stage.title}".
          
          Return ONLY a strict JSON object with no markdown wrappers, matching this exact structure:
          {
            "comprehensiveGuide": "A deeply detailed, highly professional markdown guide explaining core concepts, practical workflows, and industry best practices for this stage.",
            "videoRecommendation": {
              "title": "Exact title for a masterclass tutorial on ${stage.title}",
              "channel": "Expert Tech Academy",
              "embedUrl": "${getReliableEmbedUrl(stage.title)}"
            },
            "questions": [
              {
                "id": 1,
                "question": "A technical question testing core understanding of ${stage.title}?",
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

        const response = await generateWithRetry(prompt);
        const rawText = response.text.trim();
        const cleanJson = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsedData = JSON.parse(cleanJson);

        await prisma.roadmapStage.update({
          where: { id: stage.id },
          data: {
            description: parsedData.comprehensiveGuide,
            videoRecommendation: parsedData.videoRecommendation,
            quizQuestions: parsedData.questions
          }
        });

        console.log(`  ✅ Successfully cached content for: "${stage.title}"`);
        
        // Generous 3-second buffer between stages to prevent hitting rate limits
        await new Promise((resolve) => setTimeout(resolve, 3000));
      } catch (err) {
        console.error(`  ❌ Failed to generate content for stage "${stage.title}":`, err.message);
      }
    }
  }

  console.log('\n🎉 All roadmap stages successfully pre-generated and cached!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });