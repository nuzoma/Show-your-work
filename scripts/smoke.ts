/**
 * Smoke test: calls every endpoint in server/routes/index.ts (except the two
 * /api/ai/* endpoints, which need a Gemini key) against a running server and
 * checks status codes and response keys.
 *
 * Usage: bun run smoke            (BASE_URL defaults to http://localhost:3000)
 *        BASE_URL=https://... bun run smoke
 *
 * It creates its own users and project (names include a run id), so it can run
 * against a server that already has data. It does write to that server's data.
 */

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const RUN_ID = Date.now().toString(36);

type Json = Record<string, any>;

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
  body: Json | undefined,
  expectStatus: number,
  expectKeys: string[]
): Promise<Json> {
  let res: Response;
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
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
    // keep {} so later key checks report the problem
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

const get = (label: string, path: string, status: number, keys: string[]) =>
  call(label, 'GET', path, undefined, status, keys);
const post = (label: string, path: string, body: Json, status: number, keys: string[]) =>
  call(label, 'POST', path, body, status, keys);
const patch = (label: string, path: string, body: Json, status: number, keys: string[]) =>
  call(label, 'PATCH', path, body, status, keys);

const ERROR = ['error'];
const STATE_KEYS = ['users', 'projects', 'feedback', 'notifications'];

async function main() {
  console.log(`Smoke test against ${BASE_URL} (run ${RUN_ID})`);

  // ---------------------------------------------------------------- state
  section('State');
  const initialState = await get('GET /api/state', '/api/state', 200, STATE_KEYS);
  check(
    'state collections are arrays',
    STATE_KEYS.every((k) => Array.isArray(initialState[k]))
  );

  // ---------------------------------------------------------------- auth
  section('Auth');
  const creatorName = `Smoke Creator ${RUN_ID}`;
  const reviewerName = `Smoke Reviewer ${RUN_ID}`;

  const { user: creator } = await post(
    'register new creator',
    '/api/auth/register',
    { name: creatorName, email: `creator-${RUN_ID}@smoke.test`, primaryCraft: 'UI/UX' },
    201,
    ['user']
  );
  const { user: reviewer } = await post(
    'register new reviewer',
    '/api/auth/register',
    { name: reviewerName, primaryCraft: 'UI/UX' },
    201,
    ['user']
  );
  if (!creator?.id || !reviewer?.id) {
    throw new Error('Could not register the smoke-test users; stopping.');
  }

  const { user: again } = await post(
    'sign in existing name',
    '/api/auth/register',
    { name: creatorName.toUpperCase() },
    200,
    ['user']
  );
  check('existing name returns the same user', again?.id === creator.id);
  await post('register without a name', '/api/auth/register', {}, 400, ERROR);

  // ---------------------------------------------------------------- users
  section('Users');
  const { user: updatedUser } = await patch(
    'update own profile',
    `/api/users/${creator.id}`,
    { bio: 'Smoke-test bio' },
    200,
    ['user']
  );
  check('profile bio updated', updatedUser?.bio === 'Smoke-test bio');
  await patch('update unknown user', '/api/users/user-does-not-exist', { bio: 'x' }, 404, ERROR);

  // ---------------------------------------------------------------- projects
  section('Projects');
  await post(
    'create project without a title',
    '/api/projects',
    {
      authorId: creator.id,
      craft: 'UI/UX',
      description: 'Smoke description',
      pinnedQuestion: 'Is this clear?',
    },
    400,
    ERROR
  );

  const { project } = await post(
    'create project',
    '/api/projects',
    {
      authorId: creator.id,
      title: `Smoke Project ${RUN_ID}`,
      craft: 'UI/UX',
      description: 'A project created by the smoke test.',
      pinnedQuestion: 'Is the hierarchy clear?',
      liveUrl: 'https://example.com',
    },
    201,
    ['project']
  );
  if (!project?.id) {
    throw new Error('Could not create the smoke-test project; stopping.');
  }

  const { project: edited } = await patch(
    'edit project description',
    `/api/projects/${project.id}`,
    { actorId: creator.id, description: 'Edited by the smoke test.' },
    200,
    ['project']
  );
  check('description updated', edited?.description === 'Edited by the smoke test.');
  await patch(
    'edit unknown project',
    '/api/projects/proj-does-not-exist',
    { actorId: creator.id, description: 'x' },
    404,
    ERROR
  );

  const { project: tagged } = await post(
    'tag reviewers',
    `/api/projects/${project.id}/tag-reviewers`,
    { actorId: creator.id, reviewerIds: [reviewer.id] },
    200,
    ['project']
  );
  check(
    'reviewer is tagged',
    Array.isArray(tagged?.taggedReviewerIds) && tagged.taggedReviewerIds.includes(reviewer.id)
  );

  const { project: withUpdate } = await post(
    'post project update',
    `/api/projects/${project.id}/updates`,
    { authorId: creator.id, note: 'Tightened spacing after feedback.' },
    201,
    ['project']
  );
  check('update added', withUpdate?.updates?.length === 1);

  // ---------------------------------------------------------------- feedback
  section('Feedback');
  await post(
    'feedback on unknown project',
    '/api/projects/proj-does-not-exist/feedback',
    { reviewerId: reviewer.id, body: 'x' },
    404,
    ERROR
  );

  const { feedback: fb } = await post(
    'reviewer leaves feedback',
    `/api/projects/${project.id}/feedback`,
    {
      reviewerId: reviewer.id,
      body: `Clear layout. cc @${creatorName}`,
      nextStep: 'Increase contrast on the primary button.',
      pin: { x: 40, y: 60 },
    },
    201,
    ['feedback']
  );
  if (!fb?.id) {
    throw new Error('Could not create smoke-test feedback; stopping.');
  }
  check('feedback starts unmarked', fb.mark === null);

  const { feedback: ownComment } = await post(
    'creator comments on own project',
    `/api/projects/${project.id}/feedback`,
    { reviewerId: creator.id, body: 'Thanks for the review!' },
    201,
    ['feedback']
  );

  await patch(
    'creator marks own comment',
    `/api/feedback/${ownComment?.id}/mark`,
    { actorId: creator.id, mark: 'helpful' },
    400,
    ERROR
  );
  await patch(
    'non-creator marks feedback',
    `/api/feedback/${fb.id}/mark`,
    { actorId: reviewer.id, mark: 'helpful' },
    403,
    ERROR
  );

  const MARK_KEYS = ['feedback', 'unlockedAchievements'];
  for (const mark of ['helpful', 'improved', null] as const) {
    const res = await patch(
      `mark feedback ${mark}`,
      `/api/feedback/${fb.id}/mark`,
      { actorId: creator.id, mark },
      200,
      MARK_KEYS
    );
    check(`mark is now ${mark}`, res.feedback?.mark === mark);
    check(`unlockedAchievements is an array (${mark})`, Array.isArray(res.unlockedAchievements));
  }

  const { feedback: hiddenFb } = await patch(
    'hide feedback',
    `/api/feedback/${fb.id}/hide`,
    { actorId: creator.id, hidden: true },
    200,
    ['feedback']
  );
  check('feedback is hidden', hiddenFb?.hidden === true);

  const { feedback: reported1 } = await post(
    'report feedback',
    `/api/feedback/${fb.id}/report`,
    { reporterId: creator.id, reason: 'Smoke-test report' },
    200,
    ['feedback']
  );
  const { feedback: reported2 } = await post(
    'report feedback again',
    `/api/feedback/${fb.id}/report`,
    { reporterId: creator.id, reason: 'Second report' },
    200,
    ['feedback']
  );
  check('first report recorded', reported1?.reports?.length === 1);
  check('second report ignored', reported2?.reports?.length === 1);

  // ---------------------------------------------------------------- notifications
  section('Notifications');
  const state = await get('GET /api/state after writes', '/api/state', 200, STATE_KEYS);
  const reviewerNotifs = (state.notifications || []).filter(
    (n: Json) => n.recipientId === reviewer.id
  );
  const creatorNotifs = (state.notifications || []).filter(
    (n: Json) => n.recipientId === creator.id
  );
  check(
    'reviewer got a tagged notification',
    reviewerNotifs.some((n: Json) => n.type === 'tagged' && n.projectId === project.id)
  );
  check(
    'creator got a mention notification',
    creatorNotifs.some((n: Json) => n.type === 'mention' && n.feedbackId === fb.id)
  );

  const first = reviewerNotifs[0];
  if (first) {
    const { notification } = await patch(
      'read one notification',
      `/api/notifications/${first.id}/read`,
      { userId: reviewer.id },
      200,
      ['notification']
    );
    check('notification marked read', notification?.read === true);
    await patch(
      'read someone else’s notification',
      `/api/notifications/${first.id}/read`,
      { userId: creator.id },
      403,
      ERROR
    );
  } else {
    check('read one notification', false, 'reviewer has no notification to read');
  }

  const readAll = await post(
    'read all notifications',
    '/api/notifications/read-all',
    { userId: creator.id },
    200,
    ['ok']
  );
  check('read-all returns ok: true', readAll.ok === true);
  const afterReadAll = await get('GET /api/state after read-all', '/api/state', 200, STATE_KEYS);
  check(
    'all creator notifications are read',
    (afterReadAll.notifications || [])
      .filter((n: Json) => n.recipientId === creator.id)
      .every((n: Json) => n.read === true)
  );

  // ---------------------------------------------------------------- demo
  section('Demo');
  const demo = await post(
    'seed demo projects for user',
    '/api/demo/seed-for-user',
    { userId: creator.id },
    201,
    ['projects', 'feedback']
  );
  check(
    'demo returns projects and feedback',
    Array.isArray(demo.projects) && demo.projects.length > 0 && Array.isArray(demo.feedback)
  );
  await post('seed demo without a user', '/api/demo/seed-for-user', {}, 401, ERROR);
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
