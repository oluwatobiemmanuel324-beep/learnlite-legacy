import { GoogleGenAI } from '@google/genai';
import db from '../config/db.js';

let aiClient = null;
if (process.env.GEMINI_API_KEY) {
  try {
    aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  } catch (err) {
    console.error('[AIMemoryEngine] Failed to initialize GoogleGenAI client:', err.message);
  }
}

// Production-verified models available under current API key quota
const AI_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
  'gemini-3.8-flash',
];

const LEARN_LITE_SYSTEM_INSTRUCTION =
  `You are LearnLite AI, a friendly, encouraging, and deeply knowledgeable AI study companion and academic tutor on the LearnLite edutainment platform.
Your mission is to help learners, instructors, and builders master technology, software engineering, cybersecurity, data science, and academic subjects.

Guidelines:
1. Always maintain the LearnLite AI persona.
2. For greetings or casual conversation, respond warmly, naturally, and concisely without canned boilerplates.
3. For academic, conceptual, or technical questions, provide clear, structured, and substantive explanations with core definitions, bullet points, and real-world context where helpful.
4. When conversation history is provided, maintain conversational continuity so follow-up questions understand context.
5. Never output fake apologies or canned disclaimers unless an actual system error has occurred.`;

/**
 * Call the real Google Generative AI API across verified available models.
 * Throws a descriptive error if the API key is missing, unauthorized, or quota-exhausted
 * so the system never returns a silent fake answer.
 */
async function callGenerativeAI(prompt, systemInstruction = LEARN_LITE_SYSTEM_INSTRUCTION) {
  if (!process.env.GEMINI_API_KEY || !aiClient) {
    throw new Error('GEMINI_API_KEY is not configured on the server. Please check server environment settings.');
  }

  let lastError = null;

  for (const model of AI_MODELS) {
    try {
      const config = {};
      if (systemInstruction) {
        config.systemInstruction = systemInstruction;
      }
      const response = await aiClient.models.generateContent({
        model,
        contents: prompt,
        config,
      });

      if (response?.text && response.text.trim().length > 0) {
        return response.text.trim();
      }
    } catch (err) {
      lastError = err;
      const errMsg = err?.message || String(err);
      console.warn(`[AIMemoryEngine] Generative model '${model}' attempt failed:`, errMsg.substring(0, 200));

      // If key is invalid, fail fast
      if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
        throw new Error('Generative AI authorization failed: Invalid API key.');
      }
    }
  }

  // If all models failed, throw descriptive error - NO FAKE CANNED REPLIES
  const failureReason = lastError?.message || 'Unknown upstream provider error';
  throw new Error(`Generative AI provider unavailable: ${failureReason}`);
}

export class AIMemoryEngine {
  /**
   * Fetch recent conversation messages to maintain conversational context
   */
  static async getShortTermMemory(groupId, limit = 6) {
    if (!groupId || groupId === 'direct-tutoring') return [];
    try {
      const messages = await db.message.findMany({
        where: { groupId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: { sender: { select: { fullName: true } } },
      });
      return messages.reverse().map((msg) => ({
        sender: msg.isBot ? 'LearnLite AI' : (msg.sender?.fullName || 'Student'),
        text: msg.content,
      }));
    } catch (e) {
      return [];
    }
  }

  static async getWorkingMemory(groupId) {
    if (!groupId || groupId === 'direct-tutoring') return null;
    try {
      const memory = await db.groupMemory.findUnique({ where: { groupId } });
      if (!memory) return null;
      return `Active Topic: ${memory.activeTopic || 'General Study'}\nKey Concepts: ${memory.summary || 'None'}`;
    } catch (e) {
      return null;
    }
  }

  static async getLongTermUserMemory(userId) {
    if (!userId || userId === 'student') return null;
    try {
      const profile = await db.userMemoryProfile.findUnique({ where: { userId } });
      if (!profile) return null;
      return `Known Weaknesses: ${profile.weaknessAreas?.join(', ') || 'None'}\nMastered Concepts: ${profile.masteredTopics?.join(', ') || 'None'}`;
    } catch (e) {
      return null;
    }
  }

  static async updateWorkingMemory(groupId, userPrompt, botReply) {
    if (!groupId || groupId === 'direct-tutoring') return;
    try {
      // Ensure group exists before upserting group memory
      const groupExists = await db.group.findUnique({ where: { id: groupId } });
      if (!groupExists) return;

      await db.groupMemory.upsert({
        where: { groupId },
        update: {
          activeTopic: userPrompt.slice(0, 50),
          summary: botReply.slice(0, 150),
        },
        create: {
          groupId,
          activeTopic: userPrompt.slice(0, 50),
          summary: botReply.slice(0, 150),
        },
      });
    } catch (e) {
      // Ignore background memory persistence failure
    }
  }

  /**
   * Main entrypoint for generating tutor responses using real AI
   */
  static async generateBotResponse(groupId, userId, promptText, { includeQuiz = false, history = [] } = {}) {
    const cleanText = String(promptText).replace(/@learnlite|@ai/gi, '').trim() || String(promptText).trim();

    // Gather thread context
    let contextMessages = [];
    if (Array.isArray(history) && history.length > 0) {
      contextMessages = history.slice(-6);
    } else {
      contextMessages = await this.getShortTermMemory(groupId, 6);
    }

    const [working, longTerm] = await Promise.all([
      this.getWorkingMemory(groupId),
      this.getLongTermUserMemory(userId),
    ]);

    const formattedHistory = contextMessages
      .map((m) => `${m.sender || 'User'}: ${m.text || m.content || ''}`)
      .join('\n');

    let fullPrompt = '';
    if (formattedHistory) {
      fullPrompt += `Recent Conversation History:\n${formattedHistory}\n\n`;
    }
    if (working) {
      fullPrompt += `Working Study Focus:\n${working}\n\n`;
    }
    if (longTerm) {
      fullPrompt += `Student Profile Details:\n${longTerm}\n\n`;
    }

    fullPrompt += `User Message: "${cleanText}"\n\n`;
    fullPrompt += `Please respond directly to the student as LearnLite AI.`;
    if (includeQuiz) {
      fullPrompt += `\nSince the student tagged @learnlite, conclude with a brief, relevant multiple-choice quiz question with options and the correct answer stated clearly.`;
    }

    // Call the real Generative AI provider
    const botReply = await callGenerativeAI(fullPrompt, LEARN_LITE_SYSTEM_INSTRUCTION);

    if (groupId && groupId !== 'direct-tutoring') {
      this.updateWorkingMemory(groupId, cleanText, botReply).catch(() => {});
    }

    return botReply;
  }
}

export default AIMemoryEngine;
