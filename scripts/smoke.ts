/**
 * Smoke test: calls every endpoint in server/routes/index.ts against a running
 * server and checks status codes and response keys. The two /api/ai/* endpoints
 * are only checked for their auth rule (they need a Gemini key to do more).
 *
 * Usage: bun run smoke            (BASE_URL defaults to http://localhost:3000)
 *        BASE_URL=https://... bun run smoke
 *
 * It detects whether the server runs with ALLOW_LEGACY_ACTOR_ID on or off:
 *  - both modes: auth endpoints, and the full feature flow with bearer tokens
 *  - legacy on:  also the old flow (name-only register, ids in the body, no token)
 *  - legacy off: writes without a token are refused, register answers 410
 *
 * It creates its own users and projects (names include a run id), so it can run
 * against a server that already has data. It does write to that server's data.
 */

import { upload } from '@vercel/blob/client';
import { createSeedData } from '../server/db/seed';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const RUN_ID = Date.now().toString(36);
const PASSWORD = `smoke-${RUN_ID}-pw`;

type Json = Record<string, any>;
type Mode = 'token' | 'legacy';

/** A test user: token flow users have a token, legacy users don't. */
interface Who {
  id: string;
  name: string;
  token?: string;
}

let passed = 0;
const failures: string[] = [];

function check(label: string, condition: boolean, detail?: string) {
  if (condition) {
    passed += 1;
    console.log(`  ok    ${label}`);
  } else {
    failures.push(detail ? `${label}: ${detail}` : label);
    console.log(`  FAIL  ${label}${detail ? ` (${detail})` : ''}`);
  }
}

function section(title: string) {
  console.log(`\n${title}`);
}

/**
 * Sends a request and checks its status code and the exact set of top-level
 * keys in the JSON response. Returns the parsed body.
 */
async function call(
  label: string,
  method: string,
  path: string,
  opts: { body?: Json; token?: string },
  expectStatus: number,
  expectKeys: string[]
): Promise<Json> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;

  let res: Response;
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch (err) {
    check(`${label}: request`, false, `${method} ${path} failed: ${(err as Error).message}`);
    return {};
  }

  const text = await res.text();
  let json: Json = {};
  try {
    json = JSON.parse(text);
  } catch {
    // keep {} so the key check reports the problem
  }

  const statusOk = res.status === expectStatus;
  const actualKeys = Object.keys(json).sort();
  const wantKeys = [...expectKeys].sort();
  const keysOk = JSON.stringify(actualKeys) === JSON.stringify(wantKeys);

  check(
    `${label} → ${expectStatus} {${wantKeys.join(', ')}}`,
    statusOk && keysOk,
    [
      !statusOk && `got status ${res.status}`,
      !keysOk && `got keys {${actualKeys.join(', ')}}`,
      !statusOk && json.error && `error "${json.error}"`,
    ]
      .filter(Boolean)
      .join('; ') || undefined
  );
  return json;
}

const ERROR = ['error'];
const STATE_KEYS = ['users', 'projects', 'feedback', 'notifications'];
const AUTH_KEYS = ['user', 'token'];

/**
 * How `who` proves who they are: a bearer token in token mode, or their id in
 * the body field `idKey` in legacy mode.
 */
function as(mode: Mode, who: Who, idKey: string, body: Json = {}) {
  return mode === 'token'
    ? { token: who.token, body }
    : { body: { ...body, [idKey]: who.id } };
}

// ------------------------------------------------------------------ auth

async function signupUser(label: string, name: string, email: string): Promise<Who> {
  const res = await call(
    label,
    'POST',
    '/api/auth/signup',
    { body: { name, email, password: PASSWORD, primaryCraft: 'UI/UX' } },
    201,
    AUTH_KEYS
  );
  if (!res.user?.id || !res.token) {
    throw new Error(`Could not sign up ${name}; stopping.`);
  }
  return { id: res.user.id, name, token: res.token };
}

