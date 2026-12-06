/**
 * An error that maps directly to an HTTP response of the shape
 * `{ error: message }` with the given status code.
 * Services throw it; middleware/errorHandler turns it into the response.
 */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}
