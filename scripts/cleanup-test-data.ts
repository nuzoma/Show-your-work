/**
 * Removes test data (from the smoke test and manual test runs) from a database,
 * keeping the seed demo data. Meant to be run by hand against main; see the
 * commands in BACKEND_PLAN.md. It prints exactly what it will delete and does
 * nothing unless you type `yes`.
 *
 *   DATABASE_URL="..." bun run db:cleanup-tests
 *
 * Test accounts are:
 *   - emails ending in @smoke.test or @example.test
 *   - +syw- inbox test addresses (e.g. name+syw-reset-…@domain)
 *   - names the test scripts use, ending in a run id ("Prev Creator mxg4485m")
 * Never touched: the seeded users and projects (by id, and is_seeded = true),
 * and feedback marked checked_by_team. If any of those would be affected, the
 * script stops without deleting anything.
 *
 * Also deleted: everything the test accounts created (projects with their
 * updates and feedback, their feedback on other projects, reports,
 * notifications to or from them or about deleted items, sessions, password
 * resets), and the Vercel Blob images of the deleted projects and updates
 * (needs BLOB_READ_WRITE_TOKEN; otherwise the image URLs are listed instead).
 */
import 'dotenv/config';
import { createInterface } from 'readline/promises';
import { del } from '@vercel/blob';
import postgres from 'postgres';
import { createSeedData } from '../server/db/seed.js';

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}
const sql = postgres(url, { max: 1, onnotice: () => {} });

const seed = createSeedData();
const SEEDED_USER_IDS = seed.users.map((u) => u.id);
const SEEDED_PROJECT_IDS = seed.projects.map((p) => p.id);

/** Names the test scripts give their accounts, always followed by a run id. */
const TEST_NAME_PATTERN =
  '^(Smoke|Prev|Preview|Timed|Lat|Q|T|AI Test|Blob|Reset|Reset Test|Leak|Email|Creator|Reviewer|Walkthrough|Image|No Password|Short|Dup)( [A-Za-z0-9]+)* m[a-z0-9]{6,9}$';

const BLOB_HOST = /\.blob\.vercel-storage\.com$/;

interface Plan {
  users: { id: string; name: string; reason: string }[];
  projects: { id: string; title: string }[];
  feedbackIds: string[];
  feedbackByOthersOnTestProjects: number;
  updates: number;
  reports: number;
  notifications: number;
  sessions: number;
  resets: number;
  updatesUnlinked: number;
  taggedCleanups: number;
  mentionCleanups: number;
  blobUrls: string[];
}

type Exec = postgres.Sql | postgres.TransactionSql;

/** Works out what would be deleted. Read-only. */
async function makePlan(db: Exec): Promise<Plan> {
  const users = await db<{ id: string; name: string; reason: string }[]>`
    select id, name,
      case
        when email ~* '@smoke\\.test$' then '@smoke.test email'
        when email ~* '@example\\.test$' then '@example.test email'
        when email ilike '%+syw-%' then '+syw- inbox test address'
        else 'test account name'
      end as reason
    from users
    where id <> all(${SEEDED_USER_IDS}::text[])
      and (
        email ~* '@(smoke|example)\\.test$'
        or email ilike '%+syw-%'
        or name ~ ${TEST_NAME_PATTERN}
      )
    order by name, id`;
  const userIds = users.map((u) => u.id);

  const projects = await db<{ id: string; title: string }[]>`
    select id, title from projects
    where author_id = any(${userIds}::text[])
      and is_seeded = false
      and id <> all(${SEEDED_PROJECT_IDS}::text[])
    order by created_at, id`;
  const projectIds = projects.map((p) => p.id);

  const feedbackRows = await db<{ id: string; mine: boolean }[]>`
    select id, reviewer_id = any(${userIds}::text[]) as mine from feedback
    where project_id = any(${projectIds}::text[]) or reviewer_id = any(${userIds}::text[])
    order by id`;
  const feedbackIds = feedbackRows.map((f) => f.id);

  const [counts] = await db<Record<string, number>[]>`
    select
      (select count(*)::int from project_updates where project_id = any(${projectIds}::text[])) as updates,
      (select count(*)::int from feedback_reports
         where reporter_id = any(${userIds}::text[]) or feedback_id = any(${feedbackIds}::text[])) as reports,
      (select count(*)::int from notifications
         where recipient_id = any(${userIds}::text[]) or actor_id = any(${userIds}::text[])
            or project_id = any(${projectIds}::text[]) or feedback_id = any(${feedbackIds}::text[])) as notifications,
      (select count(*)::int from sessions where user_id = any(${userIds}::text[])) as sessions,
      (select count(*)::int from password_resets where user_id = any(${userIds}::text[])) as resets,
      (select count(*)::int from project_updates
         where linked_feedback_id = any(${feedbackIds}::text[]) and project_id <> all(${projectIds}::text[])) as updates_unlinked,
      (select count(*)::int from projects
         where id <> all(${projectIds}::text[]) and tagged_reviewer_ids && ${userIds}::text[]) as tagged,
      (select count(*)::int from feedback
         where id <> all(${feedbackIds}::text[]) and mentioned_user_ids && ${userIds}::text[]) as mentions`;

  const images = await db<{ image_url: string }[]>`
    select image_url from projects where id = any(${projectIds}::text[]) and image_url is not null
    union
    select image_url from project_updates where project_id = any(${projectIds}::text[]) and image_url is not null
    order by 1`;
  const blobUrls = images
    .map((r) => r.image_url)
    .filter((u) => {
      try {
        return BLOB_HOST.test(new URL(u).hostname);
      } catch {
        return false;
      }
    });

  return {
    users,
    projects,
    feedbackIds,
    feedbackByOthersOnTestProjects: feedbackRows.filter((f) => !f.mine).length,
    updates: counts.updates,
    reports: counts.reports,
    notifications: counts.notifications,
    sessions: counts.sessions,
    resets: counts.resets,
    updatesUnlinked: counts.updates_unlinked,
    taggedCleanups: counts.tagged,
    mentionCleanups: counts.mentions,
    blobUrls,
  };
}

