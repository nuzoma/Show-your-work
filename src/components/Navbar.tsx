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
  tagged: { text: 'Review request', className: 'text-[#4338CA] bg-[#EEF2FF]' },
  mention: { text: 'Mention', className: 'text-[#4338CA] bg-[#EEF2FF]' },
  achievement: { text: 'Achievement', className: 'text-[#B45309] bg-[#FEF3C7]' },
  feedback_received: { text: 'New feedback', className: 'text-[#374151] bg-[#F3F4F6]' },
  feedback_marked: { text: 'Feedback marked', className: 'text-[#047857] bg-[#D1FAE5]' },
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
    <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB]">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3 lg:gap-8">
        {/* Zone 1: Minimal Brand Mark */}
        <button
          type="button"
          onClick={() => handleNavAction(() => onNavigate({ name: 'feed' }))}
          className="inline-flex items-center gap-2 text-[15px] sm:text-[17px] font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded-md"
        >
          <span className="w-6 h-6 rounded-md bg-[#4F46E5] text-white inline-flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="w-3.5 h-3.5"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="3"
                width="14"
                height="14"
                rx="3.5"
                stroke="currentColor"
                strokeWidth="1.9"
              />
              <path
                d="M7 10.5L9.2 12.6L13.4 7.8"
                stroke="currentColor"
                strokeWidth="1.9"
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
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#6B7280]"
        >
          <button
            type="button"
            onClick={() => handleNavAction(() => onNavigate({ name: 'feed' }))}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111827] ${
              isFeed
                ? 'text-[#111827] underline underline-offset-8 decoration-2 decoration-[#4F46E5]'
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
                className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111827] ${
                  isOwnProfile
                    ? 'text-[#111827] underline underline-offset-8 decoration-2 decoration-[#4F46E5]'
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
                className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111827] ${
                  isSettings
                    ? 'text-[#111827] underline underline-offset-8 decoration-2 decoration-[#4F46E5]'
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
            className="whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111827]"
          >
            How It Works
          </button>
        </nav>

        {/* Zone 3: Actions & Mobile Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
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
                  className="relative inline-flex items-center justify-center w-9 h-9 rounded-full text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                >
                  <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#4F46E5] text-white text-[10px] font-bold font-mono tabular-nums inline-flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="dialog"
                    aria-label="Notifications"
                    className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 bg-white rounded-2xl border border-[#E5E7EB] shadow-lg overflow-hidden z-40"
                  >
                    <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#111827]">
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={onMarkAllNotificationsRead}
                          className="text-xs font-medium text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>

                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center">
                        <p className="text-sm font-medium text-[#111827]">
                          All caught up
                        </p>
                        <p className="text-xs text-[#6B7280] mt-1">
                          Alerts appear when someone reviews your work, marks your feedback, tags you, or @mentions you.
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto divide-y divide-[#E5E7EB]">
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
                              className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                                notif.read
                                  ? 'bg-white hover:bg-[#F8F9FA]'
                                  : 'bg-[#EEF2FF]/45 hover:bg-[#EEF2FF]/70'
                              }`}
                            >
                              {actor ? (
                                <span
                                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5"
                                  style={{
                                    backgroundColor: actor.avatarBg,
                                    color: actor.avatarText,
                                  }}
                                >
                                  {actor.avatarInitials}
                                </span>
                              ) : (
                                <span className="w-8 h-8 rounded-full bg-[#F3F4F6] shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0 flex-1">
                                {label && (
                                  <span
                                    className={`inline-block mb-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${label.className}`}
                                  >
                                    {label.text}
                                  </span>
                                )}
                                <p className="text-xs sm:text-[13px] text-[#111827] leading-snug break-words">
                                  {notif.message}
                                </p>
                                <div className="mt-1 flex items-center gap-2 text-[11px] text-[#6B7280] tabular-nums">
                                  <span>{formatShortDate(notif.createdAt)}</span>
                                  {!notif.read && (
                                    <span className="font-semibold text-[#4F46E5]">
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
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4F46E5]"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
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
                className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-sm font-medium text-[#6B7280] hover:text-[#111827] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() =>
                  handleNavAction(() => onOpenAuthModal('signup'))
                }
                className="inline-flex items-center px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4F46E5]"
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
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer shrink-0"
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
          className="lg:hidden border-t border-[#E5E7EB] bg-white px-3.5 py-2.5 space-y-0.5 shadow-sm"
        >
          <button
            type="button"
            onClick={() => handleNavAction(() => onNavigate({ name: 'feed' }))}
            className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              isFeed
                ? 'bg-[#EEF2FF] text-[#4338CA] font-semibold'
                : 'text-[#111827] hover:bg-[#F8F9FA]'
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
                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isOwnProfile
                    ? 'bg-[#EEF2FF] text-[#4338CA] font-semibold'
                    : 'text-[#111827] hover:bg-[#F8F9FA]'
                }`}
              >
                Profile
              </button>
              <button
                type="button"
                onClick={() =>
                  handleNavAction(() => onNavigate({ name: 'settings' }))
                }
                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isSettings
                    ? 'bg-[#EEF2FF] text-[#4338CA] font-semibold'
                    : 'text-[#111827] hover:bg-[#F8F9FA]'
                }`}
              >
                Settings
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleNavAction(() => onOpenAuthModal('login'))}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#111827] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
            >
              Log In
            </button>
          )}
          <button
            type="button"
            onClick={() => handleNavAction(onOpenHowItWorks)}
            className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#111827] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
          >
            How It Works
          </button>
        </nav>
      )}
    </header>
  );
}
