import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { api, ApiError, clearToken, getToken, onUnauthorized, setToken } from './api';
import { AuthEntry, AuthModal, HowItWorksModal, PostProjectModal } from './components/Modals';
import { AppView, Navbar } from './components/Navbar';
import { ProjectDetail } from './components/ProjectDetail';
import { ProjectFeed } from './components/ProjectFeed';
import { ResetPasswordView } from './components/ResetPasswordView';
import { ReviewerProfile } from './components/ReviewerProfile';
import { SettingsView } from './components/SettingsView';
import { Craft, Feedback, FeedbackMark, Notification, Project, User } from './types';

/** Where the old name-only sign-in kept the user id; removed on load. */
const LEGACY_USER_KEY = 'syw_current_user_id';

function parseHashView(): AppView {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('project/')) {
    return { name: 'project', projectId: hash.slice('project/'.length) };
  }
  if (hash.startsWith('profile/')) {
    return { name: 'profile', userId: hash.slice('profile/'.length) };
  }
  if (hash === 'settings') {
    return { name: 'settings' };
  }
  if (hash.startsWith('reset-password/')) {
    const token = decodeURIComponent(hash.slice('reset-password/'.length));
    if (token) return { name: 'reset-password', token };
  }
  return { name: 'feed' };
}

function viewToHash(view: AppView): string {
  switch (view.name) {
    case 'project':
      return `#project/${view.projectId}`;
    case 'profile':
      return `#profile/${view.userId}`;
    case 'settings':
      return '#settings';
    case 'reset-password':
      return `#reset-password/${encodeURIComponent(view.token)}`;
    default:
      return '#feed';
  }
}

