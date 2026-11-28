import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  createDemoProjectsForUser,
  createSeedData,
  StoreData,
} from './server/seed';
import { CRAFTS, Craft, Feedback, FeedbackMark, Project, User } from './src/types';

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
    res.json({
      users: store.users,
      projects: sortedProjects,
      feedback: sortedFeedback,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, role, bio, primaryCraft } = req.body as {
      name?: string;
      role?: string;
      bio?: string;
      primaryCraft?: Craft;
    };

    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Name is required.' });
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
    const { name, role, bio, primaryCraft, avatarBg, avatarText } = req.body as {
      name?: string;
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
    };

    const store = ensureStore();
    const author = store.users.find((u) => u.id === authorId);
    if (!author) {
      res.status(401).json({ error: 'Please sign in before posting a project.' });
      return;
    }
    if (!title?.trim() || !pinnedQuestion?.trim() || !description?.trim()) {
      res
        .status(400)
        .json({ error: 'Title, context, and a specific question are required.' });
      return;
    }
    if (!CRAFTS.includes(craft as Craft)) {
      res.status(400).json({ error: 'Invalid craft category.' });
      return;
    }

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
      description: description.trim().slice(0, 1200),
      pinnedQuestion: pinnedQuestion.trim().slice(0, 280),
      createdAt: new Date().toISOString(),
      updates: [],
    };

    store.projects.unshift(newProject);
    saveStore(store);
    res.status(201).json({ project: newProject });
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
    const { reviewerId, body, nextStep, pin } = req.body as {
      reviewerId?: string;
      body?: string;
      nextStep?: string;
      pin?: { x?: number; y?: number };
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

    const newFeedback: Feedback = {
      id: `fb-${Date.now().toString(36)}`,
      projectId: project.id,
      reviewerId: reviewer.id,
      craft: project.craft,
      body: cleanBody.slice(0, 1500),
      nextStep: cleanNext ? cleanNext.slice(0, 500) : undefined,
      pin: validPin,
      mark: null,
      hidden: false,
      reports: [],
      createdAt: new Date().toISOString(),
    };

    store.feedback.unshift(newFeedback);
    saveStore(store);
    res.status(201).json({ feedback: newFeedback });
  });

  app.patch('/api/feedback/:id/mark', (req, res) => {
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

    if (mark === null) {
      fb.mark = null;
      delete fb.markedAt;
    } else {
      fb.mark = mark;
      fb.markedAt = new Date().toISOString();
    }
    saveStore(store);
    res.json({ feedback: fb });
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
