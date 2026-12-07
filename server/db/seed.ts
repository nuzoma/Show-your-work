import { Feedback, Notification, Project, User } from '../../src/types';
import {
  computeReviewerAchievements,
  computeReviewerSummary,
} from '../../src/utils/reputation';

/** Everything createSeedData() builds; seed-db.ts writes it to Postgres. */
export interface SeedData {
  users: User[];
  projects: Project[];
  feedback: Feedback[];
  notifications: Notification[];
}

export function createSeedData(): SeedData {
  const users: User[] = [
    {
      id: 'user-julian',
      name: 'Julian Vance',
      email: 'julian@showyourwork.demo',
      emailNotifications: true,
      role: 'Staff Product Designer',
      bio: 'Design systems & conversion flows. I focus on visual hierarchy, clear CTAs, and removing friction from checkout and onboarding.',
      primaryCraft: 'UI/UX',
      avatarInitials: 'JV',
      avatarBg: '#EDE9FE',
      avatarText: '#5B21B6',
      joinedAt: '2026-11-18T10:00:00Z',
    },
    {
      id: 'user-maya',
      name: 'Maya Lin',
      email: 'maya@showyourwork.demo',
      emailNotifications: true,
      role: 'Product Designer',
      bio: 'Designing calm consumer tools and SaaS onboarding experiences. Always looking for honest critique on spacing and copy.',
      primaryCraft: 'UI/UX',
      avatarInitials: 'ML',
      avatarBg: '#DBEAFE',
      avatarText: '#1D4ED8',
      joinedAt: '2026-11-19T14:20:00Z',
    },
    {
      id: 'user-elena',
      name: 'Elena Rostova',
      email: 'elena@showyourwork.demo',
      emailNotifications: true,
      role: 'Lead UX Writer',
      bio: 'Obsessed with voice, tone, and microcopy that earns user trust without sounding robotic.',
      primaryCraft: 'Product Writing',
      avatarInitials: 'ER',
      avatarBg: '#D1FAE5',
      avatarText: '#047857',
      joinedAt: '2026-11-20T09:15:00Z',
    },
    {
      id: 'user-marcus',
      name: 'Marcus Chen',
      email: 'marcus@showyourwork.demo',
      emailNotifications: true,
      role: 'Frontend Architect',
      bio: 'Building fast, accessible data visualization interfaces and crisp design-engineered web apps.',
      primaryCraft: 'Frontend Dev',
      avatarInitials: 'MC',
      avatarBg: '#FFEDD5',
      avatarText: '#C2410C',
      joinedAt: '2026-11-21T16:45:00Z',
    },
    {
      id: 'user-priya',
      name: 'Priya Nair',
      email: 'priya@showyourwork.demo',
      emailNotifications: true,
      role: 'Brand & Packaging Director',
      bio: 'Crafting tactile print identities, packaging systems, and warm editorial typography.',
      primaryCraft: 'Brand Design',
      avatarInitials: 'PN',
      avatarBg: '#FFE4E6',
      avatarText: '#BE123C',
      joinedAt: '2026-11-22T11:30:00Z',
    },
  ];

  const projects: Project[] = [
    {
      id: 'proj-julian-tokens',
      authorId: 'user-julian',
      title: 'Design System Elevation & Surface Audit',
      craft: 'UI/UX',
      imageUrl: '/src/assets/images/project_fintech_checkout_1795847834899.jpg',
      liveUrl: 'https://figma.com/file/elevation-token-audit',
      description:
        'Refactored our multi-surface card elevation tokens so white content cards sit cleanly on #F8F9FA without heavy drop shadows or competing borders.',
      pinnedQuestion:
        'Do the card boundaries read cleanly at a glance, or should the active summary card use a slightly stronger border?',
      taggedReviewerIds: ['user-maya', 'user-elena'],
      createdAt: '2026-11-27T21:30:00Z',
      updates: [],
    },
    {
      id: 'proj-auraflow',
      authorId: 'user-maya',
      title: 'AuraFlow Subscription Checkout',
      craft: 'UI/UX',
      imageUrl: '/src/assets/images/project_fintech_checkout_1795847834899.jpg',
      liveUrl: 'https://auraflow.design/checkout-v2',
      description:
        'A two-column SaaS subscription checkout designed to reduce cart abandonment during the annual billing step. Built to keep payment details airy while anchoring the order summary on the right.',
      pinnedQuestion:
        'Does the primary "Confirm & Pay" button have enough visual contrast against the pastel card surface?',
      createdAt: '2026-11-27T18:10:00Z',
      updates: [],
    },
    {
      id: 'proj-julian-palette',
      authorId: 'user-julian',
      title: 'Accessible Command Palette Hook',
      craft: 'Frontend Dev',
      liveUrl: 'https://github.com/julianvance/use-command-palette',
      codeSnippet: `export function useCommandPalette(items: CommandItem[]) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((i) => i.label.toLowerCase().includes(q)) : items;
  }, [items, query]);

  useEffect(() => {
    setActiveIndex((idx) => Math.min(idx, Math.max(0, filtered.length - 1)));
  }, [filtered.length]);

  return { query, setQuery, activeIndex, setActiveIndex, filtered };
}`,
      description:
        'A zero-dependency React hook managing keyboard roving focus, ARIA active-descendant IDs, and instant filtering for command menus without stealing focus from inputs.',
      pinnedQuestion:
        'Does clamping activeIndex in an effect feel clean, or is resetting to 0 on query change more predictable for keyboard users?',
      createdAt: '2026-11-27T14:20:00Z',
      updates: [],
    },
    {
      id: 'proj-handbook',
      authorId: 'user-elena',
      title: 'Voice & Tone Editorial Handbook',
      craft: 'Product Writing',
      imageUrl: '/src/assets/images/project_editorial_handbook_1795847835017.jpg',
      liveUrl: 'https://handbook.contentcraft.org',
      writingExcerpt:
        'When a payment fails, never blame the customer or hide behind vague error codes. Lead with what happened in plain language, reassure them their data is safe, and offer one immediate recovery action.',
      description:
        'An internal-turned-public UX writing style guide pairing voice principles directly with typography scale rules so product engineers and writers share one vocabulary.',
      pinnedQuestion:
        'Is Section 1.2 concise enough to scan during a PR review, or do the definition callouts slow readers down?',
      createdAt: '2026-11-26T15:30:00Z',
      updates: [
        {
          id: 'upd-1',
          imageUrl: '/src/assets/images/project_editorial_handbook_1795847835017.jpg',
          note: 'Shortened the Section 1.2 callouts by 35% and added concrete before/after microcopy pairs based on Maya’s review.',
          linkedFeedbackId: 'fb-elena-1',
          createdAt: '2026-11-27T09:00:00Z',
        },
      ],
    },
    {
      id: 'proj-telemetry',
      authorId: 'user-marcus',
      title: 'Calm Telemetry Web Analytics',
      craft: 'Frontend Dev',
      imageUrl: '/src/assets/images/project_climate_dashboard_1795847835948.jpg',
      liveUrl: 'https://calmtelemetry.dev/demo',
      codeSnippet: `function formatDelta(value: number, invertPolarity = false) {
  const positive = invertPolarity ? value < 0 : value > 0;
  return {
    label: \`\${value > 0 ? '+' : ''}\${value.toFixed(1)}%\`,
    tone: positive ? 'emerald' : 'amber',
  };
}`,
      description:
        'A lightweight privacy-first analytics dashboard focused on readability without dark-mode neon overload. Uses SVG sparklines and tabular numerals across all engagement rows.',
      pinnedQuestion:
        'Do the inline sparklines in the engagement table help you scan bounce-rate trends, or do they compete with the page views column?',
      createdAt: '2026-11-25T12:00:00Z',
      updates: [],
    },
    {
      id: 'proj-lysluna',
      authorId: 'user-priya',
      title: 'Lys & Luna Apothecary Identity',
      craft: 'Brand Design',
      imageUrl: '/src/assets/images/project_botanical_brand_1795847835856.jpg',
      description:
        'Full stationery and rigid box packaging system for a small-batch botanical skincare studio. Designed around blind-embossed letterheads and soft lavender wax seals.',
      pinnedQuestion:
        'Does the monogram wax seal feel contemporary alongside the geometric sans-serif wordmark, or too traditional?',
      createdAt: '2026-11-24T17:45:00Z',
      updates: [],
    },
    {
      id: 'proj-kanso',
      authorId: 'user-maya',
      title: 'Kanso Daily Reading Tracker',
      craft: 'UI/UX',
      imageUrl: '/src/assets/images/project_mobile_habit_1795847836475.jpg',
      description:
        'An iOS reading companion focused on calm daily habits rather than aggressive streak guilt. Features a soft peach progress ring and single-tap resume card.',
      pinnedQuestion:
        'Is the 70% progress ring on the home screen clear without a sub-label explaining the daily minute target?',
      createdAt: '2026-11-23T11:20:00Z',
      updates: [],
    },
    {
      id: 'proj-illustrations',
      authorId: 'user-priya',
      title: 'Quiet Reading Spot Illustrations',
      craft: 'Illustration',
      imageUrl: '/src/assets/images/project_mobile_habit_1795847836475.jpg',
      description:
        'Warm editorial spot illustrations and soft-peach character scenes crafted for mobile empty states and onboarding cards.',
      pinnedQuestion:
        'Do the spot illustrations read cleanly at small mobile card sizes without losing line weight?',
      createdAt: '2026-11-22T15:10:00Z',
      updates: [],
    },
  ];

  // Seed feedback so Julian Vance has Trusted/Expert reputation AND his own projects have unmarked pinned reviews ready to test!
  const feedback: Feedback[] = [
    {
      id: 'fb-julian-proj-1',
      projectId: 'proj-julian-tokens',
      reviewerId: 'user-maya',
      craft: 'UI/UX',
      body: 'The #F8F9FA outer canvas gives the white cards great separation without needing heavy shadows. Around the right-hand summary panel, a 1px #E5E7EB border helps anchor the total.',
      nextStep: 'Keep the 1px border on interactive summary panels and reserve shadows strictly for floating popovers.',
      pin: { x: 72.0, y: 42.0 },
      mark: null,
      hidden: false,
      reports: [],
      createdAt: '2026-11-27T22:10:00Z',
    },
    {
      id: 'fb-julian-proj-2',
      projectId: 'proj-julian-tokens',
      reviewerId: 'user-elena',
      craft: 'UI/UX',
      body: 'Card metadata reads clearly, and removing italics on the questions makes scanning much calmer. The secondary action label could be shortened by two words.',
      nextStep: 'Rename "Review Billing Terms" to "Billing Terms" so it stays on one line across smaller viewports.',
      pin: { x: 34.0, y: 68.0 },
      mark: null,
      hidden: false,
      reports: [],
      createdAt: '2026-11-27T22:40:00Z',
    },
    {
      id: 'fb-julian-dev-1',
      projectId: 'proj-julian-palette',
      reviewerId: 'user-marcus',
      craft: 'Frontend Dev',
      body: 'Memoizing the filtered list and avoiding focus theft is clean. Clamping activeIndex inside useEffect causes an extra render frame after typing narrows the list.',
      nextStep: 'Reset activeIndex directly inside the onQueryChange handler, or derive a clamped index during render instead of useEffect.',
      mark: null,
      hidden: false,
      reports: [],
      createdAt: '2026-11-27T16:05:00Z',
    },
    {
      id: 'fb-aura-1',
      projectId: 'proj-auraflow',
      reviewerId: 'user-julian',
      craft: 'UI/UX',
      body: 'The two-column hierarchy is super clean and the order summary feels trustworthy. However, the white text inside the pastel sky-blue "Confirm & Pay" button sits below 3:1 contrast—it feels disabled rather than primary.',
      nextStep: 'Darken the primary CTA fill to deep ink (#111827) or royal cobalt (#1D4ED8) while keeping the pastel blue for selected payment pills.',
      pin: { x: 35.5, y: 72.5 },
      mark: null,
      hidden: false,
      reports: [],
      createdAt: '2026-11-27T19:05:00Z',
    },
    {
      id: 'fb-aura-2',
      projectId: 'proj-auraflow',
      reviewerId: 'user-elena',
      craft: 'UI/UX',
      body: 'Placement of the 14-day guarantee right under the total is smart. One small copy friction: "Confirm & Pay" next to "Cancel" makes cancelling feel too equal in weight.',
      nextStep: 'Demote "Cancel" to a subtle back link like "← Return to plans" above the header.',
      pin: { x: 52.0, y: 72.5 },
      mark: null,
      hidden: false,
      reports: [],
      createdAt: '2026-11-27T20:15:00Z',
    },
    {
      id: 'fb-elena-1',
      projectId: 'proj-handbook',
      reviewerId: 'user-maya',
      craft: 'Product Writing',
      body: 'Pairing Voice & Tone directly opposite the Typography scale is a great editorial choice. Section 1.2 reads a bit dense when both paragraphs repeat "clarity and conciseness."',
      nextStep: 'Replace the second definition paragraph with two 1-line "Write this / Not this" examples.',
      mark: 'improved',
      markedAt: '2026-11-26T18:00:00Z',
      hidden: false,
      reports: [],
      createdAt: '2026-11-26T16:40:00Z',
    },
    {
      id: 'fb-elena-2',
      projectId: 'proj-handbook',
      reviewerId: 'user-julian',
      craft: 'Product Writing',
      body: 'The right-hand margin tab ("VOICE") makes the physical spread immediately navigable. The body font size in the lower grid could step up 1pt for easier skimming.',
      mark: 'helpful',
      markedAt: '2026-11-26T19:20:00Z',
      hidden: false,
      reports: [],
      createdAt: '2026-11-26T17:10:00Z',
    },
    {
      id: 'fb-telemetry-1',
      projectId: 'proj-telemetry',
      reviewerId: 'user-julian',
      craft: 'Frontend Dev',
      body: 'Tabular figures make the KPI strip effortless to scan. In the engagement table, the mini sparklines are clean, though using green up-arrows for bounce rate increase is semantically confusing.',
      nextStep: 'Flip bounce-rate trend indicators so a rising bounce rate renders muted amber instead of positive mint.',
      mark: 'improved',
      markedAt: '2026-11-25T16:00:00Z',
      hidden: false,
      reports: [],
      createdAt: '2026-11-25T14:20:00Z',
    },
    {
      id: 'fb-lysluna-1',
      projectId: 'proj-lysluna',
      reviewerId: 'user-julian',
      craft: 'Brand Design',
      body: 'The blind deboss on the cream stationery looks refined. The wax seal itself feels modern because it is matte lavender monochrome rather than glossy red, though the L&L inner circle stroke is slightly tight.',
      nextStep: 'Increase inner ring breathing room around "L&L" by ~15% so the emboss catches light cleanly.',
      mark: 'improved',
      markedAt: '2026-11-24T20:10:00Z',
      hidden: false,
      reports: [],
      createdAt: '2026-11-24T19:00:00Z',
    },
    {
      id: 'fb-kanso-1',
      projectId: 'proj-kanso',
      reviewerId: 'user-julian',
      craft: 'UI/UX',
      body: 'The warm peach tone works really well for a calm reading habit—zero anxiety compared to bright streak apps. Moving "45 / 60 mins" inside the ring or directly below "70%" would eliminate scanning left-to-right.',
      nextStep: 'Center "45 / 60m" as a quiet sub-label directly underneath "70%" inside the progress ring.',
      mark: 'improved',
      markedAt: '2026-11-23T15:30:00Z',
      hidden: false,
      reports: [],
      createdAt: '2026-11-23T13:15:00Z',
    },
    {
      id: 'fb-kanso-2',
      projectId: 'proj-kanso',
      reviewerId: 'user-elena',
      craft: 'UI/UX',
      body: 'Love the "Resume Reading" label—much friendlier than "Continue". On the Library screen, "1. 2. 3." numbering feels like a ranked chart rather than reading history.',
      nextStep: 'Replace the numbered list prefixes with the finished date or subtle spine thumbnail alignment.',
      mark: 'helpful',
      markedAt: '2026-11-23T17:00:00Z',
      hidden: false,
      reports: [],
      createdAt: '2026-11-23T14:50:00Z',
    },
    {
      id: 'fb-kanso-3',
      projectId: 'proj-kanso',
      reviewerId: 'user-marcus',
      craft: 'UI/UX',
      body: 'Bottom tab bar icons have crisp 44px touch targets. The dot streak indicator at the bottom could include day initials (M T W...) so users know which days they missed.',
      mark: 'helpful',
      markedAt: '2026-11-24T09:10:00Z',
      hidden: false,
      reports: [],
      createdAt: '2026-11-23T21:00:00Z',
    },
    {
      id: 'fb-illus-1',
      projectId: 'proj-illustrations',
      reviewerId: 'user-maya',
      craft: 'Illustration',
      body: 'The warm peach palette keeps the scene calm and inviting. Slightly thickening the outer book outline will help it stay crisp at 320px card widths.',
      nextStep: 'Bump keyline weight from 1.5px to 2px on the foreground silhouette.',
      pin: { x: 48.0, y: 45.0 },
      mark: null,
      hidden: false,
      reports: [],
      createdAt: '2026-11-22T18:30:00Z',
    },
    {
      id: 'fb-julian-hist-1',
      projectId: 'proj-telemetry',
      reviewerId: 'user-julian',
      craft: 'UI/UX',
      body: 'Left sidebar active state in pastel mint gives clear spatial orientation without heavy dark-rail clutter. Consider pinning the date range selector closer to the main KPI strip.',
      nextStep: 'Align the "Last 30 Days" dropdown with the top-right page header.',
      mark: 'improved',
      markedAt: '2026-11-25T15:00:00Z',
      hidden: false,
      reports: [],
      createdAt: '2026-11-25T13:45:00Z',
    },
    {
      id: 'fb-julian-hist-2',
      projectId: 'proj-lysluna',
      reviewerId: 'user-julian',
      craft: 'UI/UX',
      body: 'Even in print/brand presentation, the card layout spacing on the business cards has strong hierarchy—name, title, and URL read in one natural sweep.',
      mark: 'helpful',
      markedAt: '2026-11-24T21:00:00Z',
      hidden: false,
      reports: [],
      createdAt: '2026-11-24T19:40:00Z',
    },
  ];

  const notifications: Notification[] = [
    {
      id: 'notif-seed-1',
      recipientId: 'user-maya',
      actorId: 'user-julian',
      type: 'tagged',
      projectId: 'proj-julian-tokens',
      message: 'Julian Vance tagged you to review “Design System Elevation & Surface Audit”.',
      read: false,
      createdAt: '2026-11-27T21:35:00Z',
    },
    {
      id: 'notif-seed-2',
      recipientId: 'user-elena',
      actorId: 'user-julian',
      type: 'tagged',
      projectId: 'proj-julian-tokens',
      message: 'Julian Vance tagged you to review “Design System Elevation & Surface Audit”.',
      read: false,
      createdAt: '2026-11-27T21:35:00Z',
    },
  ];

  for (const user of users) {
    const summary = computeReviewerSummary(
      user.id,
      user.primaryCraft,
      projects,
      feedback
    );
    user.unlockedAchievementIds = computeReviewerAchievements(summary)
      .filter((a) => a.unlocked)
      .map((a) => a.id);
  }

  return { users, projects, feedback, notifications };
}

