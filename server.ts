import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  createDemoProjectsForUser,
  createSeedData,
  StoreData,
} from './server/seed';
import { sendAchievementEmail } from './server/mailer';
import {
  CRAFTS,
  Craft,
  Feedback,
  FeedbackMark,
  Notification,
  Project,
  ReviewerSuggestion,
  User,
} from './src/types';
import {
  computeReviewerAchievements,
  computeReviewerSummary,
} from './src/utils/reputation';

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const seed = createSeedData();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!parsed.users || !parsed.projects || !parsed.feedback) {
      throw new Error('Malformed store');
    }
    if (!Array.isArray(parsed.notifications)) {
      parsed.notifications = [];
    }
    return parsed;
  } catch {
    const seed = createSeedData();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

function saveStore(data: StoreData) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

const AVATAR_PALETTES = [
  { bg: '#DBEAFE', text: '#1D4ED8' },
  { bg: '#D1FAE5', text: '#047857' },
  { bg: '#EDE9FE', text: '#5B21B6' },
  { bg: '#FFEDD5', text: '#C2410C' },
  { bg: '#FFE4E6', text: '#BE123C' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Ensure initial store exists on boot
  ensureStore();

  // API Routes
  app.get('/api/state', (_req, res) => {
    const store = ensureStore();
    const sortedProjects = [...store.projects].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const sortedFeedback = [...store.feedback].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const sortedNotifications = [...(store.notifications || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({
      users: store.users,
      projects: sortedProjects,
      feedback: sortedFeedback,
      notifications: sortedNotifications,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, email, role, bio, primaryCraft } = req.body as {
      name?: string;
      email?: string;
      role?: string;
      bio?: string;
      primaryCraft?: Craft;
    };

    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Name is required.' });
      return;
    }

    const cleanEmail = (email || '').trim().toLowerCase().slice(0, 120);
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const store = ensureStore();
    const cleanName = name.trim().slice(0, 60);
    const existing = store.users.find(
      (u) => u.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      res.json({ user: existing });
      return;
    }

    const palette = AVATAR_PALETTES[store.users.length % AVATAR_PALETTES.length];
    const craft: Craft = CRAFTS.includes(primaryCraft as Craft)
      ? (primaryCraft as Craft)
      : 'UI/UX';

    const newUser: User = {
      id: `user-${Date.now().toString(36)}`,
      name: cleanName,
      email: cleanEmail || undefined,
      emailNotifications: true,
      unlockedAchievementIds: [],
      role: (role || 'Creator & Reviewer').trim().slice(0, 60),
      bio: (
        bio || 'Sharing finished work and giving thoughtful, actionable critique.'
      )
        .trim()
        .slice(0, 240),
      primaryCraft: craft,
      avatarInitials: getInitials(cleanName),
      avatarBg: palette.bg,
      avatarText: palette.text,
      joinedAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    saveStore(store);
    res.status(201).json({ user: newUser });
  });

  app.patch('/api/users/:id', (req, res) => {
    const { id } = req.params;
    const {
      name,
      email,
      emailNotifications,
      role,
      bio,
      primaryCraft,
      avatarBg,
      avatarText,
    } = req.body as {
      name?: string;
      email?: string;
      emailNotifications?: boolean;
      role?: string;
      bio?: string;
      primaryCraft?: Craft;
      avatarBg?: string;
      avatarText?: string;
    };

    const store = ensureStore();
    const user = store.users.find((u) => u.id === id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (name !== undefined) {
      const trimmed = name.trim();
      if (!trimmed) {
        res.status(400).json({ error: 'Name cannot be empty.' });
        return;
      }
      user.name = trimmed.slice(0, 60);
      user.avatarInitials = getInitials(user.name);
    }
    if (email !== undefined) {
      const cleanEmail = email.trim().toLowerCase().slice(0, 120);
      if (cleanEmail && !isValidEmail(cleanEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      user.email = cleanEmail || undefined;
    }
    if (emailNotifications !== undefined) {
      user.emailNotifications = Boolean(emailNotifications);
    }
    if (role !== undefined) {
      user.role = role.trim().slice(0, 60) || 'Creator & Reviewer';
    }
    if (bio !== undefined) {
      user.bio = bio.trim().slice(0, 240);
    }
    if (primaryCraft && CRAFTS.includes(primaryCraft)) {
      user.primaryCraft = primaryCraft;
    }
    if (avatarBg && avatarText) {
      user.avatarBg = avatarBg;
      user.avatarText = avatarText;
    }

    saveStore(store);
    res.json({ user });
  });

  app.post('/api/projects', (req, res) => {
    const {
      authorId,
      title,
      craft,
      imageUrl,
      liveUrl,
      codeSnippet,
      writingExcerpt,
      description,
      pinnedQuestion,
      taggedReviewerIds,
    } = req.body as {
      authorId?: string;
      title?: string;
      craft?: Craft;
      imageUrl?: string;
      liveUrl?: string;
      codeSnippet?: string;
      writingExcerpt?: string;
      description?: string;
      pinnedQuestion?: string;
      taggedReviewerIds?: string[];
    };

    const store = ensureStore();
    const author = store.users.find((u) => u.id === authorId);
    if (!author) {
      res.status(401).json({ error: 'Please sign in before posting a project.' });
      return;
    }
    const hasWork = Boolean(
      imageUrl?.trim() ||
        liveUrl?.trim() ||
        codeSnippet?.trim() ||
        writingExcerpt?.trim()
    );
    if (!hasWork || !title?.trim() || !pinnedQuestion?.trim()) {
      res.status(400).json({
        error: 'Work, project title, and feedback question are required.',
      });
      return;
    }
    if (!CRAFTS.includes(craft as Craft)) {
      res.status(400).json({ error: 'Invalid craft category.' });
      return;
    }

    const userIdSet = new Set(store.users.map((u) => u.id));
    const validTagged = Array.isArray(taggedReviewerIds)
      ? Array.from(
          new Set(
            taggedReviewerIds.filter(
              (uid) => typeof uid === 'string' && uid !== author.id && userIdSet.has(uid)
            )
          )
        ).slice(0, 5)
      : [];

    const nowIso = new Date().toISOString();
    const newProject: Project = {
      id: `proj-${Date.now().toString(36)}`,
      authorId: author.id,
      title: title.trim().slice(0, 100),
      craft: craft as Craft,
      imageUrl: imageUrl?.trim() || undefined,
      liveUrl: liveUrl?.trim() || undefined,
      codeSnippet: codeSnippet?.trim() ? codeSnippet.trim().slice(0, 4000) : undefined,
      writingExcerpt: writingExcerpt?.trim()
        ? writingExcerpt.trim().slice(0, 4000)
        : undefined,
      description: description?.trim() ? description.trim().slice(0, 1200) : '',
      pinnedQuestion: pinnedQuestion.trim().slice(0, 280),
      taggedReviewerIds: validTagged.length > 0 ? validTagged : undefined,
      createdAt: nowIso,
      updates: [],
    };

    store.projects.unshift(newProject);

    for (const recipientId of validTagged) {
      const notif: Notification = {
        id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        recipientId,
        actorId: author.id,
        type: 'tagged',
        projectId: newProject.id,
        message: `${author.name} tagged you to review “${newProject.title}”.`,
        read: false,
        createdAt: nowIso,
      };
      store.notifications.unshift(notif);
    }

    saveStore(store);
    res.status(201).json({ project: newProject });
  });

  app.patch('/api/projects/:id', (req, res) => {
    const { id } = req.params;
    const { actorId, description } = req.body as {
      actorId?: string;
      description?: string;
    };

    const store = ensureStore();
    const project = store.projects.find((p) => p.id === id);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (project.authorId !== actorId) {
      res.status(403).json({ error: 'Only the project creator can edit this description.' });
      return;
    }
    if (!description || !description.trim()) {
      res.status(400).json({ error: 'Description cannot be empty.' });
      return;
    }

    project.description = description.trim().slice(0, 1200);
    saveStore(store);
    res.json({ project });
  });

  app.post('/api/projects/:id/tag-reviewers', (req, res) => {
    const { id } = req.params;
    const { actorId, reviewerIds } = req.body as {
      actorId?: string;
      reviewerIds?: string[];
    };

    const store = ensureStore();
    const project = store.projects.find((p) => p.id === id);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const actor = store.users.find((u) => u.id === actorId);
    if (!actor || project.authorId !== actor.id) {
      res.status(403).json({ error: 'Only the project creator can tag reviewers.' });
      return;
    }

    const userIdSet = new Set(store.users.map((u) => u.id));
    const nextTagged = Array.isArray(reviewerIds)
      ? Array.from(
          new Set(
            reviewerIds.filter(
              (uid) => typeof uid === 'string' && uid !== actor.id && userIdSet.has(uid)
            )
          )
        ).slice(0, 5)
      : [];

    const prevSet = new Set(project.taggedReviewerIds || []);
    const newlyAdded = nextTagged.filter((uid) => !prevSet.has(uid));

    project.taggedReviewerIds = nextTagged.length > 0 ? nextTagged : undefined;

    const nowIso = new Date().toISOString();
    for (const recipientId of newlyAdded) {
      const notif: Notification = {
        id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        recipientId,
        actorId: actor.id,
        type: 'tagged',
        projectId: project.id,
        message: `${actor.name} tagged you to review “${project.title}”.`,
        read: false,
        createdAt: nowIso,
      };
      store.notifications.unshift(notif);
    }

    saveStore(store);
    res.json({ project });
  });

  app.post('/api/demo/seed-for-user', (req, res) => {
    const { userId } = req.body as { userId?: string };
    const store = ensureStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) {
      res.status(401).json({ error: 'Please sign in first.' });
      return;
    }

    const { projects: demoProjects, feedback: demoFeedback } =
      createDemoProjectsForUser(user, store.users);

    store.projects.unshift(...demoProjects);
    store.feedback.unshift(...demoFeedback);
    saveStore(store);
    res.status(201).json({ projects: demoProjects, feedback: demoFeedback });
  });

  app.post('/api/projects/:id/updates', (req, res) => {
    const { id } = req.params;
    const { authorId, imageUrl, note, linkedFeedbackId } = req.body as {
      authorId?: string;
      imageUrl?: string;
      note?: string;
      linkedFeedbackId?: string;
    };

    const store = ensureStore();
    const project = store.projects.find((p) => p.id === id);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (project.authorId !== authorId) {
      res.status(403).json({ error: 'Only the project creator can post an update.' });
      return;
    }
    if (!note?.trim()) {
      res.status(400).json({ error: 'Update note is required.' });
      return;
    }

    const update = {
      id: `upd-${Date.now().toString(36)}`,
      imageUrl: imageUrl?.trim() || project.imageUrl,
      note: note.trim().slice(0, 600),
      linkedFeedbackId: linkedFeedbackId || undefined,
      createdAt: new Date().toISOString(),
    };

    project.updates = [update, ...(project.updates || [])];
    saveStore(store);
    res.status(201).json({ project });
  });

  app.post('/api/projects/:id/feedback', (req, res) => {
    const { id } = req.params;
    const { reviewerId, body, nextStep, pin, mentionedUserIds } = req.body as {
      reviewerId?: string;
      body?: string;
      nextStep?: string;
      pin?: { x?: number; y?: number };
      mentionedUserIds?: string[];
    };

    const store = ensureStore();
    const project = store.projects.find((p) => p.id === id);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const reviewer = store.users.find((u) => u.id === reviewerId);
    if (!reviewer) {
      res.status(401).json({ error: 'Please sign in to leave feedback.' });
      return;
    }

    const isAuthorComment = reviewer.id === project.authorId;
    const cleanBody = (body || '').trim();
    const cleanNext = isAuthorComment ? '' : (nextStep || '').trim();
    if (!cleanBody && !cleanNext) {
      res
        .status(400)
        .json({
          error: isAuthorComment
            ? 'Write a comment before posting.'
            : 'Write a quick observation before submitting.',
        });
      return;
    }

    const validPin =
      !isAuthorComment &&
      pin &&
      typeof pin.x === 'number' &&
      typeof pin.y === 'number' &&
      !Number.isNaN(pin.x) &&
      !Number.isNaN(pin.y)
        ? {
            x: Math.min(100, Math.max(0, Number(pin.x.toFixed(1)))),
            y: Math.min(100, Math.max(0, Number(pin.y.toFixed(1)))),
          }
        : undefined;

    // Extract @mentions both from explicit mentionedUserIds and @Name tokens in body
    const bodyLower = cleanBody.toLowerCase();
    const detectedMentions = new Set<string>();
    const userMap = new Map(store.users.map((u) => [u.id, u]));
    if (Array.isArray(mentionedUserIds)) {
      for (const uid of mentionedUserIds) {
        if (typeof uid === 'string' && uid !== reviewer.id && userMap.has(uid)) {
          detectedMentions.add(uid);
        }
      }
    }
    for (const u of store.users) {
      if (u.id === reviewer.id) continue;
      if (bodyLower.includes(`@${u.name.toLowerCase()}`)) {
        detectedMentions.add(u.id);
      }
    }
    const finalMentions = Array.from(detectedMentions);
    const nowIso = new Date().toISOString();

    const newFeedback: Feedback = {
      id: `fb-${Date.now().toString(36)}`,
      projectId: project.id,
      reviewerId: reviewer.id,
      craft: project.craft,
      body: cleanBody.slice(0, 1500),
      nextStep: cleanNext ? cleanNext.slice(0, 500) : undefined,
      pin: validPin,
      mentionedUserIds: finalMentions.length > 0 ? finalMentions : undefined,
      mark: null,
      hidden: false,
      reports: [],
      createdAt: nowIso,
    };

    store.feedback.unshift(newFeedback);

    for (const recipientId of finalMentions) {
      const notif: Notification = {
        id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        recipientId,
        actorId: reviewer.id,
        type: 'mention',
        projectId: project.id,
        feedbackId: newFeedback.id,
        message: `${reviewer.name} mentioned you on “${project.title}”.`,
        read: false,
        createdAt: nowIso,
      };
      store.notifications.unshift(notif);
    }

    saveStore(store);
    res.status(201).json({ feedback: newFeedback });
  });

  app.patch('/api/feedback/:id/mark', async (req, res) => {
    const { id } = req.params;
    const { actorId, mark } = req.body as {
      actorId?: string;
      mark?: FeedbackMark | null;
    };

    if (mark !== 'helpful' && mark !== 'improved' && mark !== null) {
      res.status(400).json({ error: 'Mark must be helpful, improved, or null.' });
      return;
    }

    const store = ensureStore();
    const fb = store.feedback.find((f) => f.id === id);
    if (!fb) {
      res.status(404).json({ error: 'Feedback not found.' });
      return;
    }
    const project = store.projects.find((p) => p.id === fb.projectId);
    if (!project || project.authorId !== actorId) {
      res
        .status(403)
        .json({ error: 'Only the project creator can mark feedback.' });
      return;
    }
    if (fb.reviewerId === actorId) {
      res.status(400).json({ error: 'Creators cannot mark their own comments.' });
      return;
    }

    const reviewer = store.users.find((u) => u.id === fb.reviewerId);
    // Capture baseline unlocked achievements before applying the new mark
    let previouslyUnlocked: Set<string> | null = null;
    if (reviewer) {
      if (Array.isArray(reviewer.unlockedAchievementIds)) {
        previouslyUnlocked = new Set(reviewer.unlockedAchievementIds);
      } else {
        const prevSummary = computeReviewerSummary(
          reviewer.id,
          reviewer.primaryCraft,
          store.projects,
          store.feedback
        );
        previouslyUnlocked = new Set(
          computeReviewerAchievements(prevSummary)
            .filter((a) => a.unlocked)
            .map((a) => a.id)
        );
      }
    }

    if (mark === null) {
      fb.mark = null;
      delete fb.markedAt;
    } else {
      fb.mark = mark;
      fb.markedAt = new Date().toISOString();
    }

    const unlockedNow: string[] = [];
    if (mark !== null && reviewer && previouslyUnlocked) {
      const nextSummary = computeReviewerSummary(
        reviewer.id,
        reviewer.primaryCraft,
        store.projects,
        store.feedback
      );
      const nextAchievements = computeReviewerAchievements(nextSummary);
      const newlyUnlocked = nextAchievements.filter(
        (a) => a.unlocked && !previouslyUnlocked.has(a.id)
      );

      if (newlyUnlocked.length > 0) {
        reviewer.unlockedAchievementIds = Array.from(
          new Set([
            ...previouslyUnlocked,
            ...newlyUnlocked.map((a) => a.id),
          ])
        );
        const actor = store.users.find((u) => u.id === actorId);
        const nowIso = new Date().toISOString();

        for (const ach of newlyUnlocked) {
          unlockedNow.push(ach.title);
          const notif: Notification = {
            id: `notif-${Date.now().toString(36)}-${Math.random()
              .toString(36)
              .slice(2, 6)}`,
            recipientId: reviewer.id,
            actorId: project.authorId,
            type: 'achievement',
            projectId: project.id,
            feedbackId: fb.id,
            message: `Achievement unlocked: “${ach.title}” — ${
              actor?.name || 'A creator'
            } marked your review on “${project.title}”.`,
            read: false,
            createdAt: nowIso,
          };
          store.notifications.unshift(notif);

          await sendAchievementEmail({
            recipient: reviewer,
            achievement: ach,
            summary: nextSummary,
            projectTitle: project.title,
          });
        }
      }
    }

    saveStore(store);
    res.json({ feedback: fb, unlockedAchievements: unlockedNow });
  });

  app.patch('/api/feedback/:id/hide', (req, res) => {
    const { id } = req.params;
    const { actorId, hidden } = req.body as {
      actorId?: string;
      hidden?: boolean;
    };

    const store = ensureStore();
    const fb = store.feedback.find((f) => f.id === id);
    if (!fb) {
      res.status(404).json({ error: 'Feedback not found.' });
      return;
    }
    const project = store.projects.find((p) => p.id === fb.projectId);
    if (!project || project.authorId !== actorId) {
      res
        .status(403)
        .json({ error: 'Only the project creator can hide comments.' });
      return;
    }

    fb.hidden = Boolean(hidden);
    saveStore(store);
    res.json({ feedback: fb });
  });

  app.post('/api/feedback/:id/report', (req, res) => {
    const { id } = req.params;
    const { reporterId, reason } = req.body as {
      reporterId?: string;
      reason?: string;
    };

    const store = ensureStore();
    const fb = store.feedback.find((f) => f.id === id);
    if (!fb) {
      res.status(404).json({ error: 'Feedback not found.' });
      return;
    }
    if (!reporterId || !store.users.some((u) => u.id === reporterId)) {
      res.status(401).json({ error: 'Please sign in to report a comment.' });
      return;
    }

    const alreadyReported = fb.reports.some((r) => r.reporterId === reporterId);
    if (!alreadyReported) {
      fb.reports.push({
        reporterId,
        reason: (reason || 'Low-effort or off-topic').trim().slice(0, 200),
        createdAt: new Date().toISOString(),
      });
      saveStore(store);
    }

    res.json({ feedback: fb });
  });

  app.patch('/api/notifications/:id/read', (req, res) => {
    const { id } = req.params;
    const { userId } = req.body as { userId?: string };
    const store = ensureStore();
    const notif = store.notifications.find((n) => n.id === id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    if (!userId || notif.recipientId !== userId) {
      res.status(403).json({ error: 'Not authorized to update this notification.' });
      return;
    }
    notif.read = true;
    saveStore(store);
    res.json({ notification: notif });
  });

  app.post('/api/notifications/read-all', (req, res) => {
    const { userId } = req.body as { userId?: string };
    const store = ensureStore();
    if (!userId || !store.users.some((u) => u.id === userId)) {
      res.status(401).json({ error: 'Please sign in first.' });
      return;
    }
    for (const notif of store.notifications) {
      if (notif.recipientId === userId) {
        notif.read = true;
      }
    }
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/ai/improve-description', async (req, res) => {
    const { title, craft, description, pinnedQuestion } = req.body as {
      title?: string;
      craft?: string;
      description?: string;
      pinnedQuestion?: string;
    };

    const cleanDesc = (description || '').trim();
    if (cleanDesc.length < 8) {
      res.status(400).json({
        error: 'Write a short draft description first so AI has context to improve.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          `Craft: ${craft || 'General'}`,
          `Project Title: ${(title || 'Untitled').trim().slice(0, 120)}`,
          `Feedback Question: ${(pinnedQuestion || 'None yet').trim().slice(0, 280)}`,
          `Draft Description:\n${cleanDesc.slice(0, 1200)}`,
        ].join('\n\n'),
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are a concise, thoughtful editor helping a creator prepare their project context for peer critique. Rewrite the draft description in 2-4 crisp sentences so reviewers immediately understand the audience, goal, and constraints. Never invent metrics, results, or features not mentioned by the creator. Also return exactly 2 short 1-sentence improvement tips explaining what makes the context clearer.',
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
        res.status(502).json({ error: 'Unable to generate description improvements right now.' });
        return;
      }

      res.json({
        improvedDescription: parsed.improvedDescription.trim().slice(0, 1200),
        tips: Array.isArray(parsed.tips) ? parsed.tips.slice(0, 3) : [],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI service error.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/ai/suggest-reviewers', async (req, res) => {
    const { title, craft, description, pinnedQuestion, excludeUserId } = req.body as {
      title?: string;
      craft?: Craft;
      description?: string;
      pinnedQuestion?: string;
      excludeUserId?: string;
    };

    const cleanDesc = (description || '').trim();
    const cleanQuestion = (pinnedQuestion || '').trim();
    if (!cleanDesc && !cleanQuestion) {
      res.status(400).json({
        error: 'Add a description or feedback question so AI can match the best reviewers.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const store = ensureStore();
    const targetCraft: Craft = CRAFTS.includes(craft as Craft) ? (craft as Craft) : 'UI/UX';
    const candidates = store.users.filter((u) => u.id !== excludeUserId);
    if (candidates.length === 0) {
      res.json({ suggestions: [] });
      return;
    }

    const candidateProfiles = candidates.map((u) => {
      const summary = computeReviewerSummary(
        u.id,
        u.primaryCraft,
        store.projects,
        store.feedback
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

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          `Project Craft: ${targetCraft}`,
          `Project Title: ${(title || 'Untitled Project').trim().slice(0, 120)}`,
          `What the creator wants reviewed: ${cleanQuestion.slice(0, 280)}`,
          `Project Description: ${cleanDesc.slice(0, 1200)}`,
          `Available Reviewers JSON:\n${JSON.stringify(candidateProfiles, null, 2)}`,
        ].join('\n\n'),
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Select up to 3 top reviewers from the provided Available Reviewers JSON who are best qualified to answer the creator’s feedback question based on their craft reputation points/level, bio, and role. Only return userId values that appear verbatim in the JSON. Keep each reason to 1 concise, helpful sentence referencing their actual craft strength or experience.',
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

      const seen = new Set<string>();
      const verified: ReviewerSuggestion[] = [];
      for (const item of parsed.suggestions || []) {
        if (!item.userId || seen.has(item.userId)) continue;
        const prof = profileMap.get(item.userId);
        if (!prof) continue;
        seen.add(item.userId);
        verified.push({
          userId: prof.userId,
          reason: (item.reason || `${prof.craftLevel} reviewer in ${targetCraft}.`).trim().slice(0, 180),
          level: prof.craftLevel,
          points: prof.craftPoints > 0 ? prof.craftPoints : prof.totalPoints,
        });
        if (verified.length >= 3) break;
      }

      res.json({ suggestions: verified });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI service error.';
      res.status(502).json({ error: msg });
    }
  });

  // Vite middleware in dev, static serving in prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Show Your Work server running at http://localhost:${PORT}`);
  });
}

startServer();
