import type { Request, Response } from 'express';
import { ALLOW_LEGACY_ACTOR_ID } from '../config/env';
import { LoginInput, login, logout, signup, SignupInput } from '../services/auth.service';
import { RegisterInput, registerUser } from '../services/user.service';
import { HttpError } from '../utils/HttpError';

export async function postSignup(req: Request, res: Response) {
  const result = await signup(req.body as SignupInput);
  res.status(201).json(result);
}

export async function postLogin(req: Request, res: Response) {
  const result = await login(req.body as LoginInput);
  res.json(result);
}

/** Ends the current session (requireAuth guarantees one). */
export async function postLogout(req: Request, res: Response) {
  await logout(req.sessionId!);
  res.json({ ok: true });
}

/** The signed-in user, including their own email. */
export function getMe(req: Request, res: Response) {
  res.json({ user: req.user });
}

/**
 * Legacy name-only sign-in: signs in by name, or creates the user (201) if the
 * name is new. Only available while ALLOW_LEGACY_ACTOR_ID=true.
 */
export async function register(req: Request, res: Response) {
  if (!ALLOW_LEGACY_ACTOR_ID) {
    throw new HttpError(
      410,
      'Name-only sign-in has been replaced. Sign up or log in with your email and password.'
    );
  }
  const { user, created } = await registerUser(req.body as RegisterInput);
  res.status(created ? 201 : 200).json({ user });
}
