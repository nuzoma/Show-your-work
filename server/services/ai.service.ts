import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { CRAFTS, Craft, ReviewerSuggestion } from '../../src/types.js';
import { computeReviewerSummary } from '../../src/utils/reputation.js';
import { db } from '../db/client.js';
import { FeedbackModel } from '../models/feedback.model.js';
import { ProjectModel } from '../models/project.model.js';
import { UserModel } from '../models/user.model.js';
import { HttpError } from '../utils/HttpError.js';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash';

/** The Gemini model to call: GEMINI_MODEL, or the default above. */
function geminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}
const MAX_SUGGESTIONS = 3;

const IMPROVE_DESCRIPTION_INSTRUCTION =
  'You are a concise, thoughtful editor helping a creator prepare their project context for peer critique. Rewrite the draft description in 2-4 crisp sentences so reviewers immediately understand the audience, goal, and constraints. Never invent metrics, results, or features not mentioned by the creator. Also return exactly 2 short 1-sentence improvement tips explaining what makes the context clearer.';

const SUGGEST_REVIEWERS_INSTRUCTION =
  'Select up to 3 top reviewers from the provided Available Reviewers JSON who are best qualified to answer the creator’s feedback question based on their craft reputation points/level, bio, and role. Only return userId values that appear verbatim in the JSON. Keep each reason to 1 concise, helpful sentence referencing their actual craft strength or experience.';

export interface ImproveDescriptionInput {
  title?: string;
  craft?: string;
  description?: string;
  pinnedQuestion?: string;
}

export interface SuggestReviewersInput {
  title?: string;
  craft?: Craft;
  description?: string;
  pinnedQuestion?: string;
  /** Left out of the suggestions: the signed-in user (set by the controller). */
  excludeUserId?: string;
}

/** Returns a Gemini client, or throws 503 when GEMINI_API_KEY is not set. */
function requireGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new HttpError(
      503,
      'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const AI_UNAVAILABLE = 'The AI helper is unavailable right now. Try again shortly.';

/**
 * Runs a Gemini call. Any failure becomes a 502 with a generic message; the
 * real error is logged on the server only.
 */
async function callGemini<T>(label: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HttpError && err.status !== 502) throw err;
    console.error(`[ai] ${label} failed (model ${geminiModel()}):`, err instanceof Error ? err.message : err);
    throw new HttpError(502, AI_UNAVAILABLE);
  }
}

export async function improveDescription(input: ImproveDescriptionInput) {
  const { title, craft, pinnedQuestion } = input;
  const cleanDesc = (input.description || '').trim();
  if (cleanDesc.length < 8) {
    throw new HttpError(
      400,
      'Write a short draft description first so AI has context to improve.'
    );
  }

  const ai = requireGeminiClient();

  return callGemini('improve-description', async () => {
    const response = await ai.models.generateContent({
      model: geminiModel(),
      contents: [
        `Craft: ${craft || 'General'}`,
        `Project Title: ${(title || 'Untitled').trim().slice(0, 120)}`,
        `Feedback Question: ${(pinnedQuestion || 'None yet').trim().slice(0, 280)}`,
        `Draft Description:\n${cleanDesc.slice(0, 1200)}`,
      ].join('\n\n'),
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: IMPROVE_DESCRIPTION_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            improvedDescription: {
              type: Type.STRING,
              description: 'A clearer, tighter version of the creator’s project description.',
            },
            tips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Two concise 1-sentence tips explaining what was improved.',
            },
          },
          required: ['improvedDescription', 'tips'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      improvedDescription?: string;
      tips?: string[];
    };

    if (!parsed.improvedDescription?.trim()) {
      throw new HttpError(502, 'Unable to generate description improvements right now.');
    }

    return {
      improvedDescription: parsed.improvedDescription.trim().slice(0, 1200),
      tips: Array.isArray(parsed.tips) ? parsed.tips.slice(0, 3) : [],
    };
  });
}

/**
 * Asks Gemini to pick the best reviewers for a project from the users'
 * calculated craft reputation. Only ids of real candidates are returned.
 */
export async function suggestReviewers(
  input: SuggestReviewersInput
): Promise<ReviewerSuggestion[]> {
  const { title, craft, excludeUserId } = input;
  const cleanDesc = (input.description || '').trim();
  const cleanQuestion = (input.pinnedQuestion || '').trim();
  if (!cleanDesc && !cleanQuestion) {
    throw new HttpError(
      400,
      'Add a description or feedback question so AI can match the best reviewers.'
    );
  }

  const ai = requireGeminiClient();

  const [users, projects, feedback] = await Promise.all([
    UserModel.all(),
    // Deleted projects included: reputation still counts marks on them.
    ProjectModel.all(db, { includeDeleted: true }),
    FeedbackModel.all(),
  ]);
  const targetCraft: Craft = CRAFTS.includes(craft as Craft) ? (craft as Craft) : 'UI/UX';
  const candidates = users.filter((u) => u.id !== excludeUserId);
  if (candidates.length === 0) {
    return [];
  }

  const candidateProfiles = candidates.map((u) => {
    const summary = computeReviewerSummary(
      u.id,
      u.primaryCraft,
      projects,
      feedback
    );
    const craftRep = summary.byCraft[targetCraft];
    return {
      userId: u.id,
      name: u.name,
      role: u.role,
      primaryCraft: u.primaryCraft,
      bio: u.bio,
      craftLevel: craftRep.level,
      craftPoints: craftRep.points,
      totalPoints: summary.totalPoints,
      improvedWorkMarks: summary.improvedCount,
      helpfulMarks: summary.helpfulCount,
      isFoundingReviewer: summary.isFoundingReviewer,
    };
  });
  const profileMap = new Map(candidateProfiles.map((c) => [c.userId, c]));

  return callGemini('suggest-reviewers', async () => {
    const response = await ai.models.generateContent({
      model: geminiModel(),
      contents: [
        `Project Craft: ${targetCraft}`,
        `Project Title: ${(title || 'Untitled Project').trim().slice(0, 120)}`,
        `What the creator wants reviewed: ${cleanQuestion.slice(0, 280)}`,
        `Project Description: ${cleanDesc.slice(0, 1200)}`,
        `Available Reviewers JSON:\n${JSON.stringify(candidateProfiles, null, 2)}`,
      ].join('\n\n'),
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: SUGGEST_REVIEWERS_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  userId: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['userId', 'reason'],
              },
            },
          },
          required: ['suggestions'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      suggestions?: { userId?: string; reason?: string }[];
    };

    // Keep only ids that belong to real candidates, without duplicates.
    const seen = new Set<string>();
    const verified: ReviewerSuggestion[] = [];
    for (const item of parsed.suggestions || []) {
      if (!item.userId || seen.has(item.userId)) continue;
      const prof = profileMap.get(item.userId);
      if (!prof) continue;
      seen.add(item.userId);
      verified.push({
        userId: prof.userId,
        reason: (item.reason || `${prof.craftLevel} reviewer in ${targetCraft}.`)
          .trim()
          .slice(0, 180),
        level: prof.craftLevel,
        points: prof.craftPoints > 0 ? prof.craftPoints : prof.totalPoints,
      });
      if (verified.length >= MAX_SUGGESTIONS) break;
    }
    return verified;
  });
}