async function authChecks(): Promise<{ creator: Who; reviewer: Who }> {
  section('Auth: sign up, log in, me, log out');
  const creatorEmail = `creator-${RUN_ID}@smoke.test`;
  const creatorName = `Smoke Creator ${RUN_ID}`;

  await call(
    'sign up without a password',
    'POST',
    '/api/auth/signup',
    { body: { name: 'No Password', email: `nopw-${RUN_ID}@smoke.test` } },
    400,
    ERROR
  );
  await call(
    'sign up with a short password',
    'POST',
    '/api/auth/signup',
    { body: { name: 'Short', email: `short-${RUN_ID}@smoke.test`, password: 'short' } },
    400,
    ERROR
  );

  const creator = await signupUser('sign up creator', creatorName, creatorEmail);
  const reviewer = await signupUser(
    'sign up reviewer',
    `Smoke Reviewer ${RUN_ID}`,
    `reviewer-${RUN_ID}@smoke.test`
  );

  await call(
    'sign up with a taken email',
    'POST',
    '/api/auth/signup',
    { body: { name: 'Dup', email: creatorEmail.toUpperCase(), password: PASSWORD } },
    409,
    ERROR
  );

  const login = await call(
    'log in',
    'POST',
    '/api/auth/login',
    { body: { email: creatorEmail, password: PASSWORD } },
    200,
    AUTH_KEYS
  );
  check('login returns the same user', login.user?.id === creator.id);
  check('login returns a new token', Boolean(login.token) && login.token !== creator.token);

  const wrong = await call(
    'log in with a wrong password',
    'POST',
    '/api/auth/login',
    { body: { email: creatorEmail, password: 'wrong-password' } },
    401,
    ERROR
  );
  const unknown = await call(
    'log in with an unknown email',
    'POST',
    '/api/auth/login',
    { body: { email: `nobody-${RUN_ID}@smoke.test`, password: PASSWORD } },
    401,
    ERROR
  );
  check('wrong password and unknown email give the same message', wrong.error === unknown.error);

  const me = await call('me', 'GET', '/api/auth/me', { token: creator.token }, 200, ['user']);
  check('me is the signed-in user', me.user?.id === creator.id);
  check('me includes the user’s own email', me.user?.email === creatorEmail);
  await call('me without a token', 'GET', '/api/auth/me', {}, 401, ERROR);
  await call('me with an unknown token', 'GET', '/api/auth/me', { token: 'not-a-real-token' }, 401, ERROR);

  await call('log out', 'POST', '/api/auth/logout', { token: login.token }, 200, ['ok']);
  await call('me after log out', 'GET', '/api/auth/me', { token: login.token }, 401, ERROR);
  await call('log out without a token', 'POST', '/api/auth/logout', {}, 401, ERROR);
  await call('original session still works', 'GET', '/api/auth/me', { token: creator.token }, 200, ['user']);

  await passwordResetChecks(creatorEmail, creator);
  return { creator, reviewer };
}

/**
 * Forgot / reset password, as far as HTTP can see it: the reset token only
 * travels by email. Note: with SMTP configured on the server, the known-email
 * request sends a real email to an @smoke.test address (it will bounce).
 */
async function passwordResetChecks(creatorEmail: string, creator: Who) {
  section('Auth: forgot and reset password');
  const RESET_KEYS = ['ok', 'message'];

  const known = await call(
    'forgot password for an account',
    'POST',
    '/api/auth/forgot-password',
    { body: { email: creatorEmail } },
    200,
    RESET_KEYS
  );
  const unknown = await call(
    'forgot password for an unknown email',
    'POST',
    '/api/auth/forgot-password',
    { body: { email: `nobody-${RUN_ID}@smoke.test` } },
    200,
    RESET_KEYS
  );
  check('known and unknown emails get the same answer', known.message === unknown.message);
  check('the answer does not echo the email', !JSON.stringify(known).includes(creatorEmail));

  // Past the hourly limit (3) the answer is still the same; only the email stops.
  let sameAfterLimit = true;
  for (let i = 0; i < 3; i++) {
    const again = await call(
      `forgot password again (${i + 2} of 4)`,
      'POST',
      '/api/auth/forgot-password',
      { body: { email: creatorEmail.toUpperCase() } },
      200,
      RESET_KEYS
    );
    sameAfterLimit &&= again.message === known.message;
  }
  check('the rate limit is not visible in the answer', sameAfterLimit);

  await call('forgot password without an email', 'POST', '/api/auth/forgot-password', { body: {} }, 400, ERROR);
  await call(
    'forgot password with an invalid email',
    'POST',
    '/api/auth/forgot-password',
    { body: { email: 'not-an-email' } },
    400,
    ERROR
  );
  await call(
    'asking for a reset does not log anyone out',
    'GET',
    '/api/auth/me',
    { token: creator.token },
    200,
    ['user']
  );

  await call(
    'reset with an unknown token',
    'POST',
    '/api/auth/reset-password',
    { body: { token: 'not-a-real-token', password: 'a-long-new-password' } },
    400,
    ERROR
  );
  await call(
    'reset without a token',
    'POST',
    '/api/auth/reset-password',
    { body: { password: 'a-long-new-password' } },
    400,
    ERROR
  );
  await call(
    'reset with a short password',
    'POST',
    '/api/auth/reset-password',
    { body: { token: 'not-a-real-token', password: 'short' } },
    400,
    ERROR
  );
  await call(
    'old password still works after failed resets',
    'POST',
    '/api/auth/login',
    { body: { email: creatorEmail, password: PASSWORD } },
    200,
    AUTH_KEYS
  );
}

// ------------------------------------------------------------------ feature flow

/**
 * The full create → feedback → mark → notifications flow, run either with
 * bearer tokens or (legacy) with ids in the body.
 */
