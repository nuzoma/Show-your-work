import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { AuthModal, HowItWorksModal, PostProjectModal } from './components/Modals';
import { AppView, Navbar } from './components/Navbar';
import { ProjectDetail } from './components/ProjectDetail';
import { ProjectFeed } from './components/ProjectFeed';
import { ReviewerProfile, ReviewersDirectory } from './components/ReviewerProfile';
import { SettingsView } from './components/SettingsView';
import { Craft, Feedback, FeedbackMark, Notification, Project, User } from './types';

const STORAGE_USER_KEY = 'syw_current_user_id';

function parseHashView(): AppView {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('project/')) {
    return { name: 'project', projectId: hash.slice('project/'.length) };
  }
  if (hash.startsWith('profile/')) {
    return { name: 'profile', userId: hash.slice('profile/'.length) };
  }
  if (hash === 'reviewers') {
    return { name: 'reviewers' };
  }
  if (hash === 'settings') {
    return { name: 'settings' };
  }
  return { name: 'feed' };
}

function viewToHash(view: AppView): string {
  switch (view.name) {
    case 'project':
      return `#project/${view.projectId}`;
    case 'profile':
      return `#profile/${view.userId}`;
    case 'reviewers':
      return '#reviewers';
    case 'settings':
      return '#settings';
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

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const saved = window.localStorage.getItem(STORAGE_USER_KEY);
    return saved || null;
  });

  const [view, setView] = useState<AppView>(() => parseHashView());
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'switch' | 'create'>('switch');
  const [showPostModal, setShowPostModal] = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);

  function openAuthModal(tab: 'switch' | 'create' = 'switch') {
    setAuthModalTab(tab);
    setShowAuthModal(true);
  }
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showSuccessToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Unable to load projects.');
      const data = (await res.json()) as {
        users: User[];
        projects: Project[];
        feedback: Feedback[];
        notifications?: Notification[];
      };
      setUsers(data.users);
      setProjects(data.projects);
      setFeedback(data.feedback);
      setNotifications(data.notifications || []);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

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

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) || null,
    [users, currentUserId]
  );

  function selectUser(user: User | null) {
    if (user) {
      setCurrentUserId(user.id);
      window.localStorage.setItem(STORAGE_USER_KEY, user.id);
    } else {
      setCurrentUserId(null);
      window.localStorage.setItem(STORAGE_USER_KEY, '');
    }
  }

  async function handleCreateUser(payload: {
    name: string;
    email?: string;
    role: string;
    bio: string;
    primaryCraft: Craft;
  }) {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not create profile.');
    await loadState();
    selectUser(data.user);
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
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, authorId: currentUser.id }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not publish project.');
    await loadState();
    showSuccessToast('Project published to the feed');
    return data.project as Project;
  }

  async function handleUpdateDescription(projectId: string, description: string) {
    if (!currentUser) throw new Error('Please sign in first.');
    const res = await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: currentUser.id, description }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not update description.');
    await loadState();
    showSuccessToast('Description updated');
  }

  async function handleTagReviewers(projectId: string, reviewerIds: string[]) {
    if (!currentUser) throw new Error('Please sign in first.');
    const res = await fetch(`/api/projects/${projectId}/tag-reviewers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: currentUser.id, reviewerIds }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not tag reviewers.');
    await loadState();
    showSuccessToast('Tagged reviewers notified');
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
    const res = await fetch(`/api/projects/${projectId}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, reviewerId: currentUser.id }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not submit feedback.');
    await loadState();
    showSuccessToast(
      currentUser && projects.find((p) => p.id === projectId)?.authorId === currentUser.id
        ? 'Comment posted'
        : 'Feedback posted'
    );
  }

  async function handleMarkFeedback(
    feedbackId: string,
    mark: FeedbackMark | null
  ) {
    if (!currentUser) return;
    const fb = feedback.find((f) => f.id === feedbackId);
    const project = fb ? projects.find((p) => p.id === fb.projectId) : undefined;
    if (!project || project.authorId !== currentUser.id) {
      return;
    }
    const res = await fetch(`/api/feedback/${feedbackId}/mark`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: currentUser.id, mark }),
    });
    if (res.ok) {
      await loadState();
      showSuccessToast(
        mark === null
          ? 'Feedback mark undone'
          : mark === 'improved'
          ? 'Marked as Improved My Work (+2 pts)'
          : 'Marked as Was Helpful (+1 pt)'
      );
    }
  }

  async function handleToggleHide(feedbackId: string, hidden: boolean) {
    if (!currentUser) return;
    const res = await fetch(`/api/feedback/${feedbackId}/hide`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: currentUser.id, hidden }),
    });
    if (res.ok) {
      await loadState();
      showSuccessToast(hidden ? 'Comment hidden' : 'Comment restored');
    }
  }

  async function handleReportFeedback(feedbackId: string, reason: string) {
    if (!currentUser) return;
    const res = await fetch(`/api/feedback/${feedbackId}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reporterId: currentUser.id, reason }),
    });
    if (res.ok) {
      await loadState();
    }
  }

  async function handlePostUpdate(
    projectId: string,
    payload: { imageUrl: string; note: string; linkedFeedbackId?: string }
  ) {
    if (!currentUser) return;
    const res = await fetch(`/api/projects/${projectId}/updates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, authorId: currentUser.id }),
    });
    if (res.ok) {
      await loadState();
      showSuccessToast('Progress update published');
    }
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
    const res = await fetch(`/api/users/${currentUser.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not update profile.');
    await loadState();
    showSuccessToast('Profile updated');
  }

  async function handleSeedDemoProjects() {
    if (!currentUser) {
      setShowAuthModal(true);
      return;
    }
    setSeedingDemo(true);
    try {
      const res = await fetch('/api/demo/seed-for-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      if (res.ok) {
        await loadState();
        showSuccessToast('Added 2 demo projects with incoming feedback');
      }
    } finally {
      setSeedingDemo(false);
    }
  }

  async function handleMarkNotificationRead(notificationId: string) {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
    await fetch(`/api/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: currentUser.id }),
    });
  }

  async function handleMarkAllNotificationsRead() {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.map((n) => (n.recipientId === currentUser.id ? { ...n, read: true } : n))
    );
    await fetch('/api/notifications/read-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: currentUser.id }),
    });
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
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <Navbar
        currentUser={currentUser}
        users={users}
        notifications={userNotifications}
        view={view}
        onNavigate={navigate}
        onOpenPostModal={() =>
          currentUser ? setShowPostModal(true) : openAuthModal('switch')
        }
        onOpenAuthModal={openAuthModal}
        onOpenHowItWorks={() => setShowHowItWorks(true)}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
      />

      <div className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-2xl border border-[#E5E7EB] p-4 h-96 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="max-w-lg mx-auto px-4 py-16 text-center">
            <div className="bg-white rounded-2xl p-8 border border-[#E5E7EB] shadow-xs">
              <p className="text-base font-semibold text-[#EF4444]">{error}</p>
              <button
                type="button"
                onClick={loadState}
                className="mt-4 px-5 py-2 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-full cursor-pointer"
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
            onOpenAuthModal={() => setShowAuthModal(true)}
            onSubmitFeedback={handleSubmitFeedback}
            onMarkFeedback={handleMarkFeedback}
            onToggleHide={handleToggleHide}
            onReportFeedback={handleReportFeedback}
            onPostUpdate={handlePostUpdate}
            onUpdateDescription={handleUpdateDescription}
            onTagReviewers={handleTagReviewers}
          />
        ) : view.name === 'profile' && activeProfileUser ? (
          <ReviewerProfile
            user={activeProfileUser}
            allUsers={users}
            projects={projects}
            feedback={feedback}
            currentUserId={currentUserId}
            onBack={() => navigate({ name: 'reviewers' })}
            onOpenProject={(projectId) =>
              navigate({ name: 'project', projectId })
            }
            onOpenSettings={() => navigate({ name: 'settings' })}
          />
        ) : view.name === 'settings' && currentUser ? (
          <SettingsView
            currentUser={currentUser}
            projects={projects}
            feedback={feedback}
            users={users}
            onSaveProfile={handleSaveProfile}
            onUnhideFeedback={(id) => handleToggleHide(id, false)}
            onOpenAuthModal={() => setShowAuthModal(true)}
            onSignOut={() => {
              selectUser(null);
              navigate({ name: 'feed' });
            }}
            onBack={() => navigate({ name: 'feed' })}
            onOpenProject={(projectId) =>
              navigate({ name: 'project', projectId })
            }
          />
        ) : view.name === 'reviewers' ? (
          <ReviewersDirectory
            users={users}
            projects={projects}
            feedback={feedback}
            onOpenProfile={(userId) => navigate({ name: 'profile', userId })}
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
              currentUser ? setShowPostModal(true) : openAuthModal('switch')
            }
            onSeedDemoProjects={handleSeedDemoProjects}
            seedingDemo={seedingDemo}
          />
        )}
      </div>

      <footer className="border-t border-[#E5E7EB] bg-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B7280] text-center sm:text-left">
          <span>Show Your Work · Structured critique over popularity</span>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => navigate({ name: 'feed' })}
              className="hover:text-[#111827] cursor-pointer"
            >
              Project Feed
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'reviewers' })}
              className="hover:text-[#111827] cursor-pointer"
            >
              Reviewers
            </button>
            <button
              type="button"
              onClick={() => setShowHowItWorks(true)}
              className="hover:text-[#111827] cursor-pointer"
            >
              Scoring Rules
            </button>
          </div>
        </div>
      </footer>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-sm z-50 flex items-center justify-between gap-2.5 bg-[#10B981] text-white px-4 py-3 rounded-xl shadow-lg text-sm font-semibold"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 p-0.5 rounded hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showAuthModal && (
        <AuthModal
          users={users}
          currentUser={currentUser}
          initialTab={authModalTab}
          onSelectUser={(u) => selectUser(u)}
          onCreateUser={handleCreateUser}
          onSignOut={() => selectUser(null)}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {showPostModal && currentUser && (
        <PostProjectModal
          currentUser={currentUser}
          users={users}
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
