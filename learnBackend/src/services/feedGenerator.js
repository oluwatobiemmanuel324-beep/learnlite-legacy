import cron from 'node-cron';
import { PrismaClient } from '@prisma/client';
import { getOrGenerateCourseRoadmap } from './roadmapService.js';
import { generateMicroFeedPost, fetchEducationalNews } from './contentService.js';
import { runEngagementScoringCron } from './coinService.js';

const prisma = new PrismaClient();

export const initFeedCron = () => {
  // ── Engagement Scoring & Royalty Disbursement (daily at midnight) ──────────
  cron.schedule('0 0 * * *', async () => {
    console.log('💰 [Cron] Running daily engagement scoring & royalty disbursement...');
    try {
      await runEngagementScoringCron();
      console.log('✅ [Cron] Engagement scoring complete.');
    } catch (err) {
      console.error('❌ [Cron] Engagement scoring failed:', err);
    }
  });

  // ── Course Feed Publisher (every 12 hours) ──────────────────────────────────
  cron.schedule('0 */12 * * *', async () => {
    console.log('🌐 [Cron] Running course-wide automated feed publisher...');

    try {
      // 1. Get all unique courses currently selected by registered users
      const activeCourses = await prisma.course.findMany({
        where: { enrollments: { some: { isActive: true } } },
        select: { category: true },
        distinct: ['category'],
      });

      // 2. Ensure System AI Bot account exists
      let systemUser = await prisma.user.findFirst({
        where: { email: 'system-feed@learnlite.app' },
      });

      if (!systemUser) {
        systemUser = await prisma.user.create({
          data: {
            email: 'system-feed@learnlite.app',
            fullName: 'LearnLite Radar',
            role: 'SYSTEM',
          },
        });
      }

      // 3. Generate 1 shared post per active course
      for (const item of activeCourses) {
        const course = item.category.toUpperCase().trim();
        try {

        // Check recent posts for this course to determine the next stage number
        const latestPost = await prisma.post.findFirst({
          where: { category: course, isSystemAi: true },
          orderBy: { createdAt: 'desc' },
        });

        const nextStageNumber = latestPost ? latestPost.stageNumber + 1 : 1;
        
        // Alternate between Roadmap AI Post (70% chance) and Educational News (30% chance)
        const isNewsPost = Math.random() < 0.3;

        let postPayload;

        if (isNewsPost) {
          // Fetch real educational news / industry updates for the field
          postPayload = await fetchEducationalNews(course);
        } else {
          // Fetch cached master roadmap and generate the next stage lesson
          const roadmap = await getOrGenerateCourseRoadmap(course);
          const stage = roadmap.stages.find((s) => s.stageOrder === nextStageNumber) || roadmap.stages[0];

          postPayload = await generateMicroFeedPost(course, stage.title, stage.keyTopics);
          postPayload.stageNumber = stage.stageOrder;
        }

        // Publish to the public course timeline (Visible to ALL users in this course)
        await prisma.post.create({
          data: {
            title: postPayload.title,
            stageNumber: postPayload.stageNumber || 0,
            content: postPayload.content,
            takeaway: postPayload.takeaway || null,
            sourceUrl: postPayload.sourceUrl || null, // Optional link for news posts
            category: course,
            isSystemAi: true,
            userId: systemUser.id,
          },
        });

          console.log(`📡 Published new timeline post for course: ${course}`);
        } catch (courseError) {
          console.error(`❌ Failed to publish automated update for ${course}:`, courseError);
        }
      }
    } catch (error) {
      console.error('❌ Error in course-wide feed cron:', error);
    }
  });
};