async function featureFlow(mode: Mode, creator: Who, reviewer: Who) {
  const tag = mode === 'token' ? '[token]' : '[legacy]';

  section(`${tag} Users`);
  const { user: updatedUser } = await call(
    'update own profile',
    'PATCH',
    `/api/users/${creator.id}`,
    { token: mode === 'token' ? creator.token : undefined, body: { bio: 'Smoke-test bio' } },
    200,
    ['user']
  );
  check('profile bio updated', updatedUser?.bio === 'Smoke-test bio');
  if (mode === 'token') {
    await call(
      'update someone else’s profile',
      'PATCH',
      `/api/users/${reviewer.id}`,
      { token: creator.token, body: { bio: 'hijacked' } },
      403,
      ERROR
    );
  } else {
    await call('update unknown user', 'PATCH', '/api/users/user-does-not-exist', { body: { bio: 'x' } }, 404, ERROR);
  }

  section(`${tag} Projects`);
  await call(
    'create project without a title',
    'POST',
    '/api/projects',
    as(mode, creator, 'authorId', {
      craft: 'UI/UX',
      description: 'Smoke description',
      pinnedQuestion: 'Is this clear?',
    }),
    400,
    ERROR
  );

  const projectBody = {
    title: `Smoke Project ${mode} ${RUN_ID}`,
    craft: 'UI/UX',
    description: 'A project created by the smoke test.',
    pinnedQuestion: 'Is the hierarchy clear?',
    liveUrl: 'https://example.com',
  };
  const { project } = await call(
    'create project',
    'POST',
    '/api/projects',
    mode === 'token'
      ? // A body authorId must be ignored when a token is sent.
        { token: creator.token, body: { ...projectBody, authorId: reviewer.id } }
      : as(mode, creator, 'authorId', projectBody),
    201,
    ['project']
  );
  if (!project?.id) {
    throw new Error(`${tag} Could not create the smoke-test project; stopping.`);
  }
  check('project author is the acting user', project.authorId === creator.id);

  const { project: edited } = await call(
    'edit project description',
    'PATCH',
    `/api/projects/${project.id}`,
    as(mode, creator, 'actorId', { description: 'Edited by the smoke test.' }),
    200,
    ['project']
  );
  check('description updated', edited?.description === 'Edited by the smoke test.');
  await call(
    'edit unknown project',
    'PATCH',
    '/api/projects/proj-does-not-exist',
    as(mode, creator, 'actorId', { description: 'x' }),
    404,
    ERROR
  );

  const { project: tagged } = await call(
    'tag reviewers',
    'POST',
    `/api/projects/${project.id}/tag-reviewers`,
    as(mode, creator, 'actorId', { reviewerIds: [reviewer.id] }),
    200,
    ['project']
  );
  check(
    'reviewer is tagged',
    Array.isArray(tagged?.taggedReviewerIds) && tagged.taggedReviewerIds.includes(reviewer.id)
  );

  const { project: withUpdate } = await call(
    'post project update',
    'POST',
    `/api/projects/${project.id}/updates`,
    as(mode, creator, 'authorId', { note: 'Tightened spacing after feedback.' }),
    201,
    ['project']
  );
  check('update added', withUpdate?.updates?.length === 1);

  section(`${tag} Feedback`);
  await call(
    'feedback on unknown project',
    'POST',
    '/api/projects/proj-does-not-exist/feedback',
    as(mode, reviewer, 'reviewerId', { body: 'x' }),
    404,
    ERROR
  );

  const { feedback: fb } = await call(
    'reviewer leaves feedback',
    'POST',
    `/api/projects/${project.id}/feedback`,
    as(mode, reviewer, 'reviewerId', {
      body: `Clear layout. cc @${creator.name}`,
      nextStep: 'Increase contrast on the primary button.',
      pin: { x: 40, y: 60 },
    }),
    201,
    ['feedback']
  );
  if (!fb?.id) {
    throw new Error(`${tag} Could not create smoke-test feedback; stopping.`);
  }
  check('feedback starts unmarked', fb.mark === null);
  check('feedback reviewer is the acting user', fb.reviewerId === reviewer.id);

  const { feedback: ownComment } = await call(
    'creator comments on own project',
    'POST',
    `/api/projects/${project.id}/feedback`,
    as(mode, creator, 'reviewerId', { body: `Thanks for the review, @${reviewer.name}!` }),
    201,
    ['feedback']
  );

  await call(
    'creator marks own comment',
    'PATCH',
    `/api/feedback/${ownComment?.id}/mark`,
    as(mode, creator, 'actorId', { mark: 'helpful' }),
    400,
    ERROR
  );
  await call(
    'non-creator marks feedback',
    'PATCH',
    `/api/feedback/${fb.id}/mark`,
    mode === 'token'
      ? // Marking someone else's project, even naming the creator in the body.
        { token: reviewer.token, body: { mark: 'helpful', actorId: creator.id } }
      : as(mode, reviewer, 'actorId', { mark: 'helpful' }),
    403,
    ERROR
  );

  const MARK_KEYS = ['feedback', 'unlockedAchievements'];
  for (const mark of ['helpful', 'improved', null] as const) {
    const res = await call(
      `mark feedback ${mark}`,
      'PATCH',
      `/api/feedback/${fb.id}/mark`,
      as(mode, creator, 'actorId', { mark }),
      200,
      MARK_KEYS
    );
    check(`mark is now ${mark}`, res.feedback?.mark === mark);
    check(`unlockedAchievements is an array (${mark})`, Array.isArray(res.unlockedAchievements));
  }

  const { feedback: hiddenFb } = await call(
    'hide feedback',
    'PATCH',
    `/api/feedback/${fb.id}/hide`,
    as(mode, creator, 'actorId', { hidden: true }),
    200,
    ['feedback']
  );
  check('feedback is hidden', hiddenFb?.hidden === true);

  const { feedback: reported1 } = await call(
    'report feedback',
    'POST',
    `/api/feedback/${fb.id}/report`,
    as(mode, creator, 'reporterId', { reason: 'Smoke-test report' }),
    200,
    ['feedback']
  );
  const { feedback: reported2 } = await call(
    'report feedback again',
    'POST',
    `/api/feedback/${fb.id}/report`,
    as(mode, creator, 'reporterId', { reason: 'Second report' }),
    200,
    ['feedback']
  );
  check('first report recorded', reported1?.reports?.length === 1);
  check('second report ignored', reported2?.reports?.length === 1);

  section(`${tag} Notifications`);
  // In token mode each user only sees their own notifications in the state.
  const reviewerState = await call(
    'GET /api/state as reviewer',
    'GET',
    '/api/state',
    { token: mode === 'token' ? reviewer.token : undefined },
    200,
    STATE_KEYS
  );
  const creatorState = await call(
    'GET /api/state as creator',
    'GET',
    '/api/state',
    { token: mode === 'token' ? creator.token : undefined },
    200,
    STATE_KEYS
  );
  const reviewerNotifs = (reviewerState.notifications || []).filter(
    (n: Json) => n.recipientId === reviewer.id
  );
  const creatorNotifs = (creatorState.notifications || []).filter(
    (n: Json) => n.recipientId === creator.id
  );
  check(
    'reviewer got a tagged notification',
    reviewerNotifs.some((n: Json) => n.type === 'tagged' && n.projectId === project.id)
  );
  check(
    'mentioned creator gets no separate mention notification',
    !creatorNotifs.some((n: Json) => n.type === 'mention' && n.feedbackId === fb.id)
  );
  check(
    'reviewer mentioned in the creator’s reply got a mention notification',
    reviewerNotifs.some((n: Json) => n.type === 'mention' && n.feedbackId === ownComment?.id)
  );
  check(
    'creator got a feedback_received notification',
    creatorNotifs.some(
      (n: Json) =>
        n.type === 'feedback_received' && n.feedbackId === fb.id && n.actorId === reviewer.id
    )
  );
  check(
    'no feedback_received for the creator’s own comment',
    !creatorNotifs.some((n: Json) => n.type === 'feedback_received' && n.feedbackId === ownComment?.id)
  );
  const markedNotifs = reviewerNotifs.filter(
    (n: Json) => n.type === 'feedback_marked' && n.feedbackId === fb.id
  );
  check(
    'reviewer got one feedback_marked per mark (none for clearing)',
    markedNotifs.length === 2,
    `got ${markedNotifs.length}`
  );
  check(
    'feedback_marked messages name the mark',
    markedNotifs.some((n: Json) => n.message.endsWith(': Was helpful')) &&
      markedNotifs.some((n: Json) => n.message.endsWith(': Improved my work'))
  );
  check(
    'no feedback_marked sent to the creator',
    !creatorNotifs.some((n: Json) => n.type === 'feedback_marked')
  );

  const first = reviewerNotifs[0];
  if (first) {
    const { notification } = await call(
      'read one notification',
      'PATCH',
      `/api/notifications/${first.id}/read`,
      as(mode, reviewer, 'userId'),
      200,
      ['notification']
    );
    check('notification marked read', notification?.read === true);
    await call(
      'read someone else’s notification',
      'PATCH',
      `/api/notifications/${first.id}/read`,
      as(mode, creator, 'userId'),
      403,
      ERROR
    );
  } else {
    check('read one notification', false, 'reviewer has no notification to read');
  }

  const readAll = await call(
    'read all notifications',
    'POST',
    '/api/notifications/read-all',
    as(mode, creator, 'userId'),
    200,
    ['ok']
  );
  check('read-all returns ok: true', readAll.ok === true);
  const afterReadAll = await call(
    'GET /api/state after read-all',
    'GET',
    '/api/state',
    { token: mode === 'token' ? creator.token : undefined },
    200,
    STATE_KEYS
  );
  check(
    'all creator notifications are read',
    (afterReadAll.notifications || [])
      .filter((n: Json) => n.recipientId === creator.id)
      .every((n: Json) => n.read === true)
  );

  section(`${tag} Delete project`);
  // What the reviewer can see; in legacy mode /api/state has everything.
  const stateFor = (who: Who) => (mode === 'token' ? { token: who.token } : {});
  const reviewerPoints = (state: Json) =>
    (state.feedback || [])
      .filter((f: Json) => f.reviewerId === reviewer.id && !f.hidden)
      .reduce((sum: number, f: Json) => sum + (f.mark === 'improved' ? 2 : f.mark === 'helpful' ? 1 : 0), 0);

  const { project: doomed } = await call(
    'create a project to delete',
    'POST',
    '/api/projects',
    as(mode, creator, 'authorId', {
      title: `Smoke Delete ${RUN_ID}`,
      craft: 'UI/UX',
      description: 'To be deleted',
      pinnedQuestion: 'q',
    }),
    201,
    ['project']
  );
  const { feedback: doomedFb } = await call(
    'review the project to delete',
    'POST',
    `/api/projects/${doomed?.id}/feedback`,
    as(mode, reviewer, 'reviewerId', { body: 'Review that earns points', nextStep: 'Keep going' }),
    201,
    ['feedback']
  );
  await call(
    'mark that review improved',
    'PATCH',
    `/api/feedback/${doomedFb?.id}/mark`,
    as(mode, creator, 'actorId', { mark: 'improved' }),
    200,
    ['feedback', 'unlockedAchievements']
  );
  const beforeDelete = await call('state before delete', 'GET', '/api/state', stateFor(creator), 200, STATE_KEYS);
  const doomedNotif = (beforeDelete.notifications || []).find(
    (n: Json) => n.recipientId === creator.id && n.projectId === doomed?.id
  );
  check('creator has a notification about the project', Boolean(doomedNotif));
  const reviewerState0 = await call('reviewer state before delete', 'GET', '/api/state', stateFor(reviewer), 200, STATE_KEYS);
  const pointsBefore = reviewerPoints(reviewerState0);

  await call(
    'delete someone else’s project',
    'DELETE',
    `/api/projects/${doomed?.id}`,
    as(mode, reviewer, 'actorId'),
    403,
    ERROR
  );
  await call('delete the project', 'DELETE', `/api/projects/${doomed?.id}`, as(mode, creator, 'actorId'), 200, ['ok']);
  await call('delete it again', 'DELETE', `/api/projects/${doomed?.id}`, as(mode, creator, 'actorId'), 404, ERROR);
  await call('delete an unknown project', 'DELETE', '/api/projects/proj-does-not-exist', as(mode, creator, 'actorId'), 404, ERROR);

  await call(
    'feedback on a deleted project',
    'POST',
    `/api/projects/${doomed?.id}/feedback`,
    as(mode, reviewer, 'reviewerId', { body: 'too late' }),
    404,
    ERROR
  );
  await call(
    'update on a deleted project',
    'POST',
    `/api/projects/${doomed?.id}/updates`,
    as(mode, creator, 'authorId', { note: 'too late' }),
    404,
    ERROR
  );
  await call(
    'edit a deleted project',
    'PATCH',
    `/api/projects/${doomed?.id}`,
    as(mode, creator, 'actorId', { description: 'too late' }),
    404,
    ERROR
  );
  await call(
    'mark feedback on a deleted project',
    'PATCH',
    `/api/feedback/${doomedFb?.id}/mark`,
    as(mode, creator, 'actorId', { mark: 'helpful' }),
    404,
    ERROR
  );
  await call(
    'hide feedback on a deleted project',
    'PATCH',
    `/api/feedback/${doomedFb?.id}/hide`,
    as(mode, creator, 'actorId', { hidden: true }),
    404,
    ERROR
  );
  await call(
    'report feedback on a deleted project',
    'POST',
    `/api/feedback/${doomedFb?.id}/report`,
    as(mode, creator, 'reporterId', { reason: 'x' }),
    404,
    ERROR
  );
  await call(
    'read a notification about a deleted project',
    'PATCH',
    `/api/notifications/${doomedNotif?.id}/read`,
    as(mode, creator, 'userId'),
    404,
    ERROR
  );

  const afterDelete = await call('state after delete', 'GET', '/api/state', stateFor(creator), 200, STATE_KEYS);
  check(
    'deleted project is gone from state, even for its creator',
    !(afterDelete.projects || []).some((p: Json) => p.id === doomed?.id)
  );
  check(
    'notifications about it are gone',
    !(afterDelete.notifications || []).some((n: Json) => n.projectId === doomed?.id)
  );
  const kept = (afterDelete.feedback || []).find((f: Json) => f.id === doomedFb?.id);
  check(
    'its feedback stays, flagged and stripped',
    kept?.projectDeleted === true &&
      kept?.body === '' &&
      kept?.nextStep === undefined &&
      kept?.mark === 'improved' &&
      kept?.projectAuthorId === creator.id &&
      Array.isArray(kept?.reports) &&
      kept.reports.length === 0,
    JSON.stringify(kept)
  );
  if (mode === 'token') {
    const { notifications: listed } = await call(
      'GET /api/notifications after delete',
      'GET',
      '/api/notifications',
      { token: creator.token },
      200,
      ['notifications']
    );
    check(
      'GET /api/notifications leaves it out too',
      !(listed || []).some((n: Json) => n.projectId === doomed?.id)
    );
  }
  const reviewerState1 = await call('reviewer state after delete', 'GET', '/api/state', stateFor(reviewer), 200, STATE_KEYS);
  check(
    'reviewer keeps their points',
    reviewerPoints(reviewerState1) === pointsBefore,
    `${pointsBefore} → ${reviewerPoints(reviewerState1)}`
  );
}

