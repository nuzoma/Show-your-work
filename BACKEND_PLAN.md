# Show Your Work: backend plan for Claude Code

Read this whole file before starting. Work one phase at a time. At the end of each phase, run that phase's checks, summarise what changed (files and why), and **stop and wait for approval** before starting the next phase.

## Context

- Hackathon app: creators post projects, reviewers leave feedback, creators mark feedback, and reviewers earn per-craft reputation.
- Scope is **PRD v1.1** (attached separately). If something is not in the PRD or in this plan, it is out of scope.
- Frontend: React + Vite in `src/`. Backend: Express in `server/`, layered as **route → controller → service → model → store**.
- Today all data lives in one JSON file (`data/store.json`), read and written only by `ensureStore()` and `saveStore()` in `server/db/store.ts`.
- Shared types for frontend and backend: `src/types.ts`. Reputation logic: `src/utils/reputation.ts` (used by both).

## Rules for every phase

1. **Use bun for everything:** `bun install`, `bun add`, `bun run <script>`. Never npm, npx or yarn.
2. **Phases 0 to 3 are backend only.** Do not edit anything in `src/` except `src/types.ts`, and only where a step says so.
3. **Keep every API response shape identical** to today's unless a step explicitly changes it. The frontend must keep working after Phases 0 to 3 with no changes.
4. Keep the existing layering and error style: services throw `HttpError` (`server/utils/HttpError.ts`), and controllers stay thin.
5. Secrets go only in `.env`. Put placeholders in `.env.example`. Never commit `.env`.
6. Do not add features that aren't in this plan (no rounds, credits, circles, case studies and so on).
7. If a step is ambiguous or conflicts with the code, stop and ask instead of guessing.

---

## Phase 0: baseline and safety net

Goal: prove the current app works and capture its behaviour, so later phases can be checked against it.

1. `bun install`. If the esbuild/vite peer conflict appears, run `bun add -d esbuild@^0.27`.
2. Create `scripts/smoke.ts`, a script that runs against a running server (`BASE_URL`, default `http://localhost:3000`) and calls **every endpoint** listed in `server/routes/index.ts`. Check status codes and response keys for:
   - `GET /api/state`
   - register a new user (201) and sign in an existing name (200)
   - create a project, edit its description, tag reviewers, post an update
   - leave feedback as another user, mark it `helpful`, then `improved`, then `null`; hide it; report it twice (the second report is ignored)
   - error cases: the creator marking their own comment (400), a non-creator marking (403), missing title (400), unknown project (404)
   - notifications: read one, read all
   - `POST /api/demo/seed-for-user` (removed later, in Phase 4.2)
   - **skip the two `/api/ai/*` endpoints** (they need a key)
3. Create `scripts/snapshot-state.ts`. It resets to fresh seed data, calls `GET /api/state`, and writes `scripts/baseline-state.json`.
4. Add scripts to `package.json`: `"smoke": "tsx scripts/smoke.ts"` and `"snapshot": "tsx scripts/snapshot-state.ts"`.

**Checks:** `bun run lint` passes. `bun run smoke` passes against the JSON-store server. `scripts/baseline-state.json` exists.

---

## Phase 1: move from the JSON file to Postgres with Drizzle

Goal: the same app and the same API responses, with data in Postgres.

### 1.1 Setup
- `bun add drizzle-orm postgres` and `bun add -d drizzle-kit`.
- Add `DATABASE_URL` to `.env.example` (placeholder). For local development use a local Postgres database named `show_your_work`.
- Create `drizzle.config.ts` (schema `./server/db/schema.ts`, out `./drizzle`, dialect `postgresql`, url from `DATABASE_URL`, `import 'dotenv/config'` at the top).
- Scripts: `db:generate` (drizzle-kit generate), `db:migrate` (drizzle-kit migrate), `db:seed` (`tsx server/db/seed-db.ts`), `db:reset` (seed with a `--reset` flag), `db:studio`.

