import { Craft } from '../../src/types.js';
import { User, UserChanges, UserModel } from '../models/user.model.js';
import { getInitials, pickAvatarPalette } from '../utils/avatar.js';
import { isUniqueViolation } from '../utils/dbErrors.js';
import { HttpError } from '../utils/HttpError.js';
import { createUniqueId } from '../utils/ids.js';
import { isCraft, isValidEmail } from '../utils/validation.js';

const DEFAULT_ROLE = 'Creator & Reviewer';
const DEFAULT_BIO = 'Sharing finished work and giving thoughtful, actionable critique.';
const DEFAULT_CRAFT: Craft = 'UI/UX';
const EMAIL_TAKEN = 'An account with this email already exists.';

export interface RegisterInput {
  name?: string;
  email?: string;
  role?: string;
  bio?: string;
  primaryCraft?: Craft;
}

export interface UpdateUserInput {
  name?: string;
  email?: string;
  emailNotifications?: boolean;
  role?: string;
  bio?: string;
  primaryCraft?: Craft;
  avatarBg?: string;
  avatarText?: string;
}

export function cleanEmailInput(email: string): string {
  const cleanEmail = email.trim().toLowerCase().slice(0, 120);
  if (cleanEmail && !isValidEmail(cleanEmail)) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  return cleanEmail;
}

/** Runs a write and turns a duplicate-email error into a 409. */
export async function withEmailConflict<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (err) {
    if (isUniqueViolation(err, 'users_email_unique')) {
      throw new HttpError(409, EMAIL_TAKEN);
    }
    throw err;
  }
}

/**
 * Signs a user in by name, creating the account if no user has that name yet.
 * `created` tells the caller whether a new user was made.
 */
export async function registerUser(
  input: RegisterInput
): Promise<{ user: User; created: boolean }> {
  const { name, email, role, bio, primaryCraft } = input;

  if (!name || !name.trim()) {
    throw new HttpError(400, 'Name is required.');
  }
  const cleanEmail = cleanEmailInput(email || '');

  const cleanName = name.trim().slice(0, 60);
  const existing = await UserModel.findByName(cleanName);
  if (existing) {
    return { user: existing, created: false };
  }

  const newUser = await buildNewUser({ name: cleanName, email: cleanEmail, role, bio, primaryCraft });
  const user = await withEmailConflict(() => UserModel.insert(newUser));
  return { user, created: true };
}

/**
 * Builds (but does not save) a new user with the app's defaults.
 * `name` and `email` must already be cleaned.
 */
export async function buildNewUser(input: {
  name: string;
  email: string;
  role?: string;
  bio?: string;
  primaryCraft?: Craft;
}): Promise<User> {
  const palette = pickAvatarPalette(await UserModel.count());
  return {
    id: createUniqueId('user'),
    name: input.name,
    email: input.email || undefined,
    emailNotifications: true,
    unlockedAchievementIds: [],
    role: (input.role || DEFAULT_ROLE).trim().slice(0, 60),
    bio: (input.bio || DEFAULT_BIO).trim().slice(0, 240),
    primaryCraft: isCraft(input.primaryCraft) ? input.primaryCraft : DEFAULT_CRAFT,
    avatarInitials: getInitials(input.name),
    avatarBg: palette.bg,
    avatarText: palette.text,
    joinedAt: new Date().toISOString(),
  };
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<User> {
  const {
    name,
    email,
    emailNotifications,
    role,
    bio,
    primaryCraft,
    avatarBg,
    avatarText,
  } = input;

  const user = await UserModel.findById(id);
  if (!user) {
    throw new HttpError(404, 'User not found.');
  }

  const changes: UserChanges = {};
  if (name !== undefined) {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new HttpError(400, 'Name cannot be empty.');
    }
    changes.name = trimmed.slice(0, 60);
    changes.avatarInitials = getInitials(changes.name);
  }
  if (email !== undefined) {
    changes.email = cleanEmailInput(email) || undefined;
  }
  if (emailNotifications !== undefined) {
    changes.emailNotifications = Boolean(emailNotifications);
  }
  if (role !== undefined) {
    changes.role = role.trim().slice(0, 60) || DEFAULT_ROLE;
  }
  if (bio !== undefined) {
    changes.bio = bio.trim().slice(0, 240);
  }
  if (primaryCraft && isCraft(primaryCraft)) {
    changes.primaryCraft = primaryCraft;
  }
  if (avatarBg && avatarText) {
    changes.avatarBg = avatarBg;
    changes.avatarText = avatarText;
  }

  return withEmailConflict(() => UserModel.update(id, changes));
}
