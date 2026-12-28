# StudyBuddy — Project Summary for UI/UX Review

**What it is:** "StudyBuddy" — a web app for students to track study sessions, upload study documents (PDFs/images/code/text), get AI-extracted summaries & notes, generate AI study plans, and revise with detailed/short notes. React 18 + TypeScript SPA with a marketing landing page, auth pages, a 7-page authenticated app, and an admin panel.

## Tech stack
- React 18, TypeScript, Vite 6, React Router 6 (lazy-loaded routes + route-level code splitting)
- Tailwind CSS v4 (CSS-variable token system), lucide-react icons, Recharts (installed, not yet used), Axios
- No component library — all UI is hand-built (Button, Form, Feedback, etc.)
- Auth: email/password + Google OAuth (redirect callback), JWT; separate admin API-key scheme

## Design system — "Warm Glass" style
- **Brand:** warm clay/terracotta (#a85f3c) on an ivory canvas (#f4f0e8) with soft peach/cream/sage ambient light; espresso-brown ink (#24160f). Clay reserved for action/emphasis.
- **Material language:** translucent frosted-glass surfaces (glass tokens: --glass, --glass-strong, --glass-bar, specular rim highlights, inner glow) — Apple-materials inspired. Sidebar + cards float as glass panes over ambient light.
- **Typography:** system SF Pro / Segoe UI Variable for text; "Iowan Old Style / Palatino" serif for display headings.
- **Radii:** cards 1.125rem, panels 1.5rem. **Motion:** iOS-style decelerate/accelerate cubic-bezier curves (.ease-*-quint), prefers-reduced-motion respected everywhere.
- **Dark mode:** full theme via CSS variables, toggle cycles Light → Dark → System.
- **Semantic colors:** success/warning/danger/info each with soft variants.
- **Design tokens:** canvas / surface 1-2-3 / ink 1-2-3 / line / brand (hover/press/soft) / sidebar palette, all in `src/styles/index.css`.

## Layouts (4)
1. **MarketingLayout** — public shell; transparent header that turns into a frosted glass-bar on scroll, anchor nav (Features / How it works / AI planning), auth-aware CTA ("Open dashboard" vs Sign in/Get started), mobile glass sheet menu, footer with link columns.
2. **AuthLayout** — two-column: narrow form column (max 26rem) + right glass aside with 3 "What you get" bullets (hidden on mobile).
3. **AppLayout** — authenticated shell: collapsible glass sidebar (16.5rem ↔ 4.75rem icon rail, persisted, NAV_SECTIONS: Study / Knowledge / Account), sticky glass header, user dropdown menu, mobile edge drawer with scrim + Escape/scroll-lock.
4. **AdminLayout** — distinct denser chrome: sticky glass bar with warning-toned "Admin" badge, wider content (max-w-7xl), "Back to app" link.

## Pages & routes

### Marketing / Auth
- **/ — LandingPage:** hero with typewriter-animated rotating headline, product-preview glass panel (fake weekly bar chart + activity rows + floating streak/notes chips), 6 feature cards (staggered entrance), 4-step "How it works" (Capture → Understand → Plan → Revise), AI planning section with mock notes panel, final CTA.
- **/login & /signup** (guest-only): Google SSO + email/password forms with inline field validation, show/hide password, error banners. Signup adds password-strength meter (3-segment, aria-live). Sessions last 60 min; redirect params supported.
- **/auth/callback:** Google OAuth handoff — three-state UI (working/success/failure), tokens read from URL fragment then scrubbed.
- **404:** compass icon, "Error 404", reassuring copy, buttons to dashboard/home.

### Authenticated app (Sidebar nav = "Study" / "Knowledge" / "Account")
- **/app — Dashboard:** welcome header + "Upload document" CTA; 4 StatCards (documents, subjects, notes in last 30 days, reading time); "Recent documents" list (top 5, link to detail); "Subjects" card with CSS progress bars per subject share. Full empty/loading/error states — empty state funnels to upload.
- **/app/tracker — Study Tracker:** ⚠️ STUB ("coming soon"). Intended: log & review study sessions with a timer.
- **/app/planner — AI Study Planner:** ⚠️ STUB. Intended: generate a week-by-week AI learning roadmap.
- **/app/revision — Revision Center:** ⚠️ STUB. Intended: due reviews & flashcards.
- **/app/library (and /app/library/:id):** biggest page (~1000 lines). List view: time-range segmented filter, subject filter with autocomplete datalist, search, clickable subject chips with counts, document card grid (badges, summaries, topics, hover delete). Detail view: summary card + six optional blocks (topics, keywords, concepts, technologies, objectives, prerequisites), extracted-text panel, metadata aside (subject/language/difficulty/reading time/revision priority) + "content signals" badges (code examples, algorithm, formula, diagram) + "analysis confidence". **UploadModal:** drag-and-drop dropzone, file type/size validation, form fields (title/source type/subject/learning date/description), two-phase progress (upload % → AI "processing" with elapsed ticker), "Missing Gemini API key" error linking to Settings.
- **/app/notes (and /app/notes/:id):** list view with time filter + kind toggle ("Detailed notes" vs "Short notes", counts); detail view renders Detailed Notes (overview + sections + lists of important points/examples/best practices/common mistakes/revision tips) and Short Notes (summary, key concepts, definitions, formulas, code blocks, interview tips, mnemonics, revision checklist).
- **/app/settings:** card stack — Profile (avatar, editable name + image URL, provider badge), Gemini API key card (masked field, saved badge, AI Studio link), Appearance (theme segmented), Connection (API origin + copy), Account (danger sign-out).

### /admin — AdminPage
API-key "UnlockGate" (or use signed-in account) → user table (scrollable, provider + active badges, view/delete actions), debounced search, user-detail drawer showing their documents & notes, confirm dialog for destructive delete.

## Shared UI components (src/components/ui)
Button, Form (TextField, Select, etc.), Feedback (Skeleton, EmptyState, ErrorState, InlineSpinner), Overlay (drawer/dialog), ConfirmDialog logic, StatCard, SearchInput, SegmentedControl, Pagination, Avatar, CountUp, Logo, ThemeToggle, Toaster/ToastContext, Surface, GoogleButton, ErrorBoundary.

## Patterns & quality notes
- Every data page: useAsync hook → Skeleton loading → EmptyState (with CTA) / ErrorState (with retry); toasts for feedback.
- Strong a11y: skip-to-content links, aria labels/live regions/pressed/expanded states, focus management on route change, sr-only fallbacks for animations, reduced-motion handling.
- Responsive: sm/md/lg grids, mobile drawer nav, breakpoint hook.

## Where the app needs design help (context for review)
1. Three of seven app pages (Tracker, Planner, Revision) are empty stubs — they need full UI designed from scratch.
2. Recharts is installed but unused — the app currently uses hand-rolled CSS bars only.
3. The overall design is cohesive "warm glass"; goal is to push UI/UX to a higher level across ALL pages (landing, auth, dashboard, library, notes, settings, admin) — better hierarchy, polish, micro-interactions, density, and consistent patterns.