### 1.2 Schema (`server/db/schema.ts`)
Use text primary keys and keep the existing id formats (`user-julian`, `proj-...`). Use `timestamp(..., { withTimezone: true })` for all dates. Use snake_case column names.

Enums:
- `craft`: the values of `CRAFTS` in `src/types.ts`
- `feedback_mark`: `helpful`, `improved`
- `notification_type`: `tagged`, `mention`, `achievement`, `feedback_received`, `feedback_marked` (the last two are used in Phase 3. Add them now to avoid a later enum migration.)

Tables:
- **users**: id, name, email (unique, nullable), email_notifications (default true), unlocked_achievement_ids (text[], default empty), role, bio, primary_craft, avatar_initials, avatar_bg, avatar_text, joined_at. Phase 2 will add password_hash.
- **projects**: id, author_id → users, title, craft, image_url, live_url, code_snippet, writing_excerpt, description, pinned_question, tagged_reviewer_ids (text[], default empty), created_at. Index on author_id.
- **project_updates**: id, project_id → projects (on delete cascade), image_url, note, linked_feedback_id → feedback (nullable, on delete set null), created_at. Index on project_id.
- **feedback**: id, project_id → projects (cascade), reviewer_id → users, craft, body, next_step, pin_x and pin_y (real, nullable), mentioned_user_ids (text[], default empty), mark (feedback_mark, nullable), marked_at, hidden (default false), checked_by_team (boolean, default false), created_at. Indexes on project_id and reviewer_id.
- **feedback_reports**: feedback_id → feedback (cascade), reporter_id → users, reason, created_at. **Unique (feedback_id, reporter_id).**
- **notifications**: id, recipient_id → users, actor_id → users, type, project_id → projects (cascade), feedback_id → feedback (nullable, cascade), message, read (default false), created_at. Index on recipient_id.

Then run `bun run db:generate` and `bun run db:migrate`. Commit the generated `drizzle/` folder.

### 1.3 Database client (`server/db/client.ts`)
- postgres-js client from `DATABASE_URL`. Pool size from `DB_POOL_MAX` (default 10).
- Export `db = drizzle(client, { schema })`.
- Export `checkDb()`, which runs `select 1`. Call it on startup in `server/index.ts` and exit with a clear message if the database is unreachable.

### 1.4 Seeding
- Keep `createSeedData()` and `createDemoProjectsForUser()` in `server/db/seed.ts` as pure data builders. (`createDemoProjectsForUser()` was removed in Phase 4.2.)
- New `server/db/seed-db.ts`: inserts seed data in **one transaction** and skips if users already exist. With `--reset`, it truncates all tables first (refuse `--reset` when `NODE_ENV=production`).
- Mark every seeded feedback row `checked_by_team = true` (PRD §11).

### 1.5 Mapping rows to API types (`server/db/mappers.ts`)
API output must match `src/types.ts` exactly, as today:
- Dates become ISO strings (`toISOString()`).
- Nullable columns that are optional in `types.ts` become `undefined` (omitted from JSON), **not `null`**. `mark` is the exception: it is `FeedbackMark | null`, so keep `null` there.
- `pin_x`/`pin_y` become `pin: { x, y }`, or undefined.
- Empty `tagged_reviewer_ids` / `mentioned_user_ids` become undefined (as today). `unlockedAchievementIds` stays an array.
- A project includes `updates[]` (newest first). Feedback includes `reports[]`.
- Add `checkedByTeam?: boolean` to `Feedback` in `src/types.ts`, included only when true. This is the only `src/` change in Phase 1.

### 1.6 Models and services
- Rewrite each model in `server/models/` as async data-access functions using `db` (for example `UserModel.findById(id)`). Remove the `store` parameter.
- Make every service `async`. Controllers `await` them (they are already wrapped in `asyncHandler`).
- Wrap multi-write operations in `db.transaction(...)`:
  - createProject + tagged notifications
  - tagReviewers + notifications
  - createFeedback + mention notifications
  - markFeedback + achievement update + notifications
  - seedDemoForUser