// ------------------------------------------------------------------ privacy

async function privacyChecks(creator: Who, reviewer: Who, legacy: boolean) {
  section('Privacy');
  const signedIn = await call(
    'GET /api/state with a token',
    'GET',
    '/api/state',
    { token: creator.token },
    200,
    STATE_KEYS
  );
  const me = (signedIn.users || []).find((u: Json) => u.id === creator.id);
  const others = (signedIn.users || []).filter((u: Json) => u.id !== creator.id);
  check('own user keeps email', typeof me?.email === 'string');
  check(
    'other users have no email or emailNotifications',
    others.every((u: Json) => !('email' in u) && !('emailNotifications' in u))
  );
  check(
    'only own notifications are returned',
    (signedIn.notifications || []).every((n: Json) => n.recipientId === creator.id)
  );
  check('no user exposes a password hash', JSON.stringify(signedIn.users).search(/password/i) === -1);

  const list = await call(
    'GET /api/notifications',
    'GET',
    '/api/notifications',
    { token: reviewer.token },
    200,
    ['notifications']
  );
  check(
    'notification list is the user’s own',
    Array.isArray(list.notifications) &&
      list.notifications.every((n: Json) => n.recipientId === reviewer.id)
  );
  await call('GET /api/notifications without a token', 'GET', '/api/notifications', {}, 401, ERROR);

  const anon = await call('GET /api/state without a token', 'GET', '/api/state', {}, 200, STATE_KEYS);
  if (legacy) {
    check(
      'legacy: state without a token keeps emails',
      (anon.users || []).some((u: Json) => u.id === creator.id && typeof u.email === 'string')
    );
    check('legacy: state without a token keeps all notifications', (anon.notifications || []).length > 0);
  } else {
    check(
      'state without a token has no emails',
      (anon.users || []).every((u: Json) => !('email' in u) && !('emailNotifications' in u))
    );
    check('state without a token has no notifications', (anon.notifications || []).length === 0);
  }
}

