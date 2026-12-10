import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { MIN_PASSWORD_LENGTH } from './Modals';
import { PasswordInput } from './PasswordInput';

interface ResetPasswordViewProps {
  /** Sets the new password; throws with the server's message if the link is bad. */
  onReset: (password: string) => Promise<void>;
  /** Opens the log in modal at "Forgot password?" to ask for a new link. */
  onRequestNewLink: () => void;
  onCancel: () => void;
}

const INPUT_CLASS =
  'w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] placeholder:text-[#7B7058] focus:bg-white focus:outline-none focus:border-[#111111]';

/** The page a reset email links to (#reset-password/<token>). */
export function ResetPasswordView({ onReset, onRequestNewLink, onCancel }: ResetPasswordViewProps) {
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [linkDead, setLinkDead] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onReset(password);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reset the password.';
      setError(message);
      setLinkDead(/link/i.test(message));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="bg-[#FBF5E3] rounded-[28px] border border-[#E2D4AE] p-6 sm:p-8">
        <div className="w-10 h-10 rounded-full bg-[#EADCB8] text-[#111111] flex items-center justify-center mb-4">
          <KeyRound className="w-5 h-5" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-[#111111] tracking-tight">Choose a new password</h1>
        <p className="text-sm text-[#5E543E] mt-1 mb-6">
          After you save it, you're logged out everywhere. Log in again with the new password.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="reset-password" className="block text-sm font-medium text-[#111111] mb-1.5">
              New password
            </label>
            <PasswordInput
              id="reset-password"
              value={password}
              onChange={setPassword}
              placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
              autoComplete="new-password"
              className={INPUT_CLASS}
            />
          </div>

          {error && (
            <div role="alert" className="text-sm text-[#A94438]">
              <p>{error}</p>
              {linkDead && (
                <button
                  type="button"
                  onClick={onRequestNewLink}
                  className="mt-1 font-medium text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
                >
                  Send me a new link
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-[#5E543E] hover:text-[#111111] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save new password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
