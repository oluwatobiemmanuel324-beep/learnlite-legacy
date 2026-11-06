import { GoogleGenAI } from '@google/genai';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Supported models with fallback
const AI_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-2.5-flash'];

const LEARN_LITE_SYSTEM_INSTRUCTION =
  'You are LearnLite AI, an encouraging and intelligent AI study companion built into the LearnLite edutainment platform. Always identify yourself as LearnLite AI. Provide concise, clear, and engaging explanations for educational and technical topics.';

async function callAI(prompt, systemInstruction = LEARN_LITE_SYSTEM_INSTRUCTION) {
  let lastError;
  for (const model of AI_MODELS) {
    try {
      const config = {};
      if (systemInstruction) {
        config.systemInstruction = systemInstruction;
      }
      const response = await ai.models.generateContent({ model, contents: prompt, config });
      if (response?.text) return response.text.trim();
    } catch (err) {
      lastError = err;
      console.warn(`[AIMemoryEngine] Model '${model}' failed:`, err.message);
    }
  }

  // Graceful conversational fallback always maintaining LearnLite AI persona
  return `Hello! I am LearnLite AI, your study companion on LearnLite. Regarding your query: always focus on strong architectural foundations, defensive validation, and iterative practice. What specific part would you like to explore next?`;
}

export class AIMemoryEngine {
  /**
   * Fetch the last 5 messages of the conversation thread as context
   */
  static async getShortTermMemory(groupId, limit = 5) {
    if (!groupId) return 'No previous messages in this conversation thread.';
    try {
      const messages = await db.message.findMany({
        where: { groupId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: { sender: { select: { fullName: true } } },
      });
      if (messages.length === 0) return 'No previous messages in this thread.';
      return messages.reverse().map((msg) => `${msg.isBot ? 'LearnLite AI' : (msg.sender?.fullName || 'User')}: ${msg.content}`).join('\n');
    } catch (e) {
      return 'Context thread unavailable.';
    }
  }

  static async getWorkingMemory(groupId) {
    if (!groupId) return 'General Study';
    try {
      const memory = await db.groupMemory.findUnique({ where: { groupId } });
      if (!memory) return 'No previous working context established.';
      return `Active Topic: ${memory.activeTopic || 'General Study'}\nKey Concepts: ${memory.summary || 'None'}`;
    } catch (e) {
      return 'General Study';
    }
  }

  static async getLongTermUserMemory(userId) {
    if (!userId) return 'New student profile.';
    try {
      const profile = await db.userMemoryProfile.findUnique({ where: { userId } });
      if (!profile) return 'New student with no long-term profile history.';
      return `Known Weaknesses: ${profile.weaknessAreas?.join(', ') || 'None'}\nMastered Concepts: ${profile.masteredTopics?.join(', ') || 'None'}`;
    } catch (e) {
      return 'New student profile.';
    }
  }

  /**
   * Generates response incorporating system persona and the last 5 messages of conversation context
   */
  static async generateBotResponse(groupId, userId, promptText, { includeQuiz = false } = {}) {
    const [last5MessagesContext, working, longTerm] = await Promise.all([
      this.getShortTermMemory(groupId, 5),
      this.getWorkingMemory(groupId),
      this.getLongTermUserMemory(userId),
    ]);

    const contextPrompt = `Context of the last 5 messages in this conversation thread:
---
${last5MessagesContext}
---

Current User Message: "${promptText}"

Respond accurately to this educational discussion as LearnLite AI. Keep your answer concise (2-4 clear sentences) unless an in-depth code/technical breakdown is requested.
${includeQuiz ? 'Because the student tagged @learnlite, finish with one short multiple-choice quiz question and clearly identify the correct answer after the options.' : ''}`;

    const botMessage = await callAI(contextPrompt, LEARN_LITE_SYSTEM_INSTRUCTION);

    if (groupId) {
      this.updateWorkingMemory(groupId, promptText, botMessage).catch(() => {});
    }
    return botMessage;
  }

  static async updateWorkingMemory(groupId, userQuery, botReply) {
    if (!groupId) return;
    try {
      const currentMemory = await db.groupMemory.findUnique({ where: { groupId } });
      const updatePrompt = `Summarize the following student-AI exchange in 1-2 sentences to retain as study context:
User: "${userQuery}"
LearnLite AI: "${botReply}"
Previous context: "${currentMemory?.summary || 'None'}"
Return only the updated summary.`;

      const summaryText = await callAI(updatePrompt, 'You are an accurate text summarizer.');

      await db.groupMemory.upsert({
        where: { groupId },
        update: { summary: summaryText, activeTopic: userQuery.slice(0, 60) },
        create: { groupId, summary: summaryText, activeTopic: 'Study Session' },
      });
    } catch (e) {
      // Non-critical background task
    }
  }
}
