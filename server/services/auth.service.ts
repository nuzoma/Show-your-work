import { Craft } from '../../src/types.js';
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  PASSWORD_RESET_MAX_PER_HOUR,
  PASSWORD_RESET_TTL_MS,
  SESSION_TTL_MS,
} from '../config/env.js';
import { db } from '../db/client.js';
import { PasswordResetModel } from '../models/password-reset.model.js';
import { SessionModel } from '../models/session.model.js';
import { User, UserModel } from '../models/user.model.js';
import { HttpError } from '../utils/HttpError.js';
import { createUniqueId } from '../utils/ids.js';
import { getDummyHash, hashPassword, verifyPassword } from '../utils/password.js';
import { runInBackground } from '../utils/background.js';
import { createResetToken, createSessionToken, hashToken } from '../utils/tokens.js';
import { sendPasswordResetEmail } from './mail.service.js';
import { buildNewUser, cleanEmailInput, withEmailConflict } from './user.service.js';

const BAD_CREDENTIALS = 'Incorrect email or password.';

/** The same answer whether or not the email has an account. */
export const RESET_REQUESTED_MESSAGE =
  "If an account uses that email, we've sent it a link to reset the password. The link works for 1 hour.";
const INVALID_RESET_LINK = 'This reset link is invalid, expired or already used. Ask for a new one.';

export interface SignupInput {
  name?: string;
  email?: string;
  password?: string;
  role?: string;
  bio?: string;
  primaryCraft?: Craft;
}

export interface LoginInput {
  email?: string;
  password?: string;
}

export interface AuthResult {
  user: User;
  /** Sent to the client once; only its hash is stored. */
  token: string;
}

function checkPasswordRules(password: unknown): string {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new HttpError(400, `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`);
  }
  return password;
}

/** Starts a session for the user and returns the raw token. */
async function startSession(userId: string): Promise<string> {
  const { token, tokenHash } = createSessionToken();
  await SessionModel.create({
    id: createUniqueId('sess'),
    userId,
    tokenHash,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  return token;
}

export async function signup(input: SignupInput): Promise<AuthResult> {
  const name = input.name?.trim();
  if (!name) {
    throw new HttpError(400, 'Name is required.');
  }
  const email = cleanEmailInput(input.email || '');
  if (!email) {
    throw new HttpError(400, 'Email is required.');
  }
  const password = checkPasswordRules(input.password);

  // Checked up front for a fast, clear answer; the unique index is the real guard.
  if (await UserModel.emailExists(email)) {
    throw new HttpError(409, 'An account with this email already exists.');
  }

  const passwordHash = await hashPassword(password);
  const newUser = await buildNewUser({
    name: name.slice(0, 60),
    email,
    role: input.role,
    bio: input.bio,
    primaryCraft: input.primaryCraft,
  });

  const user = await withEmailConflict(() => UserModel.insert(newUser, db, passwordHash));
  const token = await startSession(user.id);
  return { user, token };
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  if (!email || !password) {
    throw new HttpError(401, BAD_CREDENTIALS);
  }

  const found = await UserModel.findCredentialsByEmail(email);
  // Always run one password check so unknown emails take as long as wrong passwords.
  const ok = await verifyPassword(
    password.slice(0, MAX_PASSWORD_LENGTH),
    found?.passwordHash ?? (await getDummyHash())
  );
  if (!found || !found.passwordHash || !ok) {
    throw new HttpError(401, BAD_CREDENTIALS);
  }

  await SessionModel.deleteExpiredForUser(found.user.id);
  const token = await startSession(found.user.id);
  return { user: found.user, token };
}

export async function logout(sessionId: string): Promise<void> {
  await SessionModel.deleteById(sessionId);
}

/** The signed-in user for a raw token, or undefined if it is unknown or expired. */
export async function getSessionByToken(
  token: string
): Promise<{ sessionId: string; user: User } | undefined> {
  return SessionModel.findValidByTokenHash(hashToken(token));
}

/**
 * Forgot password. Always answers the same way (the controller sends
 * RESET_REQUESTED_MESSAGE), so it doesn't reveal whether an email has an
 * account. For an account, it stores a 1-hour single-use token (hash only)
 * and emails the link in the background. After PASSWORD_RESET_MAX_PER_HOUR
 * links in an hour, further requests send nothing.
 */
export async function requestPasswordReset(input: { email?: unknown }): Promise<void> {
  const email = cleanEmailInput(typeof input.email === 'string' ? input.email : '');
  if (!email) {
    throw new HttpError(400, 'Email is required.');
  }

  const found = await UserModel.findCredentialsByEmail(email);
  if (!found) return;

  const issued = await db.transaction(async (tx) => {
    // Lock the user row so parallel requests can't get past the hourly limit.
    const user = await UserModel.findById(found.user.id, tx, { forUpdate: true });
    if (!user) return null;
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    if ((await PasswordResetModel.countSince(user.id, hourAgo, tx)) >= PASSWORD_RESET_MAX_PER_HOUR) {
      return null;
    }
    const { token, tokenHash } = createResetToken();
    await PasswordResetModel.create(
      {
        id: createUniqueId('reset'),
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
      tx
    );
    return { user, token };
  });

  if (issued) {
    runInBackground('password reset email', () =>
      sendPasswordResetEmail({
        recipient: issued.user,
        token: issued.token,
        expiresInMinutes: Math.round(PASSWORD_RESET_TTL_MS / 60000),
      })
    );
  }
}

/**
 * Sets a new password from a reset link. The link (and any other unused link
 * of the same account) stops working, and every session of the account ends,
 * so the user logs in again with the new password.
 */
export async function resetPassword(input: { token?: unknown; password?: unknown }): Promise<void> {
  const token = typeof input.token === 'string' ? input.token.trim() : '';
  if (!token || token.length > 200) {
    throw new HttpError(400, INVALID_RESET_LINK);
  }
  const password = checkPasswordRules(input.password);
  const tokenHash = hashToken(token);

  // Checked before hashing, so a bad link doesn't cost a slow hash.
  if (!(await PasswordResetModel.findUsable(tokenHash))) {
    throw new HttpError(400, INVALID_RESET_LINK);
  }
  const passwordHash = await hashPassword(password);

  await db.transaction(async (tx) => {
    // Locked and checked again: two requests with the same link can't both succeed.
    const reset = await PasswordResetModel.findUsable(tokenHash, tx, { forUpdate: true });
    if (!reset) {
      throw new HttpError(400, INVALID_RESET_LINK);
    }
    await UserModel.setPasswordHash(reset.userId, passwordHash, tx);
    await PasswordResetModel.useAllForUser(reset.userId, tx);
    await SessionModel.deleteAllForUser(reset.userId, tx);
  });
}
