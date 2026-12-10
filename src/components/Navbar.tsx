import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Menu, Plus, X } from 'lucide-react';
import { Notification, NotificationType, User } from '../types';
import type { AuthTab } from './Modals';
import { formatShortDate } from '../utils/reputation';

export type AppView =
  | { name: 'feed' }
  | { name: 'project'; projectId: string }
  | { name: 'profile'; userId: string }
  | { name: 'settings' }
  /** The page a password reset email links to. */
  | { name: 'reset-password'; token: string };

/** A short label per notification type, shown above the message. */
const NOTIFICATION_LABELS: Record<NotificationType, { text: string; className: string }> = {
  tagged: { text: 'Review request', className: 'text-[#542D78] bg-[#E7DDF0]' },
  mention: { text: 'Mention', className: 'text-[#1E3A5F] bg-[#DFE8EE]' },
  achievement: { text: 'Achievement', className: 'text-[#784708] bg-[#F4DFB0]' },
  feedback_received: { text: 'New feedback', className: 'text-[#4A4231] bg-[#E8DCBA]' },
  feedback_marked: { text: 'Feedback marked', className: 'text-[#1B4D32] bg-[#DCE8DC]' },
};

interface NavbarProps {
  currentUser: User | null;
  users: User[];
  notifications: Notification[];
  view: AppView;
  onNavigate: (view: AppView) => void;
  onOpenPostModal: () => void;
  onOpenAuthModal: (initialTab?: AuthTab) => void;
  onOpenHowItWorks: () => void;
  onMarkNotificationRead: (notificationId: string) => void;
  onMarkAllNotificationsRead: () => void;
}

