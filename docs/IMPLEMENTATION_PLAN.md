# Implementation Plan: Visual QA, Responsive Layout & Design System Polish

## 1. Objectives

- Ensure 100% visual integrity, responsive adaptability, and accessibility compliance across 9 core routes and 5 standard viewports (320px, 390px, 768px, 1024px, 1440px).
- Enforce strict monochromatic editorial aesthetics (purging accidental color utilities).
- Ensure seamless deep-linking to the Fast Check-in Terminal via `/admin/attendance`.
- Verify full regression safety across all transactional and administrative workflows.

---

## 2. Architectural & Component Changes

### 2.1 Navigation & Responsive Layout (`components/SiteHeader.tsx`)
- **Problem:** On 320px ultra-compact mobile viewports, the brand title and full "Developer Student Community" subtitle, combined with the "Register" button and hamburger button, exceeded the 320px container, pushing the menu button off-screen.
- **Solution:**
  - Applied `shrink-0` to the brand avatar.
  - Replaced static text with `hidden sm:inline` for the secondary brand subtitle.
  - Standardized action buttons with compact padding (`px-2.5 py-1 text-xs`).
  - Rendered a full-width "Register for Blueprints’27" button inside the mobile drawer.
  - Attached an Escape key event handler to dismiss the drawer.

### 2.2 Flagship Hero & Live Metrics (`app/page.tsx`)
- **Problem:** Side-by-side CTA buttons overflowed on 320px screens. Wide `gap-8` in the 3-column metrics grid caused metric labels like "REGISTRATIONS" to clip on small screens.
- **Solution:**
  - Applied `flex-col sm:flex-row w-full sm:w-auto` to the CTA button group.
  - Adjusted the metrics grid to `gap-4 sm:gap-8` and added `truncate` with `text-2xl sm:text-4xl` font sizes.

### 2.3 Strict Monochromatic Editorial Design System
- **Problem:** Several components used colored badges (`emerald-600`, `rose-600`, `amber-600`), conflicting with the black-and-white editorial aesthetic.
- **Solution:**
  - Replaced all status indicators with high-contrast grayscale equivalents:
    - Active / Approved: `#111111` background, `#FFFFFF` text, `live-dot` in monochrome.
    - Neutral / Pending / In-Transit: `#F5F5F5` background, `#111111` text, `#E5E5E5` border.
    - Destructive / Revoked / Error: Inverted solid `#111111` badge or crisp `#111111` border with `#FAFAFA` background.
  - Applied updates across:
    - `components/EventRegistrationForm.tsx` (validation errors, asterisks, confirmation panel)
    - `app/events/[slug]/page.tsx` (registration status tag)
    - `app/lookup/page.tsx` (attendance badge, certificate card, error boxes)
    - `app/verify/page.tsx` (input error borders and helper text)
    - `app/verify/[id]/page.tsx` (authenticity card, revocation notice, not-found banner)
    - `app/admin/page.tsx` (event status, registration badges, certificate states, email queue states, check-in terminal)

### 2.4 Fast Check-in Terminal Routing (`app/admin/attendance/page.tsx` & `app/admin/page.tsx`)
- **Problem:** Navigating to `/admin/attendance` returned a 404 because the admin dashboard was a single-page tabbed interface.
- **Solution:**
  - Created `app/admin/attendance/page.tsx` which performs an authoritative redirect to `/admin?tab=attendance`.
  - Added URL search parameter synchronization in `app/admin/page.tsx`:
    - On component mount, the tab is set from `?tab=...`.
    - Switching tabs updates the URL via `window.history.replaceState`.
    - Volunteer staff navigating to `/admin/attendance` directly land on the Fast Check-in Terminal.

### 2.5 Modal Accessibility & Keyboard Navigation
- **Problem:** Administrative modals lacked ARIA dialog attributes and could not be dismissed via keyboard.
- **Solution:**
  - Added Escape key listeners for confirmation, revocation, and creation modals.
  - Decorated all modal overlay containers with `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, and `aria-label="Close dialog"`.
  - Added `autoFocus` to Cancel buttons in confirmation dialogs and primary input fields in creation modals for keyboard efficiency.

### 2.6 Test Database Isolation
- **Problem:** Vitest integration tests ran directly against `data/dsc_events.db`, persisting hundreds of dummy records ("Test Sprint", "test-user-*") into the public event ledger.
- **Solution:**
  - Injected `process.env.DATABASE_URL = process.env.DATABASE_URL || "file:data/dsc_events_test.db"` into `vitest.config.ts`.
  - Isolated test fixtures to `data/dsc_events_test.db` while protecting `data/dsc_events.db`.

---

## 3. Automated Visual QA Architecture

- Created `scripts/capture-all.mjs` using Node.js `child_process.spawn` and the Chrome DevTools Protocol (`Page.captureScreenshot` & `Emulation.setDeviceMetricsOverride`).
- Overcame the Windows Chrome minimum window width constraint (~500px) by overriding device metrics at the protocol level.
- Injected an active administrative session cookie (`dsc_admin_token`) via `Network.setCookie` prior to navigating to `/admin` and `/admin/attendance`, ensuring screenshots capture the full operational interface and check-in terminal rather than unauthenticated login boxes.
- Implemented `data-admin-ready="true"` container detection in `app/admin/page.tsx` with DOM polling in `capture-all.mjs` to ensure deterministic rendering prior to image capture.
- Script automatically captures and verifies 45 targets (9 routes × 5 viewports) into `screenshots/`.
