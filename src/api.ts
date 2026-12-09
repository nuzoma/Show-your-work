/**
 * One place for talking to the API. Adds the session token from localStorage,
 * turns `{ error }` responses into thrown errors, and handles expired
 * sessions: a 401 on a request that carried a token clears the token and
 * calls the handler App registers (which signs out and opens the sign-in modal).
 */

const TOKEN_KEY = 'syw_session_token';

export function getToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY) || null;
}

export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
}

let unauthorizedHandler: (() => void) | null = null;

/** App registers what to do when the session has expired. */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Clear the token on 401 but don't call the handler (used for the start-up /me check). */
  quiet401?: boolean;
}

export async function api<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(path, {
      method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection.');
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string };

  if (!res.ok) {
    // A 401 on a request that sent a token means the session is gone. A 401
    // without one (e.g. a wrong password at login) is just an error.
    if (res.status === 401 && token) {
      clearToken();
      if (!options.quiet401) unauthorizedHandler?.();
    }
    throw new ApiError(res.status, data.error || `Request failed (${res.status}).`);
  }
  return data as T;
}