// ------------------------------------------------------------------ stats

const COUNT_KEYS = [
  'totalFeedback',
  'markedCount',
  'markRate',
  'helpfulCount',
  'improvedCount',
  'loopsClosed',
];
const CRAFT_NAMES = ['UI/UX', 'Product Writing', 'Frontend Dev', 'Brand Design', 'Illustration'];

async function getStats(label: string): Promise<Json> {
  const stats = await call(label, 'GET', '/api/stats', {}, 200, [
    ...COUNT_KEYS,
    'pilotFeedbackOnSeeded',
    'byCraft',
  ]);
  return stats;
}

/** Differences in the counted fields between two stats objects. */
function delta(before: Json, after: Json): Json {
  const out: Json = {};
  for (const k of COUNT_KEYS) {
    if (k !== 'markRate') out[k] = (after[k] ?? 0) - (before[k] ?? 0);
  }
  return out;
}

function expectDelta(label: string, before: Json, after: Json, want: Json) {
  const got = delta(before, after);
  const full = { totalFeedback: 0, markedCount: 0, helpfulCount: 0, improvedCount: 0, loopsClosed: 0, ...want };
  check(label, JSON.stringify(got) === JSON.stringify(full), `got ${JSON.stringify(got)}`);
}

/**
 * Checks /api/stats by changing the data and comparing before/after.
 * Runs with tokens. Assumes nothing else writes to the server meanwhile.
 */