/** Stops if the plan touches anything that must be kept. */
async function checkSafety(db: Exec, plan: Plan) {
  const userIds = plan.users.map((u) => u.id);
  const [bad] = await db<{ seeded_users: number; seeded_projects: number; team_feedback: number }[]>`
    select
      (select count(*)::int from users where id = any(${userIds}::text[]) and id = any(${SEEDED_USER_IDS}::text[])) as seeded_users,
      (select count(*)::int from projects where id = any(${plan.projects.map((p) => p.id)}::text[])
         and (is_seeded or id = any(${SEEDED_PROJECT_IDS}::text[]))) as seeded_projects,
      (select count(*)::int from feedback where id = any(${plan.feedbackIds}::text[]) and checked_by_team) as team_feedback`;
  if (bad.seeded_users || bad.seeded_projects || bad.team_feedback) {
    throw new Error(
      `Refusing: the plan would touch ${bad.seeded_users} seeded user(s), ` +
        `${bad.seeded_projects} seeded project(s) and ${bad.team_feedback} checked_by_team feedback.`
    );
  }
}

function printPlan(plan: Plan) {
  console.log(`\nUsers to delete (${plan.users.length}):`);
  for (const u of plan.users) console.log(`  - ${u.name}  [${u.id}]  (${u.reason})`);
  console.log(`\nProjects to delete (${plan.projects.length}), with their updates and feedback:`);
  for (const p of plan.projects) console.log(`  - ${p.title}  [${p.id}]`);
  console.log('\nAlso deleted:');
  console.log(`  feedback:                ${plan.feedbackIds.length}` +
    (plan.feedbackByOthersOnTestProjects
      ? ` (includes ${plan.feedbackByOthersOnTestProjects} by other users on the test projects above)`
      : ''));
  console.log(`  project updates:         ${plan.updates}`);
  console.log(`  feedback reports:        ${plan.reports}`);
  console.log(`  notifications:           ${plan.notifications}`);
  console.log(`  sessions:                ${plan.sessions}`);
  console.log(`  password resets:         ${plan.resets}`);
  console.log(`  Blob images:             ${plan.blobUrls.length}`);
  console.log('Kept, but cleaned of links to test data:');
  console.log(`  updates linked to deleted feedback (link cleared): ${plan.updatesUnlinked}`);
  console.log(`  projects tagging a test user (tag removed):        ${plan.taggedCleanups}`);
  console.log(`  feedback mentioning a test user (mention removed):  ${plan.mentionCleanups}`);
}

async function main() {
  console.log(`Database host: ${new URL(url!).hostname}`);
  const plan = await makePlan(sql);
  await checkSafety(sql, plan);
  printPlan(plan);

  if (plan.users.length === 0 && plan.projects.length === 0 && plan.feedbackIds.length === 0) {
    console.log('\nNothing to delete.');
    return;
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question('\nType yes to delete all of the above: ')).trim();
  rl.close();
  if (answer !== 'yes') {
    console.log('Nothing deleted.');
    return;
  }

  await sql.begin(async (tx) => {
    // Same selection again inside the transaction: stop if anything changed since the preview.
    const again = await makePlan(tx);
    await checkSafety(tx, again);
    if (JSON.stringify(again) !== JSON.stringify(plan)) {
      throw new Error('The data changed since the list was printed. Nothing deleted; run the script again.');
    }
    const userIds = plan.users.map((u) => u.id);
    const projectIds = plan.projects.map((p) => p.id);
    const feedbackIds = plan.feedbackIds;

    await tx`delete from notifications
      where recipient_id = any(${userIds}::text[]) or actor_id = any(${userIds}::text[])
         or project_id = any(${projectIds}::text[]) or feedback_id = any(${feedbackIds}::text[])`;
    await tx`delete from feedback_reports
      where reporter_id = any(${userIds}::text[]) or feedback_id = any(${feedbackIds}::text[])`;
    // Updates elsewhere that link to this feedback keep existing; the link is cleared (FK set null).
    await tx`delete from feedback where id = any(${feedbackIds}::text[]) and not checked_by_team`;
    // Updates go with their projects (FK cascade).
    await tx`delete from projects where id = any(${projectIds}::text[]) and not is_seeded`;
    await tx`update projects set tagged_reviewer_ids = array(
        select t from unnest(tagged_reviewer_ids) t where t <> all(${userIds}::text[]))
      where tagged_reviewer_ids && ${userIds}::text[]`;
    await tx`update feedback set mentioned_user_ids = array(
        select m from unnest(mentioned_user_ids) m where m <> all(${userIds}::text[]))
      where mentioned_user_ids && ${userIds}::text[]`;
    // Sessions and password resets go with their users (FK cascade).
    await tx`delete from users where id = any(${userIds}::text[]) and id <> all(${SEEDED_USER_IDS}::text[])`;
  });
  console.log('\nDatabase rows deleted.');

  if (plan.blobUrls.length > 0) {
    const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    if (!token) {
      console.log('BLOB_READ_WRITE_TOKEN is not set, so these Blob images were not deleted:');
      for (const u of plan.blobUrls) console.log(`  ${u}`);
    } else {
      await del(plan.blobUrls, { token });
      console.log(`Blob images deleted: ${plan.blobUrls.length}`);
    }
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => sql.end({ timeout: 5 }));
