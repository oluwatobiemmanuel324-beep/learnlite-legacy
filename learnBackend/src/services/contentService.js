import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function searchYouTubeVideos({ courseName, stageTitle, keyTopics, specialization } = {}) {
  const query = [courseName, specialization, stageTitle, keyTopics, 'tutorial']
    .filter(Boolean)
    .join(' ');
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    return { query, videoId: '', title: '', channelTitle: '' };
  }

  const params = new URLSearchParams({
    part: 'snippet',
    q: query,
    type: 'video',
    maxResults: '1',
    relevanceLanguage: 'en',
    safeSearch: 'strict',
    key: apiKey,
  });
  const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  if (!response.ok) {
    throw new Error(`YouTube search failed with HTTP ${response.status}`);
  }
  const data = await response.json();
  const item = data.items?.[0];
  return {
    query,
    videoId: item?.id?.videoId || '',
    title: item?.snippet?.title || '',
    channelTitle: item?.snippet?.channelTitle || '',
  };
}

export async function generateMicroFeedPost(courseName, stageTitle, keyTopics) {
  const prompt = `
Write a short, engaging daily feed post for students studying "${courseName}".
Topic: ${stageTitle} (${keyTopics})

RULES:
- Max 150 words total.
- Keep it punchy, practical, and conversational.

Return strictly valid JSON:
{
  "title": "Catchy post title",
  "content": "Short markdown text with key explanation or code snippet.",
  "takeaway": "One-line rule to remember."
}
`;

  try {
    for (const model of ['gemini-3.8-flash', 'gemini-3.6-flash']) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        if (response?.text) {
          return JSON.parse(response.text.trim());
        }
      } catch (mErr) {
        // Continue to fallback model
      }
    }
  } catch (err) {
    console.warn(`[Content] Micro feed post generation fallback for ${courseName}:`, err.message);
  }

  return {
    title: `Key Insight: ${stageTitle} in ${courseName}`,
    content: `When working with **${stageTitle}**, always focus on foundational patterns: validate inputs defensively, test edge cases, and ensure clean architecture.\n\n\`\`\`bash\n# Master ${courseName} best practices\nlearnlite verify --module ${encodeURIComponent(stageTitle)}\n\`\`\``,
    takeaway: `Master the fundamentals of ${stageTitle} before building complex abstractions.`
  };
}

export async function fetchEducationalNews(courseName) {
  let sourceHeadline = '';
  let sourceUrl = '';
  try {
    const params = new URLSearchParams({ q: `${courseName} technology education`, hl: 'en-US', gl: 'US', ceid: 'US:en' });
    const response = await fetch(`https://news.google.com/rss/search?${params}`);
    if (response.ok) {
      const rss = await response.text();
      const firstItem = rss.match(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>[\s\S]*?<\/item>/i);
      sourceHeadline = firstItem?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, '').trim() || '';
      sourceUrl = firstItem?.[2]?.trim() || '';
    }
  } catch (error) {
    console.warn(`[Content] News lookup unavailable for "${courseName}":`, error.message);
  }

  const prompt = `
Create a brief, educational industry update for students studying "${courseName}".
Ground the update in this current source headline: "${sourceHeadline || `Recent developments in ${courseName}`}".

Return strictly valid JSON:
{
  "title": "📰 News Headline",
  "content": "Brief 120-word explanation of the industry update, why it matters to students, and what they can learn from it.",
  "takeaway": "Key educational insight from this news event.",
  "sourceUrl": "${sourceUrl}"
}
`;

  try {
    for (const model of ['gemini-3.8-flash', 'gemini-3.6-flash']) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        if (response?.text) {
          const result = JSON.parse(response.text.trim());
          return { ...result, sourceUrl: result.sourceUrl || sourceUrl || null };
        }
      } catch (mErr) {
        // Continue to fallback model
      }
    }
  } catch (err) {
    console.warn(`[Content] News AI generation fallback for ${courseName}:`, err.message);
  }

  return {
    title: `📰 Latest Industry Trend: ${courseName} Innovations`,
    content: `${sourceHeadline || `Modern engineering in ${courseName} is accelerating.`} Understanding these shifts helps students build relevant, production-grade applications that align with current tech standards.`,
    takeaway: `Keep your skill set aligned with emerging industry tooling and defensive architecture.`,
    sourceUrl: sourceUrl || 'https://news.google.com'
  };
}