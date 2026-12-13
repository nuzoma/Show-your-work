import React, { useEffect, useState } from 'react';
import { ChevronLeft, Check, LogOut } from 'lucide-react';
import { CRAFTS, Craft, Feedback, Project, User } from '../types';

const AVATAR_SWATCHES = [
  { label: 'Sky', bg: '#DBEAFE', text: '#1D4ED8' },
  { label: 'Mint', bg: '#D1FAE5', text: '#047857' },
  { label: 'Lavender', bg: '#EDE9FE', text: '#5B21B6' },
  { label: 'Peach', bg: '#FFEDD5', text: '#C2410C' },
  { label: 'Rose', bg: '#FFE4E6', text: '#BE123C' },
];

interface SettingsViewProps {
  currentUser: User;
  projects: Project[];
  feedback: Feedback[];
  users: User[];
  onSaveProfile: (payload: {
    name: string;
    email: string;
    emailNotifications: boolean;
    role: string;
    bio: string;
    primaryCraft: Craft;
    avatarBg: string;
    avatarText: string;
  }) => Promise<void>;
  onUnhideFeedback: (feedbackId: string) => Promise<void>;
  onSignOut: () => void;
  onBack: () => void;
  onOpenProject: (projectId: string) => void;
}

export function SettingsView({
  currentUser,
  projects,
  feedback,
  users,
  onSaveProfile,
  onUnhideFeedback,
  onSignOut,
  onBack,
  onOpenProject,
}: SettingsViewProps) {
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email || '');
  const [emailNotifications, setEmailNotifications] = useState(
    currentUser.emailNotifications !== false
  );
  const [role, setRole] = useState(currentUser.role);
  const [bio, setBio] = useState(currentUser.bio);
  const [primaryCraft, setPrimaryCraft] = useState<Craft>(currentUser.primaryCraft);
  const [avatarBg, setAvatarBg] = useState(currentUser.avatarBg);
  const [avatarText, setAvatarText] = useState(currentUser.avatarText);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  useEffect(() => {
    setName(currentUser.name);
    setEmail(currentUser.email || '');
    setEmailNotifications(currentUser.emailNotifications !== false);
    setRole(currentUser.role);
    setBio(currentUser.bio);
    setPrimaryCraft(currentUser.primaryCraft);
    setAvatarBg(currentUser.avatarBg);
    setAvatarText(currentUser.avatarText);
  }, [currentUser]);

  const myProjectIds = new Set(
    projects.filter((p) => p.authorId === currentUser.id).map((p) => p.id)
  );
  const hiddenCommentsOnMyProjects = feedback.filter(
    (f) => f.hidden && myProjectIds.has(f.projectId)
  );
  const userMap = new Map(users.map((u) => [u.id, u]));
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Display name is required.');
      return;
    }
    setSaving(true);
    setError('');
    setSavedNotice(false);
    try {
      await onSaveProfile({
        name: name.trim(),
        email: email.trim(),
        emailNotifications,
        role: role.trim(),
        bio: bio.trim(),
        primaryCraft,
        avatarBg,
        avatarText,
      });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError('');
    try {
      onSignOut();
    } catch (err) {
      setSignOutError(err instanceof Error ? err.message : 'Cannot log out.');
      setSigningOut(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2.5 text-sm font-medium text-[#3F392C] hover:text-[#111111] cursor-pointer group"
      >
        <span className="w-10 h-10 rounded-full bg-[#EADCB8] group-hover:bg-[#DFCE9F] text-[#111111] inline-flex items-center justify-center transition-colors">
          <ChevronLeft className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
        </span>
        <span>Back to Feed</span>
      </button>

      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#111111] tracking-[-0.025em]">
          Profile &amp; Account Settings
        </h1>
        <p className="text-sm text-[#5E543E] mt-1">
          Update how your name, role, and bio appear on your projects and reviewer credential page.
        </p>
      </div>

      {/* Edit Public Profile */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#FBF5E3] rounded-[28px] p-6 sm:p-7 border border-[#E2D4AE] space-y-5"
      >
        <div className="flex items-center gap-4">
          <span
            className="w-14 h-14 rounded-full border border-[#DFCE9F] flex items-center justify-center font-display text-lg font-semibold shrink-0"
            style={{ backgroundColor: avatarBg, color: avatarText }}
          >
            {name
              .trim()
              .split(/\s+/)
              .map((s) => s[0])
              .join('')
              .slice(0, 2)
              .toUpperCase() || currentUser.avatarInitials}
          </span>
          <div>
            <div className="text-xs font-semibold text-[#7B7058] mb-2">
              Avatar Color
            </div>
            <div className="flex items-center gap-2">
              {AVATAR_SWATCHES.map((swatch) => {
                const selected = avatarBg === swatch.bg;
                return (
                  <button
                    key={swatch.label}
                    type="button"
                    aria-label={`Select ${swatch.label} avatar color`}
                    onClick={() => {
                      setAvatarBg(swatch.bg);
                      setAvatarText(swatch.text);
                    }}
                    className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                      selected
                        ? 'border-[#111111] scale-110'
                        : 'border-[#DFCE9F] hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.bg }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="settings-name"
              className="block text-sm font-medium text-[#111111] mb-1.5"
            >
              Display Name
            </label>
            <input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] focus:bg-white focus:outline-none focus:border-[#111111]"
              required
            />
          </div>

          <div>
            <label
              htmlFor="settings-role"
              className="block text-sm font-medium text-[#111111] mb-1.5"
            >
              Role / Title
            </label>
            <input
              id="settings-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g., Product Designer"
              className="w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] focus:bg-white focus:outline-none focus:border-[#111111]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="settings-email"
              className="block text-sm font-medium text-[#111111] mb-1.5"
            >
              Email for Achievement Alerts
            </label>
            <input
              id="settings-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] focus:bg-white focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div>
            <label
              htmlFor="settings-craft"
              className="block text-sm font-medium text-[#111111] mb-1.5"
            >
              Primary Craft
            </label>
            <select
              id="settings-craft"
              value={primaryCraft}
              onChange={(e) => setPrimaryCraft(e.target.value as Craft)}
              className="w-full px-4 py-2.5 rounded-full bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] focus:bg-white focus:outline-none focus:border-[#111111]"
            >
              {CRAFTS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-sm text-[#3F392C] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={emailNotifications}
            onChange={(e) => setEmailNotifications(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-[#DFCE9F] accent-[#111111]"
          />
          <span>
            Send me an email when I unlock a new reviewer achievement or tier badge.
          </span>
        </label>

        <div>
          <label
            htmlFor="settings-bio"
            className="block text-sm font-medium text-[#111111] mb-1.5"
          >
            Bio
          </label>
          <textarea
            id="settings-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-4 py-3 rounded-2xl bg-[#F5E9C8]/55 border border-[#DFCE9F] text-sm text-[#111111] focus:bg-white focus:outline-none focus:border-[#111111] resize-none"
          />
        </div>

        {error && <p className="text-sm text-[#B91C1C]">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E2D4AE]">
          {savedNotice ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B4D32]">
              <Check className="w-4 h-4" />
              <span>Changes saved</span>
            </span>
          ) : (
            <span className="text-xs text-[#7B7058]">
              Your profile is public to help creators trust your critique.
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] disabled:opacity-50 cursor-pointer transition-colors"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Hidden Comments Moderation Manager */}
      <section className="bg-[#FBF5E3] rounded-[28px] p-6 sm:p-7 border border-[#E2D4AE] space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111111] tracking-tight">
            Hidden Comments on Your Projects
          </h2>
          <p className="text-xs text-[#7B7058] mt-0.5">
            Comments you hid on your own projects appear here if you ever want to restore them.
          </p>
        </div>

        {hiddenCommentsOnMyProjects.length === 0 ? (
          <p className="text-sm text-[#5E543E]">
            You haven’t hidden any comments.
          </p>
        ) : (
          <div className="space-y-3">
            {hiddenCommentsOnMyProjects.map((fb) => {
              const reviewer = userMap.get(fb.reviewerId);
              const project = projectMap.get(fb.projectId);
              return (
                <div
                  key={fb.id}
                  className="p-4 rounded-2xl bg-[#EFE3C2]/65 border border-[#DFCE9F] flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#111111]">
                      {reviewer?.name || 'Reviewer'} on{' '}
                      {project && (
                        <button
                          type="button"
                          onClick={() => onOpenProject(project.id)}
                          className="text-[#111111] underline underline-offset-2 hover:opacity-75 cursor-pointer"
                        >
                          {project.title}
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-[#5E543E] mt-1 line-clamp-2">
                      {fb.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUnhideFeedback(fb.id)}
                    className="px-4 py-1.5 text-xs font-semibold text-[#111111] bg-[#FBF5E3] border border-[#DFCE9F] rounded-full hover:border-[#111111] shrink-0 cursor-pointer transition-colors"
                  >
                    Restore
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Account Session Actions */}
      <section className="bg-[#FBF5E3] rounded-[28px] p-6 sm:p-7 border border-[#E2D4AE] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111111] tracking-tight">
            Account Session
          </h2>
          <p className="text-xs text-[#5E543E] mt-0.5">
            Signed in as <strong className="text-[#111111]">{currentUser.name}</strong>
            {currentUser.email && <> ({currentUser.email})</>}. Sign out to browse as a visitor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSignOutError("");
              setConfirmingSignOut(true)
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FBF0EC] border border-[#E8BEB0] hover:bg-[#F5DCD4] rounded-full cursor-pointer whitespace-nowrap transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Sign Out</span>
          </button>
        </div>
      </section>
      {confirmingSignOut && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171511]/50 backdrop-blur-[2px] p-0 sm:p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="sign-out-title"
          aria-describedby="sign-out-desc"
        >
          <div className="bg-[#FBF5E3] rounded-t-[26px] sm:rounded-[26px] max-w-md w-full p-5 sm:p-6 shadow-xl border border-[#E2D4AE] space-y-4">
            <div>
              <h2 id="sign-out-title" className="font-display text-lg font-semibold text-[#111111] tracking-tight">
                Are you sure you want to sign out?
              </h2>
              <p id="sign-out-desc" className="text-sm text-[#5E543E] mt-1.5">
                This signs you out of the application.
              </p>
            </div>
            {signOutError && (
              <p role="alert" className="text-sm text-[#B91C1C] font-medium">
                {signOutError}
              </p>
            )}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => setConfirmingSignOut(false)}
                className="px-4 py-2 text-sm font-semibold rounded-full text-[#111111] bg-[#F5E9C8] border border-[#D4C49B] hover:border-[#111111] disabled:opacity-50 cursor-pointer"
                autoFocus
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#B91C1C] rounded-full hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
              >
                {signingOut ? 'Signing Out...' : 'Sign Out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
