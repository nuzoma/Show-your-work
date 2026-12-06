import { Craft } from '../../src/types';
import { ensureStore, saveStore } from '../db/store';
import { User, UserModel } from '../models/user.model';
import { getInitials, pickAvatarPalette } from '../utils/avatar';
import { HttpError } from '../utils/HttpError';
import { createId } from '../utils/ids';
import { isCraft, isValidEmail } from '../utils/validation';

const DEFAULT_ROLE = 'Creator & Reviewer';
const DEFAULT_BIO = 'Sharing finished work and giving thoughtful, actionable critique.';
const DEFAULT_CRAFT: Craft = 'UI/UX';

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

function cleanEmailInput(email: string): string {
  const cleanEmail = email.trim().toLowerCase().slice(0, 120);
  if (cleanEmail && !isValidEmail(cleanEmail)) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  return cleanEmail;
}

/**
 * Signs a user in by name, creating the account if no user has that name yet.
 * `created` tells the caller whether a new user was made.
 */
export function registerUser(input: RegisterInput): { user: User; created: boolean } {
  const { name, email, role, bio, primaryCraft } = input;

  if (!name || !name.trim()) {
    throw new HttpError(400, 'Name is required.');
  }
  const cleanEmail = cleanEmailInput(email || '');

  const store = ensureStore();
  const cleanName = name.trim().slice(0, 60);
  const existing = UserModel.findByName(store, cleanName);
  if (existing) {
    return { user: existing, created: false };
  }

  const palette = pickAvatarPalette(UserModel.count(store));
  const newUser: User = {
    id: createId('user'),
    name: cleanName,
    email: cleanEmail || undefined,
    emailNotifications: true,
    unlockedAchievementIds: [],
    role: (role || DEFAULT_ROLE).trim().slice(0, 60),
    bio: (bio || DEFAULT_BIO).trim().slice(0, 240),
    primaryCraft: isCraft(primaryCraft) ? primaryCraft : DEFAULT_CRAFT,
    avatarInitials: getInitials(cleanName),
    avatarBg: palette.bg,
    avatarText: palette.text,
    joinedAt: new Date().toISOString(),
  };

  UserModel.insert(store, newUser);
  saveStore(store);
  return { user: newUser, created: true };
}

export function updateUser(id: string, input: UpdateUserInput): User {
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

  const store = ensureStore();
  const user = UserModel.findById(store, id);
  if (!user) {
    throw new HttpError(404, 'User not found.');
  }

  if (name !== undefined) {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new HttpError(400, 'Name cannot be empty.');
    }
    user.name = trimmed.slice(0, 60);
    user.avatarInitials = getInitials(user.name);
  }
  if (email !== undefined) {
    user.email = cleanEmailInput(email) || undefined;
  }
  if (emailNotifications !== undefined) {
    user.emailNotifications = Boolean(emailNotifications);
  }
  if (role !== undefined) {
    user.role = role.trim().slice(0, 60) || DEFAULT_ROLE;
  }
  if (bio !== undefined) {
    user.bio = bio.trim().slice(0, 240);
  }
  if (primaryCraft && isCraft(primaryCraft)) {
    user.primaryCraft = primaryCraft;
  }
  if (avatarBg && avatarText) {
    user.avatarBg = avatarBg;
    user.avatarText = avatarText;
  }

  saveStore(store);
  return user;
}
