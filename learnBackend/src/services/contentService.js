import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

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

  const response = await ai.models.generateContent({
    model: 'gemini-3.6-flash',
    contents: prompt,
    config: { responseMimeType: 'application/json' },
  });

  return JSON.parse(response.text);
}

export async function fetchEducationalNews(courseName) {
  const prompt = `
Provide a brief, real-world educational news update relevant to current trends in "${courseName}".

Return strictly valid JSON:
{
  "title": "📰 News Headline",
  "content": "Brief 120-word explanation of the industry update, why it matters to students, and what they can learn from it.",
  "takeaway": "Key educational insight from this news event.",
  "sourceUrl": "https://news.ycombinator.com"
}
`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.6-flash',
    contents: prompt,
    config: { responseMimeType: 'application/json' },
  });

  return JSON.parse(response.text);
}