export function Navbar({
  currentUser,
  users,
  notifications,
  view,
  onNavigate,
  onOpenPostModal,
  onOpenAuthModal,
  onOpenHowItWorks,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  useEffect(() => {
    if (!notifOpen) return;
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setNotifOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [notifOpen]);

  const isFeed = view.name === 'feed';
  const isOwnProfile =
    view.name === 'profile' && currentUser && view.userId === currentUser.id;
  const isSettings = view.name === 'settings';

  function handleNavAction(action: () => void) {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    action();
  }

  return (
    <header className="sticky top-0 z-30 w-full bg-[#F5E9C8]/95 backdrop-blur-sm border-b border-[#E2D4AE]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Minimal Brand Mark */}
        <button
          type="button"
          onClick={() => handleNavAction(() => onNavigate({ name: 'feed' }))}
          className="inline-flex items-center gap-2.5 text-base sm:text-lg font-display font-semibold tracking-tight text-[#111111] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] rounded-full"
        >
          <span className="w-7 h-7 rounded-full bg-[#111111] text-white inline-flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="w-3.5 h-3.5"
              aria-hidden="true"
            >
              <path
                d="M4.5 10.5L8.2 14L15.5 6"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>Show Your Work</span>
        </button>

        {/* Zone 2: Desktop Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#5E543E]"
        >
          <button
            type="button"
            onClick={() => handleNavAction(() => onNavigate({ name: 'feed' }))}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111111] ${
              isFeed
                ? 'text-[#111111] font-semibold underline underline-offset-8 decoration-2 decoration-[#111111]'
                : ''
            }`}
          >
            Feed
          </button>
          {currentUser && (
            <>
              <button
                type="button"
                onClick={() =>
                  handleNavAction(() =>
                    onNavigate({ name: 'profile', userId: currentUser.id })
                  )
                }
                className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111111] ${
                  isOwnProfile
                    ? 'text-[#111111] font-semibold underline underline-offset-8 decoration-2 decoration-[#111111]'
                    : ''
                }`}
              >
                Profile
              </button>
              <button
                type="button"
                onClick={() =>
                  handleNavAction(() => onNavigate({ name: 'settings' }))
                }
                className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111111] ${
                  isSettings
                    ? 'text-[#111111] font-semibold underline underline-offset-8 decoration-2 decoration-[#111111]'
                    : ''
                }`}
              >
                Settings
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => handleNavAction(onOpenHowItWorks)}
            className="whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111111]"
          >
            How It Works
          </button>
        </nav>

        {/* Zone 3: Actions & Mobile Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {currentUser ? (
            <>
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setNotifOpen((v) => !v);
                  }}
                  aria-label={
                    unreadCount > 0
                      ? `Notifications (${unreadCount} unread)`
                      : 'Notifications'
                  }
                  aria-expanded={notifOpen}
                  className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#EADCB8] hover:bg-[#DFCE9F] text-[#111111] transition-colors cursor-pointer"
                >
                  <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D96B43] text-white text-[10px] font-bold font-mono tabular-nums inline-flex items-center justify-center border-2 border-[#F5E9C8]">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="dialog"
                    aria-label="Notifications"
                    className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 bg-[#FBF5E3] rounded-3xl border border-[#DFCE9F] overflow-hidden z-40 shadow-lg"
                  >
                    <div className="px-5 py-3.5 border-b border-[#E7DAB7] flex items-center justify-between gap-2">
                      <span className="text-sm font-display font-semibold text-[#111111]">
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={onMarkAllNotificationsRead}
                          className="text-xs font-semibold text-[#111111] underline underline-offset-4 hover:opacity-75 cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>

                    {notifications.length === 0 ? (
                      <div className="px-5 py-8 text-center">
                        <p className="text-sm font-semibold text-[#111111]">
                          All caught up
                        </p>
                        <p className="text-xs text-[#7B7058] mt-1">
                          Alerts appear when someone reviews your work, marks your feedback, tags you, or @mentions you.
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto divide-y divide-[#E7DAB7]">
                        {notifications.map((notif) => {
                          const actor = userMap.get(notif.actorId);
                          const label = NOTIFICATION_LABELS[notif.type];
                          return (
                            <button
                              key={notif.id}
                              type="button"
                              onClick={() => {
                                if (!notif.read) {
                                  onMarkNotificationRead(notif.id);
                                }
                                setNotifOpen(false);
                                onNavigate({
                                  name: 'project',
                                  projectId: notif.projectId,
                                });
                              }}
                              className={`w-full text-left px-5 py-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                                notif.read
                                  ? 'bg-[#FBF5E3] hover:bg-[#F5E9C8]'
                                  : 'bg-[#EFE3C2] hover:bg-[#E7D8B0]'
                              }`}
                            >
                              {actor ? (
                                <span
                                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5"
                                  style={{
                                    backgroundColor: actor.avatarBg,
                                    color: actor.avatarText,
                                  }}
                                >
                                  {actor.avatarInitials}
                                </span>
                              ) : (
                                <span className="w-8 h-8 rounded-full bg-[#E7DAB7] shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0 flex-1">
                                {label && (
                                  <span
                                    className={`inline-block mb-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${label.className}`}
                                  >
                                    {label.text}
                                  </span>
                                )}
                                <p className="text-xs sm:text-[13px] text-[#111111] leading-snug break-words">
                                  {notif.message}
                                </p>
                                <div className="mt-1 flex items-center gap-2 text-[11px] text-[#7B7058] tabular-nums">
                                  <span>{formatShortDate(notif.createdAt)}</span>
                                  {!notif.read && (
                                    <span className="font-bold text-[#D96B43]">
                                      · Unread
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleNavAction(onOpenPostModal)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span className="sm:hidden">Post</span>
                <span className="hidden sm:inline">Post a Project</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  handleNavAction(() => onOpenAuthModal('login'))
                }
                className="hidden sm:inline-flex items-center px-3.5 py-2 text-sm font-medium text-[#5E543E] hover:text-[#111111] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() =>
                  handleNavAction(() => onOpenAuthModal('signup'))
                }
                className="inline-flex items-center px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#111111] rounded-full hover:bg-[#2A261E] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
              >
                Sign Up
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setNotifOpen(false);
              setMobileMenuOpen((v) => !v);
            }}
            aria-label={
              mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#EADCB8] text-[#111111] hover:bg-[#DFCE9F] transition-colors cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-[#E2D4AE] bg-[#FBF5E3] px-4 py-3 space-y-1"
        >
          <button
            type="button"
            onClick={() => handleNavAction(() => onNavigate({ name: 'feed' }))}
            className={`w-full text-left px-4 py-2.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
              isFeed
                ? 'bg-[#111111] text-white font-semibold'
                : 'text-[#111111] hover:bg-[#EFE3C2]'
            }`}
          >
            Feed
          </button>
          {currentUser ? (
            <>
              <button
                type="button"
                onClick={() =>
                  handleNavAction(() =>
                    onNavigate({ name: 'profile', userId: currentUser.id })
                  )
                }
                className={`w-full text-left px-4 py-2.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                  isOwnProfile
                    ? 'bg-[#111111] text-white font-semibold'
                    : 'text-[#111111] hover:bg-[#EFE3C2]'
                }`}
              >
                Profile
              </button>
              <button
                type="button"
                onClick={() =>
                  handleNavAction(() => onNavigate({ name: 'settings' }))
                }
                className={`w-full text-left px-4 py-2.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                  isSettings
                    ? 'bg-[#111111] text-white font-semibold'
                    : 'text-[#111111] hover:bg-[#EFE3C2]'
                }`}
              >
                Settings
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleNavAction(() => onOpenAuthModal('login'))}
              className="w-full text-left px-4 py-2.5 rounded-full text-sm font-medium text-[#111111] hover:bg-[#EFE3C2] transition-colors cursor-pointer"
            >
              Log In
            </button>
          )}
          <button
            type="button"
            onClick={() => handleNavAction(onOpenHowItWorks)}
            className="w-full text-left px-4 py-2.5 rounded-full text-sm font-medium text-[#111111] hover:bg-[#EFE3C2] transition-colors cursor-pointer"
          >
            How It Works
          </button>
        </nav>
      )}
    </header>
  );
}