// ------------------------------------------------------------------ images

/** A 1×1 transparent PNG. */
const TINY_PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0)
);

function tokenRequest(pathname: string) {
  return {
    type: 'blob.generate-client-token',
    payload: { pathname, clientPayload: null, multipart: false },
  };
}

/**
 * Images: uploads go to Vercel Blob and only URLs are stored. Real uploads
 * run only when the server has BLOB_READ_WRITE_TOKEN (otherwise it answers 503).
 */
async function imageChecks(creator: Who) {
  section('Images (Vercel Blob uploads)');

  const probe = await fetch(`${BASE_URL}/api/uploads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${creator.token}` },
    body: JSON.stringify(tokenRequest('projects/probe.png')),
  });
  const configured = probe.status !== 503;
  console.log(`  uploads configured on the server: ${configured}`);

  if (!configured) {
    check('upload route answers 503 {error} without a Blob token', (await probe.json()).error !== undefined);
  } else {
    await call('upload token without sign-in', 'POST', '/api/uploads', { body: tokenRequest('projects/a.png') }, 401, ERROR);
    await call(
      'upload token for a path outside projects/',
      'POST',
      '/api/uploads',
      { token: creator.token, body: tokenRequest('avatars/a.png') },
      400,
      ERROR
    );
    await call(
      'upload token when signed in',
      'POST',
      '/api/uploads',
      { token: creator.token, body: tokenRequest('projects/a.png') },
      200,
      ['clientToken', 'type']
    );

    let blobUrl = '';
    try {
      const result = await upload(`projects/smoke-${RUN_ID}.png`, new Blob([TINY_PNG], { type: 'image/png' }), {
        access: 'public',
        handleUploadUrl: `${BASE_URL}/api/uploads`,
        contentType: 'image/png',
        headers: { Authorization: `Bearer ${creator.token}` },
      });
      blobUrl = result.url;
    } catch (err) {
      check('upload a PNG to Blob', false, (err as Error).message);
    }
    if (blobUrl) {
      check('upload a PNG to Blob', blobUrl.startsWith('https://'));
      const fetched = await fetch(blobUrl);
      check('the uploaded image is public', fetched.ok && (fetched.headers.get('content-type') || '').startsWith('image/png'));
      const created = await call(
        'create a project with the uploaded image',
        'POST',
        '/api/projects',
        {
          token: creator.token,
          body: { title: `Image ${RUN_ID}`, craft: 'UI/UX', description: 'd', pinnedQuestion: 'q', imageUrl: blobUrl },
        },
        201,
        ['project']
      );
      check('the project stores the Blob URL', created.project?.imageUrl === blobUrl);
    }

    let textRefused = false;
    try {
      await upload(`projects/smoke-${RUN_ID}.txt`, new Blob(['not an image'], { type: 'text/plain' }), {
        access: 'public',
        handleUploadUrl: `${BASE_URL}/api/uploads`,
        contentType: 'text/plain',
        headers: { Authorization: `Bearer ${creator.token}` },
      });
    } catch {
      textRefused = true;
    }
    check('a non-image upload is refused', textRefused);
  }

  const project = (body: Json) => ({
    token: creator.token,
    body: { title: `Image rules ${RUN_ID}`, craft: 'UI/UX', description: 'd', pinnedQuestion: 'q', ...body },
  });
  await call('project with a data: image', 'POST', '/api/projects', project({ imageUrl: 'data:image/png;base64,iVBORw0KGgo=' }), 400, ERROR);
  await call('project with an http:// image', 'POST', '/api/projects', project({ imageUrl: 'http://example.com/a.png' }), 400, ERROR);
  await call('project with a /src/ path', 'POST', '/api/projects', project({ imageUrl: '/src/assets/images/a.jpg' }), 400, ERROR);
  const seeded = await call(
    'project with a /images/ path',
    'POST',
    '/api/projects',
    project({ imageUrl: '/images/project_fintech_checkout_1795847834899.jpg' }),
    201,
    ['project']
  );
  const projectId = seeded.project?.id;
  await call(
    'update with a data: image',
    'POST',
    `/api/projects/${projectId}/updates`,
    { token: creator.token, body: { note: 'n', imageUrl: 'data:image/png;base64,iVBORw0KGgo=' } },
    400,
    ERROR
  );
  await call(
    'a body over 100 KB',
    'POST',
    '/api/projects',
    project({ description: 'x'.repeat(120 * 1024) }),
    413,
    ERROR
  );

  const seedImage = await fetch(`${BASE_URL}/images/project_fintech_checkout_1795847834899.jpg`);
  check('seed images are served from /images/', seedImage.ok && (seedImage.headers.get('content-type') || '').startsWith('image/'));

  const stateRes = await fetch(`${BASE_URL}/api/state`, { headers: { Authorization: `Bearer ${creator.token}` } });
  const stateText = await stateRes.text();
  const kb = Math.round(stateText.length / 1024);
  check(`/api/state stays small (${kb} KB, limit 1024 KB)`, stateText.length < 1024 * 1024);
  check('/api/state has no inline data: images', !stateText.includes('data:image'));
  check('/api/state has no /src/ image paths', !stateText.includes('/src/assets/'));
}