- **Send achievement emails after the transaction commits**, never inside it.
- Reputation: `computeReviewerSummary` needs projects and feedback. Loading them all is fine at demo scale, but load only what's needed where easy (for example only the reviewer's feedback and the projects it belongs to).
- IDs: switch all `createId` calls to `createUniqueId` so two records made in the same millisecond can't collide.
- `getAppState()` keeps returning `{ users, projects, feedback, notifications }`, newest first, same shape.

### 1.7 Remove the JSON store
Delete `server/db/store.ts`, `data/store.json`, and `DATA_DIR`/`STORE_PATH` in `server/config/env.ts`. Remove `ensureStore()` from `server/app.ts`.

**Checks:**
- `bun run lint` passes.
- `bun run db:reset`, start the server, `bun run smoke` passes.
- After a fresh reset, `GET /api/state` deep-equals `scripts/baseline-state.json`. The only allowed differences are seeded feedback gaining `checkedByTeam: true`. List any other difference and explain it.
- Restart the server and confirm data written before the restart is still there.

---

## Phase 2: real sign-in (backend first)

Goal: users sign in with email and password, and the server decides who is acting. The frontend keeps working during the transition.

1. Add `password_hash` (nullable) to users, plus a **sessions** table: id, user_id → users (cascade), token_hash (unique), created_at, expires_at. Generate and run the migration.
2. Hash passwords with Node's built-in `crypto.scrypt` (with a random salt, compared using `timingSafeEqual`). No extra dependency.
3. Tokens: 32 random bytes, sent to the client once. Store only a SHA-256 hash. Sessions last 30 days. The client sends `Authorization: Bearer <token>`.
4. Endpoints:
   - `POST /api/auth/signup` {name, email, password (min 8), role?, bio?, primaryCraft?} → 201 `{ user, token }`. Duplicate email → 409.
   - `POST /api/auth/login` {email, password} → `{ user, token }`. Wrong details → 401 with one generic message.
   - `POST /api/auth/logout` → deletes the session.
   - `GET /api/auth/me` → `{ user }` (includes the user's own email).
5. Middleware in `server/middleware/auth.ts`: `optionalAuth` (sets `req.user` if the token is valid) and `requireAuth` (401 if not).
6. **Every write endpoint takes the actor from `req.user`**, not from the body (`actorId`, `authorId`, `reviewerId`, `reporterId`, `userId`). `PATCH /api/users/:id` only lets you update yourself (403 otherwise).
7. **Transition flag:** if `ALLOW_LEGACY_ACTOR_ID=true`, a request with no token may still use the old body ids, and the old `POST /api/auth/register` keeps working. Default it to **false**, and set it to true in local `.env` only until Phase 4 is done.
8. **Privacy fixes in `GET /api/state`:**
   - Never return `email`, `emailNotifications` or `password_hash` for users.
   - Return only the signed-in user's notifications (or none). In legacy mode with no token, keep today's behaviour.
   - Add `GET /api/notifications` (requires auth) for the current user's notifications.
9. Seed users get the password from `SEED_USER_PASSWORD` in `.env`, so the team can sign in as demo accounts.
10. Extend `scripts/smoke.ts`: signup, login, me, logout, the duplicate-email 409, the wrong-password 401, a write without a token (401 with legacy off), and marking someone else's project (403).

**Checks:** lint passes. Smoke passes with `ALLOW_LEGACY_ACTOR_ID=true` (old frontend flow) **and** with it false (token flow). The current frontend still works with the flag on.

---

## Phase 3: PRD gaps (backend)

1. **Notifications (PRD F7):**
   - `feedback_received`: to the project creator when someone else leaves feedback. "{name} left feedback on “{title}”."
   - `feedback_marked`: to the reviewer when their feedback is marked helpful or improved. "{creator} marked your feedback on “{title}”: Was helpful / Improved my work."
   - Never notify someone about their own action. Clearing a mark sends nothing. Update `NotificationType` in `src/types.ts`.
2. **Demo stats (PRD §13):** `GET /api/stats` returns, **excluding `checked_by_team` and seeded data** and the creator's own comments:
   - `totalFeedback`, `markedCount`, `markRate` (0 to 1), `helpfulCount`, `improvedCount`
   - `loopsClosed`: projects with at least one `improved` mark **or** an update linked to a feedback
   - `byCraft`: the same counts per craft
3. **AI (PRD F11):** make the model configurable with `GEMINI_MODEL` (keep the current value as the default and flag it if it fails). Test both AI endpoints with a real key. Without a key they must return the existing clear 503, and on failure the existing 502, never a crash.
4. Keep the level rule that needs marks from 2 different creators (`src/utils/reputation.ts`). The team has decided to keep it.

**Checks:** lint and smoke pass. Smoke now covers both new notification types and `/api/stats`.

---

## Phase 4: frontend wiring (only after Phases 1 to 3 are approved)

1. `src/api.ts`: one fetch helper that adds the `Authorization` header from `localStorage`, parses `{ error }`, and on 401 clears the token and opens the sign-in modal.
2. Replace the name-based sign-in in the auth modal (`src/components/Modals.tsx`) with sign up and log in (email + password). Load the current user from `GET /api/auth/me` on start. This is also how the frontend detects an expired session: `GET /api/state` treats an invalid or expired token as no token, so on load call `GET /api/auth/me` and clear the stored token if it returns 401.
3. Remove `actorId`, `authorId`, `reviewerId`, `reporterId` and `userId` from every request body in `src/App.tsx`.
4. Show the two new notification types in `src/components/Navbar.tsx`.
5. Show a small **"Checked by team"** label on seeded feedback, and next to seeded points on profiles.
6. Load the signed-in user's own `email` and `emailNotifications` from `GET /api/auth/me`, not from `GET /api/state`. **This must be done before the flag is turned off:** without a token and with the flag false, `/api/state` strips them for every user, and saving Settings would otherwise clear the stored email.
7. Then set `ALLOW_LEGACY_ACTOR_ID=false` everywhere and confirm the whole app works.

**Checks:** lint and `bun run build` pass. Manual run-through: sign up, post a project, a second user leaves feedback, the creator gets a notification, marks it, and the reviewer gets a notification and sees the points on their profile.

### 4.1 Project deletion (soft delete; added during Phase 4)

1. Migration: `deleted_at` (nullable timestamptz) on `projects`.
2. `DELETE /api/projects/:id`: creator only (403 otherwise); sets `deleted_at`. Deleting twice returns 404.
3. Deleted projects disappear for everyone, including the creator: they are left out of `/api/state` and every project lookup. Feedback on them, notifications pointing to them, posting an update to them, and marking feedback on them all return 404.
4. Reviewers keep their points: reputation still counts marks on deleted projects. `/api/state` still sends that feedback, with the project content stripped (no body, next step, pin, mentions or reports) and `projectDeleted: true`. It also carries `projectAuthorId`, so the level rule (marks from 2 different creators) still counts the deleted project's creator. The profile timeline shows "Review on a deleted project", with no link.
5. Stats keep counting deleted projects, since the activity was real.
6. Frontend: a **Delete project** button in the creator controls, with a confirm dialog: "This removes the project for everyone. Reviewers keep the points they earned from it." After deleting, go back to the feed and show a toast.

### 4.2 Remove sample projects (added during Phase 4)

1. Remove the "add sample projects" option from the frontend (My Projects empty state). Replace it with a short prompt to post your first project.
2. Remove `POST /api/demo/seed-for-user` and its controller, service and route, plus `createDemoProjectsForUser` in `server/db/seed.ts`. Keep the main seed. Keep `is_seeded` and the stats rules.

**Checks:** lint, build and smoke pass. Smoke covers the delete flow (403 for a non-creator, 404 on a second delete, 404s on every write after delete, the stripped feedback in `/api/state`, points kept, stats unchanged).

### 4.3 Forgot password (added during Phase 4)

1. Migration: a `password_resets` table (`id`, `user_id`, `token_hash` unique, `created_at`, `expires_at`, `used_at`). Only a SHA-256 hash of each token is stored, like sessions.
2. `POST /api/auth/forgot-password` `{ email }`: always answers 200 with the same `{ ok, message }`, whether or not the email has an account, and never echoes the email. For an account it creates a token valid for **1 hour** and emails a link to `APP_URL/#reset-password/<token>` (in the hash, so the token never reaches a server log). At most **3 links per account per hour**: after that the answer is the same but no email is sent. A missing or malformed email is a 400.
3. `POST /api/auth/reset-password` `{ token, password }`: the token works **once**. It sets the new password (same rules as sign up), marks every unused link of that account as used, and **ends every session** of the account. An unknown, expired or used token is a 400.
4. Frontend: a "Forgot password?" link in the log in form, a reset page at `#reset-password/<token>`, and a show/hide toggle on every password field. After a reset, the user is signed out and the log in modal opens.

### 4.5 Images on Vercel Blob (added before the first deploy)

1. `POST /api/uploads` uses `handleUpload` from `@vercel/blob/client`. `onBeforeGenerateToken` runs `requireActor` and requires a signed-in user, allows only `image/jpeg`, `image/png` and `image/webp`, at most 5 MB, under `projects/`, with a random suffix. `onUploadCompleted` is not used (it doesn't run on localhost). Without `BLOB_READ_WRITE_TOKEN` the route answers 503.
2. Frontend (post-project and post-update forms): check type and 5 MB, resize to at most 1600 px wide in the browser (this also strips metadata such as GPS), upload with `upload()` from `@vercel/blob/client` when the form is submitted, and send only the returned URL as `imageUrl`.
3. Backend: `imageUrl` must be an `https://` URL or a `/images/...` path; a `data:` URL is a 400. The JSON body limit is 100 KB; oversized or malformed bodies get a JSON `{ error }` (413 / 400).
4. Seed images moved from `src/assets/images/` to `public/images/`; paths in `server/db/seed.ts` and the sample picker are `/images/...` (the `/src/...` paths don't exist in a production build).

**Checks:** lint, build and smoke pass. Smoke covers the upload token (401 without sign-in, 400 for a bad path, a real upload when the server has a Blob token), `data:` URLs refused, a body over 100 KB refused, and `/api/state` staying small with no inline images.

### 4.4 Email off the request path, and error toasts (added during Phase 4)

1. A mark sends **one** achievement email listing everything that mark unlocked (it used to send one per achievement).
2. One nodemailer transporter, created on first use and reused.
3. Emails are sent in the background after the response (`server/utils/background.ts`), so a mark doesn't wait for SMTP. Target: a mark request under 1 second.
4. A mark makes fewer database queries: 7 to 11, down from 19 (one joined query for the reviewer's reputation, one for the feedback and its project, the mark update returns the row). Measured locally against Neon us-east-1 (~220 ms per round trip): about 4 s for a mark that unlocks achievements, down from about 9 s. The 1-second target is checked in Phase 5, where the function runs next to the database.
5. Actions with no form to show an error in (mark, hide, report, post update, tag reviewers, apply the AI description, notifications) show an error toast with the server's message. A form that fails keeps what was typed.

**Checks:** lint, build and smoke pass. Smoke covers forgot password (same answer for known and unknown emails, invisible rate limit, 400s for bad input and bad tokens). A local end-to-end run covers a real reset: single use, expiry, sessions ended, login with the new password.

---

## Phase 5: deploy to Vercel with Neon

1. Database: the existing Neon project's **main** branch (no Marketplace integration). Set on Vercel: `DATABASE_URL` (main, direct), `DATABASE_URL_POOLED` (main, pooled; the app connects through it) and `DB_POOL_MAX=1`. The function runs in `iad1` (`regions` in `vercel.json`), next to Neon in us-east-1.
2. `server/app.ts` must not load Vite in production: move the Vite import inside the development branch (dynamic `import('vite')`).
3. Express runs on Vercel as one function: add an entry that **exports** the Express app (no `listen`). Keep `server/index.ts` with `listen` for local dev. Vercel builds the frontend with `vite build` and serves it statically. `/api/*` goes to the Express function. Add `vercel.json` only if the zero-config detection doesn't route correctly, and test with a preview deployment.
4. Run `bun run db:migrate` against the production database, then `bun run db:seed` once (run by the owner from their machine; check the host first).
5. Environment variables on Vercel: `DATABASE_URL`, `DATABASE_URL_POOLED`, `DB_POOL_MAX=1`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `APP_URL`, `SMTP_*` and `EMAIL_FROM` (optional), `BLOB_READ_WRITE_TOKEN`, `SEED_USER_PASSWORD`, `ALLOW_LEGACY_ACTOR_ID=false`.
6. Emails are sent in the background after the response (`runInBackground` in `server/utils/background.ts`). On Vercel a function may be stopped once it has responded, so `runInBackground` must pass the work to `waitUntil` from `@vercel/functions` (add the package). Check on a preview deployment that a mark still answers in under 1 second and the achievement email arrives, and the same for a reset email.

7. Deploys come from the owner's machine with the Vercel CLI, not from GitHub: `bunx vercel` for a preview, `bunx vercel --prod` for production. The whole app is one Vercel project (`vercel.json`). `.vercelignore` keeps `.env`, `.env.*`, `node_modules`, `dist`, `data` and `scripts/baseline-state.json` out of the upload; `.vercel/` (the CLI link) is in `.gitignore`. GitHub holds the code for the team.

**Checks:** a preview deployment passes `bun run smoke` with `BASE_URL` set to the preview URL. Data persists across redeploys.

**Done in code (on `feat/phase-5-vercel`):**
- Step 2: `server/app.ts` imports Vite only in development. `createApiApp()` is the API alone; `createApp()` adds the frontend for local use.
- Step 3: `api/index.ts` exports the API app. `vercel.json` sets the Vite framework, `bun run build`, output `dist`, and rewrites `/api/(.*)` to the function. It is needed because Vercel's zero-config Express ignores `express.static` and doesn't know about a Vite build.
- Relative imports in `server/` (and `src/utils/reputation.ts`) end in `.js`. Vercel compiles the function file by file without bundling, and with `"type": "module"` Node needs the extension. A local check (transpile without bundling, run with plain Node, `NODE_ENV=production`) answers `/api/stats` and `/api/state`.
- Step 6: `runInBackground` hands its work to `waitUntil` (`@vercel/functions`). Outside Vercel it does nothing.
- To confirm on the preview: Express sees the original path after the rewrite (smoke covers every route), a mark answers in under 1 second, and the achievement and reset emails arrive.

**Test data on main:** never run tests against main or a deployment that uses it. To remove test data that got there anyway, the owner runs `scripts/cleanup-test-data.ts` (`bun run db:cleanup-tests`). It lists the test accounts and projects and every count, deletes only after `yes`, and never touches seeded users and projects or `checked_by_team` feedback:

```bash
read -rs MAIN_URL; echo
node -e 'console.log(new URL(process.argv[1]).hostname)' "$MAIN_URL"   # must be main's host
DATABASE_URL="$MAIN_URL" DATABASE_URL_POOLED= bun run db:cleanup-tests
unset MAIN_URL
```

**Request size:** Vercel functions accept request and response bodies up to 4.5 MB. Images used to be stored inline as base64, so `/api/state` (which returns every project) would soon pass that cap. Fixed in Phase 4.5: images go to Vercel Blob and only URLs are stored.

---

## After the hackathon

1. **Separate Blob store for dev.** Dev and production share one Vercel Blob store, so local test uploads land in the production store. Create a dev store and use its `BLOB_READ_WRITE_TOKEN` in local `.env`.
2. **Remove leftover test uploads.** Add a step to `scripts/cleanup-test-data.ts` that deletes test uploads no project uses (`projects/smoke-…`, `projects/name-…` from local runs). Today the script only deletes images of the test projects it removes.

---

## Out of scope

Rounds, "I agree", credits, case studies, AI previews, review circles, the two-mode home page, video uploads, likes/upvotes/follower counts, and a ranked feed.
