import dotenv from 'dotenv';
dotenv.config();

import { PrismaClient } from '@prisma/client';
import { getOrGenerateCourseRoadmap } from '../src/services/roadmapService.js';
import { generateMicroFeedPost, fetchEducationalNews } from '../src/services/contentService.js';

const prisma = new PrismaClient();

async function runTest() {
  console.log('🧪 Starting feed test execution...\n');

  try {
    // 1. Target course for testing
    const testCourse = 'CYBERSECURITY';

    // 2. Get or create system bot account (includes dummy password to pass Prisma schema checks)
    let systemUser = await prisma.user.findFirst({
      where: { email: 'system-feed@learnlite.app' },
    });

    if (!systemUser) {
      systemUser = await prisma.user.create({
        data: {
          email: 'system-feed@learnlite.app',
          fullName: 'LearnLite Radar',
          password: 'system_bot_dummy_password_123',
        },
      });
      console.log('👤 Created system bot user: system-feed@learnlite.app');
    }

    // 3. Test Roadmap Service (Generates once or fetches existing cached roadmap)
    console.log(`🗺️ Checking roadmap for ${testCourse}...`);
    const roadmap = await getOrGenerateCourseRoadmap(testCourse);
    console.log(`✅ Roadmap ready (${roadmap.stages.length} stages total).\n`);

    // 4. Test Micro-Feed Generation (Stage 1 lesson)
    const firstStage = roadmap.stages[0];
    console.log(`🤖 Generating micro-feed post for Stage 1: "${firstStage.title}"...`);
    const feedPayload = await generateMicroFeedPost(
      testCourse,
      firstStage.title,
      firstStage.keyTopics
    );

    // 5. Save generated micro-feed post to DB
    const createdPost = await prisma.post.create({
      data: {
        title: `[${firstStage.title}] ${feedPayload.title}`,
        stageNumber: firstStage.stageOrder,
        content: feedPayload.content,
        takeaway: feedPayload.takeaway || null,
        category: testCourse,
        isSystemAi: true,
        authorId: systemUser.id,
      },
    });

    console.log('\n✅ Post successfully generated and saved to DB!');
    console.log('--------------------------------------------------');
    console.log('ID:', createdPost.id);
    console.log('Title:', createdPost.title);
    console.log('Content:\n', createdPost.content);
    console.log('Takeaway:', createdPost.takeaway);
    console.log('--------------------------------------------------\n');

    // 6. Test Educational News Post Generation
    console.log(`📰 Generating test news update post for ${testCourse}...`);
    const newsPayload = await fetchEducationalNews(testCourse);

    const createdNewsPost = await prisma.post.create({
      data: {
        title: newsPayload.title,
        stageNumber: 0,
        content: newsPayload.content,
        takeaway: newsPayload.takeaway || null,
        sourceUrl: newsPayload.sourceUrl || null,
        category: testCourse,
        isSystemAi: true,
        authorId: systemUser.id,
      },
    });

    console.log('✅ News post successfully saved to DB!');
    console.log('Title:', createdNewsPost.title);
  } catch (error) {
    console.error('❌ Test execution failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

runTest();