export default function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  /** The signed-in user from GET /api/auth/me, including their own email settings. */
  const [me, setMe] = useState<User | null>(null);

  const [view, setView] = useState<AppView>(() => parseHashView());
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthEntry>('login');
  const [showPostModal, setShowPostModal] = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const openAuthModal = useCallback((tab: AuthEntry = 'login') => {
    setAuthModalTab(tab);
    setShowAuthModal(true);
  }, []);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error') => {
    setToast({ message, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    // Errors stay a little longer so there's time to read them.
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, tone === 'error' ? 6000 : 3500);
  }, []);

  const showSuccessToast = useCallback((message: string) => showToast(message, 'success'), [
    showToast,
  ]);
  const showErrorToast = useCallback((message: string) => showToast(message, 'error'), [
    showToast,
  ]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadState = useCallback(async () => {
    try {
      const data = await api<{
        users: User[];
        projects: Project[];
        feedback: Feedback[];
        notifications?: Notification[];
      }>('/api/state');
      setUsers(data.users);
      setProjects(data.projects);
      setFeedback(data.feedback);
      setNotifications(data.notifications || []);
      setError('');
    } catch {
      setError('Unable to load projects.');
    } finally {
      setLoading(false);
    }
  }, []);

  /** Re-reads the signed-in user (and their email settings) from /api/auth/me. */
  const loadMe = useCallback(async () => {
    if (!getToken()) {
      setMe(null);
      return;
    }
    try {
      const data = await api<{ user: User }>('/api/auth/me', { quiet401: true });
      setMe(data.user);
    } catch (err) {
      // 401: the session expired and api() already cleared the token.
      if (err instanceof ApiError && err.status === 401) setMe(null);
    }
  }, []);

  useEffect(() => {
    // The old name-only sign-in kept a user id here; it no longer signs anyone in.
    window.localStorage.removeItem(LEGACY_USER_KEY);
    loadMe();
    loadState();
  }, [loadMe, loadState]);

  // A 401 on a signed-in request means the session expired: sign out and ask to log in again.
  useEffect(() => {
    onUnauthorized(() => {
      setMe(null);
      setNotifications([]);
      openAuthModal('login');
    });
    return () => onUnauthorized(null);
  }, [openAuthModal]);

  useEffect(() => {
    const onHashChange = () => setView(parseHashView());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: AppView) => {
    setView(next);
    window.location.hash = viewToHash(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  /**
   * The public profile from /api/state stays fresh after each reload; email and
   * emailNotifications come only from /api/auth/me.
   */
  const currentUser = useMemo<User | null>(() => {
    if (!me) return null;
    const fromState = users.find((u) => u.id === me.id);
    return fromState
      ? { ...fromState, email: me.email, emailNotifications: me.emailNotifications }
      : me;
  }, [users, me]);
  const currentUserId = currentUser?.id ?? null;

  async function startSession(result: { user: User; token: string }) {
    setToken(result.token);
    setMe(result.user);
    await loadState();
  }

  async function handleLogin(payload: { email: string; password: string }) {
    const result = await api<{ user: User; token: string }>('/api/auth/login', {
      body: payload,
    });
    await startSession(result);
    showSuccessToast(`Welcome back, ${result.user.name.split(' ')[0]}`);
  }

  async function handleSignup(payload: {
    name: string;
    email: string;
    password: string;
    role: string;
    bio: string;
    primaryCraft: Craft;
  }) {
    const result = await api<{ user: User; token: string }>('/api/auth/signup', {
      body: payload,
    });
    await startSession(result);
    showSuccessToast('Account created');
  }

  async function handleSignOut() {
    try {
      await api('/api/auth/logout', { method: 'POST', quiet401: true });
    } catch {
      // Already signed out on the server; clear locally either way.
    }
    clearToken();
    setMe(null);
    setNotifications([]);
    await loadState();
  }

  async function handleForgotPassword(email: string): Promise<string> {
    const data = await api<{ message: string }>('/api/auth/forgot-password', {
      body: { email },
    });
    return data.message;
  }

  /** Sets the new password. The server ends every session, this one included. */
  async function handleResetPassword(token: string, password: string) {
    await api('/api/auth/reset-password', { body: { token, password } });
    clearToken();
    setMe(null);
    setNotifications([]);
    navigate({ name: 'feed' });
    await loadState();
    showSuccessToast('Password updated. Log in with your new password.');
    openAuthModal('login');
  }

  /**
   * For actions with no form to show an error in: a failure shows an error
   * toast with the server's message. An expired session (401) shows none,
   * because the log in modal opens instead. With `rethrow`, the error is
   * passed on too, so the caller can keep its form open.
   */
  async function withErrorToast(action: () => Promise<void>, options: { rethrow?: boolean } = {}) {
    try {
      await action();
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) {
        showErrorToast(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      }
      if (options.rethrow) throw err;
    }
  }

  async function handleCreateProject(payload: {
    title: string;
    craft: Craft;
    imageUrl?: string;
    liveUrl?: string;
    codeSnippet?: string;
    writingExcerpt?: string;
    description: string;
    pinnedQuestion: string;
    taggedReviewerIds?: string[];
  }): Promise<Project> {
    if (!currentUser) throw new Error('Please sign in first.');
    const data = await api<{ project: Project }>('/api/projects', { body: payload });
    await loadState();
    showSuccessToast('Project published to the feed');
    return data.project;
  }

  async function handleUpdateDescription(projectId: string, description: string) {
    if (!currentUser) throw new Error('Please sign in first.');
    await withErrorToast(
      async () => {
        await api(`/api/projects/${projectId}`, { method: 'PATCH', body: { description } });
        await loadState();
        showSuccessToast('Description updated');
      },
      { rethrow: true }
    );
  }

  async function handleTagReviewers(projectId: string, reviewerIds: string[]) {
    if (!currentUser) throw new Error('Please sign in first.');
    await withErrorToast(
      async () => {
        await api(`/api/projects/${projectId}/tag-reviewers`, { body: { reviewerIds } });
        await loadState();
        showSuccessToast('Tagged reviewers notified');
      },
      { rethrow: true }
    );
  }

  async function handleSubmitFeedback(
    projectId: string,
    payload: {
      body: string;
      nextStep?: string;
      pin?: { x: number; y: number };
      mentionedUserIds?: string[];
    }
  ) {
    if (!currentUser) throw new Error('Please sign in first.');
    await api(`/api/projects/${projectId}/feedback`, { body: payload });
    await loadState();
    showSuccessToast(
      projects.find((p) => p.id === projectId)?.authorId === currentUser.id
        ? 'Comment posted'
        : 'Feedback posted'
    );
  }

  async function handleMarkFeedback(feedbackId: string, mark: FeedbackMark | null) {
    if (!currentUser) return;
    const fb = feedback.find((f) => f.id === feedbackId);
    const project = fb ? projects.find((p) => p.id === fb.projectId) : undefined;
    if (!project || project.authorId !== currentUser.id) {
      return;
    }
    await withErrorToast(async () => {
      await api(`/api/feedback/${feedbackId}/mark`, { method: 'PATCH', body: { mark } });
      await loadState();
      showSuccessToast(
        mark === null
          ? 'Feedback mark undone'
          : mark === 'improved'
          ? 'Marked as Improved My Work (+2 pts)'
          : 'Marked as Was Helpful (+1 pt)'
      );
    });
  }

  async function handleToggleHide(feedbackId: string, hidden: boolean) {
    if (!currentUser) return;
    await withErrorToast(async () => {
      await api(`/api/feedback/${feedbackId}/hide`, { method: 'PATCH', body: { hidden } });
      await loadState();
      showSuccessToast(hidden ? 'Comment hidden' : 'Comment restored');
    });
  }

  async function handleReportFeedback(feedbackId: string, reason: string) {
    if (!currentUser) return;
    await withErrorToast(async () => {
      await api(`/api/feedback/${feedbackId}/report`, { body: { reason } });
      await loadState();
    }, { rethrow: true });
  }

  async function handlePostUpdate(
    projectId: string,
    payload: { imageUrl: string; note: string; linkedFeedbackId?: string }
  ) {
    if (!currentUser) return;
    await withErrorToast(async () => {
      await api(`/api/projects/${projectId}/updates`, { body: payload });
      await loadState();
      showSuccessToast('Progress update published');
    }, { rethrow: true });
  }

  async function handleSaveProfile(payload: {
    name: string;
    email: string;
    emailNotifications: boolean;
    role: string;
    bio: string;
    primaryCraft: Craft;
    avatarBg: string;
    avatarText: string;
  }) {
    if (!currentUser) return;
    await api(`/api/users/${currentUser.id}`, { method: 'PATCH', body: payload });
    await Promise.all([loadMe(), loadState()]);
    showSuccessToast('Profile updated');
  }

  async function handleDeleteProject(projectId: string) {
    if (!currentUser) throw new Error('Please sign in first.');
    await api(`/api/projects/${projectId}`, { method: 'DELETE' });
    navigate({ name: 'feed' });
    await loadState();
    showSuccessToast('Project deleted');
  }

  async function handleMarkNotificationRead(notificationId: string) {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
    await withErrorToast(() =>
      api(`/api/notifications/${notificationId}/read`, { method: 'PATCH' }).then(() => {})
    );
  }

  async function handleMarkAllNotificationsRead() {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.map((n) => (n.recipientId === currentUser.id ? { ...n, read: true } : n))
    );
    await withErrorToast(() =>
      api('/api/notifications/read-all', { method: 'POST' }).then(() => {})
    );
  }

  const userNotifications = useMemo(
    () =>
      currentUser
        ? notifications.filter((n) => n.recipientId === currentUser.id)
        : [],
    [notifications, currentUser]
  );

  const activeProject = useMemo(
    () =>
      view.name === 'project'
        ? projects.find((p) => p.id === view.projectId) || null
        : null,
    [view, projects]
  );

  const activeProfileUser = useMemo(
    () =>
      view.name === 'profile'
        ? users.find((u) => u.id === view.userId) || null
        : null,
    [view, users]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F5E9C8] text-[#111111]">
      <Navbar
        currentUser={currentUser}
        users={users}
        notifications={userNotifications}
        view={view}
        onNavigate={navigate}
        onOpenPostModal={() =>
          currentUser ? setShowPostModal(true) : openAuthModal('login')
        }
        onOpenAuthModal={openAuthModal}
        onOpenHowItWorks={() => setShowHowItWorks(true)}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
      />

      <div className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-[#FBF5E3] rounded-[26px] border border-[#E2D4AE] p-5 h-96 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="max-w-lg mx-auto px-4 py-16 text-center">
            <div className="bg-[#FBF5E3] rounded-[28px] p-8 border border-[#E2D4AE]">
              <p className="text-base font-semibold text-[#A94438]">{error}</p>
              <button
                type="button"
                onClick={loadState}
                className="mt-4 px-6 py-2.5 text-sm font-medium text-white bg-[#111111] hover:bg-[#2A261E] rounded-full cursor-pointer transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        ) : view.name === 'project' && activeProject ? (
          <ProjectDetail
            project={activeProject}
            users={users}
            allProjects={projects}
            allFeedback={feedback}
            currentUser={currentUser}
            onBack={() => navigate({ name: 'feed' })}
            onOpenProfile={(userId) => navigate({ name: 'profile', userId })}
            onOpenAuthModal={() => openAuthModal('login')}
            onSubmitFeedback={handleSubmitFeedback}
            onMarkFeedback={handleMarkFeedback}
            onToggleHide={handleToggleHide}
            onReportFeedback={handleReportFeedback}
            onPostUpdate={handlePostUpdate}
            onUpdateDescription={handleUpdateDescription}
            onTagReviewers={handleTagReviewers}
            onDeleteProject={handleDeleteProject}
          />
        ) : view.name === 'profile' && activeProfileUser ? (
          <ReviewerProfile
            user={activeProfileUser}
            allUsers={users}
            projects={projects}
            feedback={feedback}
            currentUserId={currentUserId}
            onBack={() => navigate({ name: 'feed' })}
            onOpenProject={(projectId) =>
              navigate({ name: 'project', projectId })
            }
            onOpenSettings={() => navigate({ name: 'settings' })}
          />
        ) : view.name === 'reset-password' ? (
          <ResetPasswordView
            onReset={(password) => handleResetPassword(view.token, password)}
            onRequestNewLink={() => openAuthModal('forgot')}
            onCancel={() => navigate({ name: 'feed' })}
          />
        ) : view.name === 'settings' && currentUser ? (
          <SettingsView
            currentUser={currentUser}
            projects={projects}
            feedback={feedback}
            users={users}
            onSaveProfile={handleSaveProfile}
            onUnhideFeedback={(id) => handleToggleHide(id, false)}
            onSignOut={() => {
              handleSignOut();
              navigate({ name: 'feed' });
            }}
            onBack={() => navigate({ name: 'feed' })}
            onOpenProject={(projectId) =>
              navigate({ name: 'project', projectId })
            }
          />
        ) : (
          <ProjectFeed
            projects={projects}
            users={users}
            feedback={feedback}
            currentUser={currentUser}
            onOpenProject={(projectId) =>
              navigate({ name: 'project', projectId })
            }
            onOpenProfile={(userId) => navigate({ name: 'profile', userId })}
            onOpenPostModal={() =>
              currentUser ? setShowPostModal(true) : openAuthModal('login')
            }
          />
        )}
      </div>

      <footer className="border-t border-[#E2D4AE] bg-[#F5E9C8] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5E543E] text-center sm:text-left">
          <span className="font-medium">Show Your Work · Structured critique over popularity</span>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => navigate({ name: 'feed' })}
              className="hover:text-[#111111] font-medium cursor-pointer transition-colors"
            >
              Project Feed
            </button>
            <button
              type="button"
              onClick={() => setShowHowItWorks(true)}
              className="hover:text-[#111111] font-medium cursor-pointer transition-colors"
            >
              Scoring Rules
            </button>
          </div>
        </div>
      </footer>

      {toast && (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
          className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-sm z-50 flex items-center justify-between gap-2.5 bg-[#111111] text-[#FBF5E3] px-5 py-3 text-sm font-medium ${
            toast.tone === 'error' ? 'rounded-[22px]' : 'rounded-full'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" strokeWidth={2} aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#4ADE80]" strokeWidth={2} aria-hidden="true" />
            )}
            <span className={toast.tone === 'error' ? '' : 'truncate'}>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 p-0.5 rounded-full hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>
      )}

      {showAuthModal && (
        <AuthModal
          currentUser={currentUser}
          initialTab={authModalTab}
          onLogin={handleLogin}
          onSignup={handleSignup}
          onForgotPassword={handleForgotPassword}
          onSignOut={handleSignOut}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {showPostModal && currentUser && (
        <PostProjectModal
          currentUser={currentUser}
          users={users}
          projects={projects}
          feedback={feedback}
          onCreateProject={handleCreateProject}
          onCreated={(proj) => navigate({ name: 'project', projectId: proj.id })}
          onClose={() => setShowPostModal(false)}
        />
      )}

      {showHowItWorks && (
        <HowItWorksModal onClose={() => setShowHowItWorks(false)} />
      )}
    </div>
  );
}
