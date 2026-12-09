import { waitUntil } from '@vercel/functions';

/**
 * Runs work after the response has been sent, such as sending email.
 *
 * The task starts on the next turn of the event loop, after the controller
 * has called res.json(), so the request never waits for it. Errors are logged
 * on the server and never reach the client.
 *
 * On Vercel a function may be stopped once it has responded; `waitUntil`
 * keeps it alive until the task settles. It is called here, while the
 * request is still being handled, because that is where Vercel's request
 * context is available. Outside Vercel it does nothing.
 */
export function runInBackground(label: string, task: () => Promise<unknown>): void {
  const work = new Promise<void>((resolve) => setImmediate(resolve))
    .then(task)
    .catch((err) => {
      console.error(`Background task failed (${label}):`, err);
    });
  waitUntil(work);
}