async function statsChecks(creator: Who, reviewer: Who) {
  section('Stats');
  const s0 = await getStats('GET /api/stats');
  check('markRate is between 0 and 1', s0.markRate >= 0 && s0.markRate <= 1);
  check(
    'byCraft has every craft with the same counts',
    CRAFT_NAMES.every(
      (c) =>
        s0.byCraft?.[c] &&
        JSON.stringify(Object.keys(s0.byCraft[c]).sort()) === JSON.stringify([...COUNT_KEYS].sort())
    )
  );

  const CRAFT = 'Illustration';
  const newProject = async (title: string) =>
    (
      await call(
        `create ${title}`,
        'POST',
        '/api/projects',
        {
          token: creator.token,
          body: { title: `${title} ${RUN_ID}`, craft: CRAFT, description: 'd', pinnedQuestion: 'q' },
        },
        201,
        ['project']
      )
    ).project;
  const leave = async (projectId: string, who: Who, body: string) =>
    (
      await call(
        `${who === creator ? 'creator' : 'reviewer'} leaves "${body}"`,
        'POST',
        `/api/projects/${projectId}/feedback`,
        { token: who.token, body: { body } },
        201,
        ['feedback']
      )
    ).feedback;
  const mark = (id: string, m: string | null) =>
    call(`mark ${m}`, 'PATCH', `/api/feedback/${id}/mark`, { token: creator.token, body: { mark: m } }, 200, [
      'feedback',
      'unlockedAchievements',
    ]);

  const p1 = await newProject('Stats project A');
  const f1 = await leave(p1.id, reviewer, 'stats one');
  const f2 = await leave(p1.id, reviewer, 'stats two');
  await leave(p1.id, creator, 'creator reply');
  const s1 = await getStats('stats after two reviews and a creator reply');
  expectDelta('two reviews count, the creator’s reply does not', s0, s1, { totalFeedback: 2 });
  expectDelta('byCraft follows the project craft', s0.byCraft[CRAFT], s1.byCraft[CRAFT], { totalFeedback: 2 });

  await mark(f1.id, 'improved');
  await mark(f2.id, 'helpful');
  const s2 = await getStats('stats after marks');
  expectDelta('an improved mark closes the loop', s1, s2, {
    markedCount: 2,
    helpfulCount: 1,
    improvedCount: 1,
    loopsClosed: 1,
  });

  await call('hide a review', 'PATCH', `/api/feedback/${f2.id}/hide`, { token: creator.token, body: { hidden: true } }, 200, [
    'feedback',
  ]);
  const s3 = await getStats('stats after hiding');
  expectDelta('hidden feedback is not counted', s2, s3, { totalFeedback: -1, markedCount: -1, helpfulCount: -1 });

  const p2 = await newProject('Stats project B');
  const f3 = await leave(p2.id, reviewer, 'stats three');
  await mark(f3.id, 'helpful');
  const s4 = await getStats('stats after a helpful mark only');
  expectDelta('a helpful mark alone does not close the loop', s3, s4, {
    totalFeedback: 1,
    markedCount: 1,
    helpfulCount: 1,
  });
  await call(
    'post an update linked to the feedback',
    'POST',
    `/api/projects/${p2.id}/updates`,
    { token: creator.token, body: { note: 'Applied it', linkedFeedbackId: f3.id } },
    201,
    ['project']
  );
  const s5 = await getStats('stats after a linked update');
  expectDelta('a linked update closes the loop', s4, s5, { loopsClosed: 1 });

  // A real review on a seeded project (from the main seed) counts only as pilot feedback.
  const seededProjectId = createSeedData().projects[0].id;
  const state = await call('state for the seeded project', 'GET', '/api/state', {}, 200, STATE_KEYS);
  check(
    `seeded project ${seededProjectId} is present (run db:reset first if not)`,
    (state.projects || []).some((p: Json) => p.id === seededProjectId)
  );
  await leave(seededProjectId, reviewer, 'pilot review');
  const s6 = await getStats('stats after a review on a seeded project');
  expectDelta('feedback on seeded projects is not in the main counts', s5, s6, {});
  check(
    'pilotFeedbackOnSeeded counts the real review',
    s6.pilotFeedbackOnSeeded === s5.pilotFeedbackOnSeeded + 1,
    `${s5.pilotFeedbackOnSeeded} → ${s6.pilotFeedbackOnSeeded}`
  );

  // Deleting a project doesn't undo real activity: its marks and closed loop still count.
  await call('delete stats project A', 'DELETE', `/api/projects/${p1.id}`, { token: creator.token }, 200, ['ok']);
  const s7 = await getStats('stats after deleting a project');
  expectDelta('a deleted project still counts in stats', s6, s7, {});
}

