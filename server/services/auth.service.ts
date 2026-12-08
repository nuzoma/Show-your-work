import { Craft } from '../../src/types';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, SESSION_TTL_MS } from '../config/env';
import { db } from '../db/client';
import { SessionModel } from '../models/session.model';
import { User, UserModel } from '../models/user.model';
import { HttpError } from '../utils/HttpError';
import { createUniqueId } from '../utils/ids';
import { getDummyHash, hashPassword, verifyPassword } from '../utils/password';
import { createSessionToken, hashToken } from '../utils/tokens';
import { buildNewUser, cleanEmailInput, withEmailConflict } from './user.service';

const BAD_CREDENTIALS = 'Incorrect email or password.';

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
