import React, { useState } from 'react';
import { Menu, Plus, X } from 'lucide-react';
import { User } from '../types';

export type AppView =
  | { name: 'feed' }
  | { name: 'project'; projectId: string }
  | { name: 'reviewers' }
  | { name: 'profile'; userId: string }
  | { name: 'settings' };

interface NavbarProps {
  currentUser: User | null;
  view: AppView;
  onNavigate: (view: AppView) => void;
  onOpenPostModal: () => void;
  onOpenAuthModal: (initialTab?: 'switch' | 'create') => void;
  onOpenHowItWorks: () => void;
}

export function Navbar({
  currentUser,
  view,
  onNavigate,
  onOpenPostModal,
  onOpenAuthModal,
  onOpenHowItWorks,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isFeed = view.name === 'feed';
  const isReviewers = view.name === 'reviewers';
  const isOwnProfile =
    view.name === 'profile' && currentUser && view.userId === currentUser.id;
  const isSettings = view.name === 'settings';

  function handleMobileNav(action: () => void) {
    setMobileMenuOpen(false);
    action();
  }

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Logo + Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleMobileNav(() => onNavigate({ name: 'feed' }))}
          className="inline-flex items-center gap-2.5 text-[16px] sm:text-[18px] font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded-md"
        >
          <span className="w-7 h-7 rounded-lg bg-[#4F46E5] text-white inline-flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="3"
                width="14"
                height="14"
                rx="3.5"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                d="M7 10.5L9.2 12.6L13.4 7.8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>Show Your Work</span>
        </button>

        {/* Zone 2: Desktop single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#6B7280]"
        >
          <button
            type="button"
            onClick={() => onNavigate({ name: 'feed' })}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111827] ${
              isFeed
                ? 'text-[#111827] underline underline-offset-8 decoration-2 decoration-[#4F46E5]'
                : ''
            }`}
          >
            Feed
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'reviewers' })}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111827] ${
              isReviewers
                ? 'text-[#111827] underline underline-offset-8 decoration-2 decoration-[#4F46E5]'
                : ''
            }`}
          >
            Reviewers
          </button>
          {currentUser && (
            <>
              <button
                type="button"
                onClick={() =>
                  onNavigate({ name: 'profile', userId: currentUser.id })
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
                onClick={() => onNavigate({ name: 'settings' })}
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
            onClick={onOpenHowItWorks}
            className="whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors hover:text-[#111827]"
          >
            How It Works
          </button>
        </nav>

        {/* Zone 3: Log In / Sign Up (or Post a Project when signed in) + mobile menu toggle */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={() => handleMobileNav(onOpenPostModal)}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4F46E5]"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
              <span>Post a Project</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleMobileNav(() => onOpenAuthModal('switch'))}
                className="hidden sm:inline-flex items-center px-3 py-2 text-sm font-medium text-[#6B7280] hover:text-[#111827] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => handleMobileNav(() => onOpenAuthModal('create'))}
                className="inline-flex items-center px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#4F46E5] rounded-full hover:bg-[#4338CA] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#4F46E5]"
              >
                Sign Up
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={
              mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-[#111827] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#E5E7EB] bg-white px-4 py-3 space-y-1 shadow-lg"
        >
          <button
            type="button"
            onClick={() => handleMobileNav(() => onNavigate({ name: 'feed' }))}
            className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              isFeed
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#111827] hover:bg-[#F8F9FA]'
            }`}
          >
            Feed
          </button>
          <button
            type="button"
            onClick={() =>
              handleMobileNav(() => onNavigate({ name: 'reviewers' }))
            }
            className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              isReviewers
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#111827] hover:bg-[#F8F9FA]'
            }`}
          >
            Reviewers
          </button>
          {currentUser ? (
            <>
              <button
                type="button"
                onClick={() =>
                  handleMobileNav(() =>
                    onNavigate({ name: 'profile', userId: currentUser.id })
                  )
                }
                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isOwnProfile
                    ? 'bg-[#4F46E5] text-white'
                    : 'text-[#111827] hover:bg-[#F8F9FA]'
                }`}
              >
                Profile
              </button>
              <button
                type="button"
                onClick={() =>
                  handleMobileNav(() => onNavigate({ name: 'settings' }))
                }
                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isSettings
                    ? 'bg-[#4F46E5] text-white'
                    : 'text-[#111827] hover:bg-[#F8F9FA]'
                }`}
              >
                Settings
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleMobileNav(() => onOpenAuthModal('switch'))}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#111827] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
            >
              Log In
            </button>
          )}
          <button
            type="button"
            onClick={() => handleMobileNav(onOpenHowItWorks)}
            className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#111827] hover:bg-[#F8F9FA] transition-colors cursor-pointer"
          >
            How It Works
          </button>
        </nav>
      )}
    </header>
  );
}