export function createDemoProjectsForUser(
  author: User,
  allUsers: User[]
): { projects: Project[]; feedback: Feedback[] } {
  const now = Date.now();
  const suffix = now.toString(36);
  const peerReviewers = allUsers.filter((u) => u.id !== author.id);
  const r1 = peerReviewers[0]?.id || 'user-maya';
  const r2 = peerReviewers[1]?.id || 'user-elena';

  const uiProject: Project = {
    id: `proj-demo-ui-${suffix}`,
    authorId: author.id,
    title: `${author.name.split(' ')[0]}’s Portfolio Case Study Layout`,
    craft: 'UI/UX',
    imageUrl: '/src/assets/images/project_fintech_checkout_1795847834899.jpg',
    liveUrl: 'https://figma.com/file/demo-case-study',
    description:
      'A clean two-column product presentation built to spotlight key metrics alongside annotated UI screens before sharing with hiring managers.',
    pinnedQuestion:
      'Does the primary action stand out clearly on first glance, or does the summary card compete for attention?',
    createdAt: new Date(now - 60_000).toISOString(),
    updates: [],
  };

  const devProject: Project = {
    id: `proj-demo-dev-${suffix}`,
    authorId: author.id,
    title: 'Keyboard-First Filter & Search Hook',
    craft: 'Frontend Dev',
    liveUrl: 'https://github.com/demo/filter-bar-hook',
    codeSnippet: `export function useFilteredItems<T>(items: T[], query: string, match: (item: T, q: string) => boolean) {
  return useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return items;
    return items.filter((item) => match(item, normalized));
  }, [items, query, match]);
}`,
    description:
      'Lightweight React filter hook keeping search state synced with URL query parameters while avoiding unnecessary re-renders on large lists.',
    pinnedQuestion:
      'Should the matcher callback be stabilized internally with a ref so callers do not need useCallback?',
    createdAt: new Date(now - 120_000).toISOString(),
    updates: [],
  };

  const demoFeedback: Feedback[] = [
    {
      id: `fb-demo-1-${suffix}`,
      projectId: uiProject.id,
      reviewerId: r1,
      craft: uiProject.craft,
      body: 'Strong visual balance between the left preview and right summary column. Moving the primary CTA slightly higher above the secondary note will make the hierarchy unmistakable.',
      nextStep: 'Increase vertical spacing above the secondary disclaimer by 8px so the Indigo CTA owns the bottom anchor.',
      pin: { x: 36.0, y: 71.0 },
      mark: null,
      hidden: false,
      reports: [],
      createdAt: new Date(now - 30_000).toISOString(),
    },
    {
      id: `fb-demo-2-${suffix}`,
      projectId: uiProject.id,
      reviewerId: r2,
      craft: uiProject.craft,
      body: 'The typography scale feels calm and portfolio-ready. One small improvement: the secondary label next to the button reads slightly dense on mobile widths.',
      nextStep: 'Shorten the helper label to one crisp sentence below the action row.',
      pin: { x: 64.0, y: 44.0 },
      mark: null,
      hidden: false,
      reports: [],
      createdAt: new Date(now - 15_000).toISOString(),
    },
    {
      id: `fb-demo-3-${suffix}`,
      projectId: devProject.id,
      reviewerId: r1,
      craft: devProject.craft,
      body: 'Clean API surface! If a consumer passes an inline arrow function for match, useMemo will recompute on every parent render.',
      nextStep: 'Wrap match in a useRef synced on render, or omit it from the dependency array only if documented.',
      mark: null,
      hidden: false,
      reports: [],
      createdAt: new Date(now - 20_000).toISOString(),
    },
  ];

  return {
    projects: [uiProject, devProject],
    feedback: demoFeedback,
  };
}

