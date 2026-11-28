import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, LogOut, Users } from 'lucide-react';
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
  onOpenAuthModal: () => void;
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
  onOpenAuthModal,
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

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Feed</span>
      </button>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight">
          Profile &amp; Account Settings
        </h1>
        <p className="text-sm text-[#6B7280] mt-1">
          Update how your name, role, and bio appear on your projects and reviewer credential page.
        </p>
      </div>

      {/* Edit Public Profile */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl p-6 border border-[#E5E7EB] space-y-5"
      >
        <div className="flex items-center gap-4">
          <span
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-bold shrink-0"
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
            <div className="text-xs font-medium text-[#6B7280] mb-2">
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
                        ? 'border-[#4F46E5] scale-110'
                        : 'border-transparent hover:scale-105'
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
              className="block text-sm font-medium text-[#111827] mb-1"
            >
              Display Name
            </label>
            <input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              required
            />
          </div>

          <div>
            <label
              htmlFor="settings-role"
              className="block text-sm font-medium text-[#111827] mb-1"
            >
              Role / Title
            </label>
            <input
              id="settings-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g., Product Designer"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="settings-email"
              className="block text-sm font-medium text-[#111827] mb-1"
            >
              Email for Achievement Alerts
            </label>
            <input
              id="settings-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>

          <div>
            <label
              htmlFor="settings-craft"
              className="block text-sm font-medium text-[#111827] mb-1"
            >
              Primary Craft
            </label>
            <select
              id="settings-craft"
              value={primaryCraft}
              onChange={(e) => setPrimaryCraft(e.target.value as Craft)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] bg-white focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              {CRAFTS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-sm text-[#374151] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={emailNotifications}
            onChange={(e) => setEmailNotifications(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-[#D1D5DB] text-[#4F46E5] focus:ring-[#4F46E5]"
          />
          <span>
            Send me an email when I unlock a new reviewer achievement or tier badge.
          </span>
        </label>

        <div>
          <label
            htmlFor="settings-bio"
            className="block text-sm font-medium text-[#111827] mb-1"
          >
            Bio
          </label>
          <textarea
            id="settings-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#4F46E5] resize-none"
          />
        </div>

        {error && <p className="text-sm text-[#EF4444]">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E7EB]">
          {savedNotice ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#10B981]">
              <Check className="w-4 h-4" />
              <span>Changes saved</span>
            </span>
          ) : (
            <span className="text-xs text-[#6B7280]">
              Your profile is public to help creators trust your critique.
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Hidden Comments Moderation Manager */}
      <section className="bg-white rounded-2xl p-6 border border-[#E5E7EB] space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">
            Hidden Comments on Your Projects
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Comments you hid on your own projects appear here if you ever want to restore them.
          </p>
        </div>

        {hiddenCommentsOnMyProjects.length === 0 ? (
          <p className="text-sm text-[#6B7280]">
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
                  className="p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#111827]">
                      {reviewer?.name || 'Reviewer'} on{' '}
                      {project && (
                        <button
                          type="button"
                          onClick={() => onOpenProject(project.id)}
                          className="text-[#4F46E5] hover:underline cursor-pointer"
                        >
                          {project.title}
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-[#6B7280] mt-1 line-clamp-2">
                      {fb.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUnhideFeedback(fb.id)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#111827] bg-white border border-[#E5E7EB] rounded-full hover:bg-[#F8F9FA] shrink-0 cursor-pointer"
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
      <section className="bg-white rounded-2xl p-6 border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">
            Account Session
          </h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Signed in as <strong className="text-[#111827]">{currentUser.name}</strong>. Switch personas to test creator vs. reviewer flows, or sign out to view the public visitor mode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#111827] bg-[#F8F9FA] border border-[#E5E7EB] hover:bg-[#E5E7EB]/60 rounded-full cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Switch Account</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#EF4444] bg-[#FEE2E2]/60 hover:bg-[#FEE2E2] rounded-full cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>
    </main>
  );
}