// ------------------------------------------------------------------ main

async function main() {
  console.log(`Smoke test against ${BASE_URL} (run ${RUN_ID})`);

  section('Mode');
  const probe = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (probe.status !== 400 && probe.status !== 410) {
    throw new Error(`Unexpected ${probe.status} from POST /api/auth/register; is the server running?`);
  }
  const legacy = probe.status === 400;
  console.log(`  server runs with ALLOW_LEGACY_ACTOR_ID=${legacy}`);

  section('State');
  const initialState = await call('GET /api/state', 'GET', '/api/state', {}, 200, STATE_KEYS);
  check(
    'state collections are arrays',
    STATE_KEYS.every((k) => Array.isArray(initialState[k]))
  );

  const { creator, reviewer } = await authChecks();
  await featureFlow('token', creator, reviewer);
  await privacyChecks(creator, reviewer, legacy);
  await statsChecks(creator, reviewer);
  await imageChecks(creator);

  section('Writes with an invalid token');
  await call(
    'create project with an unknown token',
    'POST',
    '/api/projects',
    { token: 'not-a-real-token', body: { authorId: creator.id, title: 'x' } },
    401,
    ERROR
  );

  if (legacy) {
    section('[legacy] Name-only register');
    const creatorName = `Smoke Legacy Creator ${RUN_ID}`;
    const { user: lc } = await call(
      'register new creator',
      'POST',
      '/api/auth/register',
      { body: { name: creatorName, email: `legacy-${RUN_ID}@smoke.test` } },
      201,
      ['user']
    );
    const { user: lr } = await call(
      'register new reviewer',
      'POST',
      '/api/auth/register',
      { body: { name: `Smoke Legacy Reviewer ${RUN_ID}` } },
      201,
      ['user']
    );
    const { user: again } = await call(
      'sign in existing name',
      'POST',
      '/api/auth/register',
      { body: { name: creatorName.toUpperCase() } },
      200,
      ['user']
    );
    check('existing name returns the same user', again?.id === lc?.id);
    await call('register without a name', 'POST', '/api/auth/register', { body: {} }, 400, ERROR);
    if (!lc?.id || !lr?.id) throw new Error('Could not register legacy users; stopping.');

    await featureFlow(
      'legacy',
      { id: lc.id, name: creatorName },
      { id: lr.id, name: lr.name }
    );
  } else {
    section('Token required (legacy off)');
    await call(
      'create project without a token',
      'POST',
      '/api/projects',
      {
        body: {
          authorId: creator.id,
          title: 'No token',
          craft: 'UI/UX',
          description: 'd',
          pinnedQuestion: 'q',
        },
      },
      401,
      ERROR
    );
    await call(
      'delete project without a token',
      'DELETE',
      '/api/projects/proj-does-not-exist',
      { body: { actorId: creator.id } },
      401,
      ERROR
    );
    await call(
      'mark feedback without a token',
      'PATCH',
      '/api/feedback/fb-does-not-exist/mark',
      { body: { actorId: creator.id, mark: 'helpful' } },
      401,
      ERROR
    );
    await call(
      'read all notifications without a token',
      'POST',
      '/api/notifications/read-all',
      { body: { userId: creator.id } },
      401,
      ERROR
    );
    await call(
      'improve description without a token',
      'POST',
      '/api/ai/improve-description',
      { body: { description: 'a long enough draft' } },
      401,
      ERROR
    );
    await call(
      'suggest reviewers without a token',
      'POST',
      '/api/ai/suggest-reviewers',
      { body: { description: 'd' } },
      401,
      ERROR
    );
    await call(
      'name-only register is gone',
      'POST',
      '/api/auth/register',
      { body: { name: `Gone ${RUN_ID}` } },
      410,
      ERROR
    );
  }
}

main()
  .catch((err) => {
    failures.push(`aborted: ${(err as Error).message}`);
    console.log(`\n  ABORTED  ${(err as Error).message}`);
  })
  .finally(() => {
    console.log(`\n${passed} passed, ${failures.length} failed`);
    if (failures.length > 0) {
      console.log('\nFailures:');
      for (const f of failures) console.log(`  - ${f}`);
      process.exit(1);
    }
  });
