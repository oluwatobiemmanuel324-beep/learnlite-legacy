import cron from 'node-cron';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const SYSTEM_EMAIL = 'system-news@learnlite.app';
const normalize = (value) => String(value || '').replace(/\s+/g, ' ').trim();
const DEFAULT_COURSE = normalize(process.env.NEWS_DEFAULT_COURSE || 'CYBERSECURITY').toUpperCase();
const EDUCATIONAL_VIDEO_CHANNELS = [
  { id: 'UC8butISFwT-Wl7EV0hUK0BQ', course: 'SOFTWARE ENGINEERING' },
  { id: 'UC29ju8bIPH5as8OGnQzwJyA', course: 'WEB DEVELOPMENT' },
  { id: 'UCsBjURrPoezykLs9EqgamnQ', course: 'SOFTWARE ENGINEERING' },
];

const COURSE_RULES = [
  { course: 'CYBERSECURITY', keywords: ['cybersecurity', 'security', 'vulnerability', 'malware', 'phishing', 'penetration', 'cve', 'ransomware'] },
  { course: 'WEB DEVELOPMENT', keywords: ['javascript', 'typescript', 'react', 'frontend', 'backend', 'web development', 'css', 'html', 'node.js'] },
  { course: 'SOFTWARE ENGINEERING', keywords: ['software engineering', 'programming', 'developer', 'github', 'database', 'testing', 'api', 'open source'] },
  { course: 'DATA SCIENCE', keywords: ['data science', 'machine learning', 'artificial intelligence', 'ai', 'python', 'analytics', 'llm'] },
  { course: 'CLOUD INFRASTRUCTURE', keywords: ['cloud', 'aws', 'azure', 'kubernetes', 'docker', 'devops', 'infrastructure'] },
  { course: 'FOREX', keywords: ['forex', 'currency', 'foreign exchange', 'central bank', 'interest rate', 'exchange rate'] },
];

function categorize(article) {
  const text = `${article.title} ${article.description} ${article.tags || ''}`.toLowerCase();
  const match = COURSE_RULES
    .map((rule) => ({
      ...rule,
      score: rule.keywords.reduce((score, keyword) => score + (text.includes(keyword) ? 1 : 0), 0),
    }))
    .sort((a, b) => b.score - a.score)[0];
  return match?.score > 0 ? match.course : (normalize(article.course || article.fallbackCourse || DEFAULT_COURSE).toUpperCase() || DEFAULT_COURSE);
}

function decodeXml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

function parseVideoFeed(xml, fallbackCourse) {
  return [...String(xml).matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, entry]) => {
    const read = (tag) => decodeXml(entry.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`))?.[1]);
    const sourceUrl = decodeXml(entry.match(/<link[^>]+href="([^"]+)"/)?.[1]);
    const title = normalize(read('media:title') || read('title'));
    return title && sourceUrl ? {
      title,
      description: normalize(read('media:description') || `Educational ${fallbackCourse} lesson from an open video source.`),
      sourceUrl,
      tags: `${fallbackCourse} tutorial education`,
      course: fallbackCourse,
      mediaUrl: sourceUrl,
      mediaType: 'VIDEO',
    } : null;
  }).filter(Boolean);
}

async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response.json();
}

async function collectArticles() {
  const articles = [];
  try {
    const devArticles = await fetchJson('https://dev.to/api/articles?per_page=30');
    articles.push(...devArticles.map((article) => ({
      title: article.title,
      description: article.description,
      sourceUrl: article.url,
      tags: Array.isArray(article.tag_list) ? article.tag_list.join(' ') : '',
    })));
  } catch (error) {
    console.error('[NewsIngestion] Dev.to fetch failed:', error.message);
  }

  try {
    const storyIds = (await fetchJson('https://hacker-news.firebaseio.com/v0/topstories.json')).slice(0, 30);
    const stories = await Promise.all(storyIds.map(async (id) => {
      try {
        const story = await fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
        return story?.url && story.title
          ? { title: story.title, description: story.title, sourceUrl: story.url, tags: '' }
          : null;
      } catch (error) {
        console.warn(`[NewsIngestion] Hacker News story ${id} failed:`, error.message);
        return null;
      }
    }));
    articles.push(...stories.filter(Boolean));
  } catch (error) {
    console.error('[NewsIngestion] Hacker News fetch failed:', error.message);
  }

  await Promise.all(EDUCATIONAL_VIDEO_CHANNELS.map(async ({ id, course }) => {
    try {
      const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
      if (!response.ok) throw new Error(`YouTube RSS returned HTTP ${response.status}`);
      articles.push(...parseVideoFeed(await response.text(), course).slice(0, 10));
    } catch (error) {
      console.error(`[NewsIngestion] Educational video feed ${id} failed:`, error.message);
    }
  }));
  return articles;
}

async function getSystemUser() {
  return prisma.user.upsert({
    where: { email: SYSTEM_EMAIL },
    update: { fullName: '@learnlite' },
    create: { email: SYSTEM_EMAIL, fullName: '@learnlite', role: 'SYSTEM' },
  });
}

export async function syncCourseNews() {
  const articles = await collectArticles();
  const systemUser = await getSystemUser();
  const results = { fetched: articles.length, published: 0, updated: 0, skipped: 0, errors: 0 };

  for (const article of articles) {
    const title = normalize(article.title);
    const sourceUrl = normalize(article.sourceUrl);
    const course = categorize(article);
    let skipReason = '';
    if (!title) skipReason = 'missing title';
    else if (!sourceUrl) skipReason = 'missing source URL';
    if (skipReason) {
      results.skipped += 1;
      console.warn(`[NewsIngestion] Skipped article "${title || '(untitled)'}" due to: ${skipReason}`);
      continue;
    }

    try {
      const existing = await prisma.post.findFirst({ where: { sourceUrl }, select: { id: true } });
      const data = {
        userId: systemUser.id,
        title,
        content: normalize(article.description) || title,
        sourceUrl,
        category: course,
        mediaUrl: article.mediaUrl || sourceUrl,
        mediaType: article.mediaType || 'TEXT',
        isSystemAi: true,
        isAiGenerated: true,
      };

      if (existing) {
        await prisma.post.update({ where: { id: existing.id }, data });
        results.updated += 1;
        console.log(`[NewsIngestion] Updated article "${title}" (${course})`);
      } else {
        await prisma.post.create({ data });
        results.published += 1;
        console.log(`[NewsIngestion] Published article "${title}" (${course})`);
      }
    } catch (error) {
      results.errors += 1;
      console.error(`[NewsIngestion] Skipped article "${title}" due to database persistence error:`, error.message);
    }
  }
  return results;
}

export function initNewsIngestionCron() {
  cron.schedule('*/30 * * * *', async () => {
    try {
      console.log('[NewsIngestion] Scheduled sync complete:', await syncCourseNews());
    } catch (error) {
      console.error('[NewsIngestion] Scheduled sync failed:', error);
    }
  });
}
