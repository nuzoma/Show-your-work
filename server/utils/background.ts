/**
 * Runs work after the response has been sent, such as sending email.
 *
 * It starts on the next turn of the event loop, after the controller has
 * called res.json(), so the request never waits for it. Errors are logged on
 * the server and never reach the client.
 *
 * On Vercel (Phase 5) this must hand the promise to `waitUntil` from
 * `@vercel/functions`, or the function may be stopped before the work ends.
 */
export function runInBackground(label: string, task: () => Promise<unknown>): void {
  setImmediate(() => {
    task().catch((err) => {
      console.error(`Background task failed (${label}):`, err);
    });
  });
}
