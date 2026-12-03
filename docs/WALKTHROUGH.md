# Walkthrough: Visual QA, Responsive Verification & Operational Guide

## Overview

This guide details the final visual polish, responsive validation across 5 viewport breakpoints, and step-by-step procedures to verify the platform's public and administrative features.

---

## 1. How to Run Visual Verification Locally

### 1.1 Start Production Server
```bash
npm run build
npm start
```
The server will boot on `http://localhost:3000`.

### 1.2 Run Automated Multi-Viewport Capture
```bash
node scripts/capture-all.mjs
```
This script drives Google Chrome via the Chrome DevTools Protocol (CDP) to emulate:
- **320px** (iPhone SE / Ultra-compact mobile)
- **390px** (iPhone 14/15/16 / Standard mobile)
- **768px** (iPad / Tablet portrait)
- **1024px** (Tablet landscape / Small laptop)
- **1440px** (Desktop wide)

Across all 9 core routes:
1. `http://localhost:3000/` (`home`)
2. `http://localhost:3000/events` (`events`)
3. `http://localhost:3000/events/blueprints-27` (`blueprints27`)
4. `http://localhost:3000/lookup` (`lookup`)
5. `http://localhost:3000/verify` (`verify`)
6. `http://localhost:3000/contact` (`contact`)
7. `http://localhost:3000/privacy` (`privacy`)
8. `http://localhost:3000/admin` (`admin`)
9. `http://localhost:3000/admin/attendance` (`admin_attendance`)

All 45 screenshots are saved to the `screenshots/` directory for visual review. The script automatically sets an authenticated `dsc_admin_token` session cookie via CDP, ensuring the `/admin` and `/admin/attendance` screenshots capture the live statistics dashboard, event lists, and attendance scanner rather than the unauthenticated login gate.

---

## 2. Manual Functional Walkthrough

### 2.1 Event Registration
1. Navigate to `http://localhost:3000/events/blueprints-27`.
2. Scroll to the registration card at the bottom of the page.
3. Fill in participant details (Name, Email, College, Track, etc.) and submit.
4. **Verification:**
   - A cryptographic Registration ID is generated and displayed (`BLUE-XXXX-XXXX`).
   - A confirmation panel appears with a QR check-in code and a direct link to the lookup page.
   - Resubmitting with the same email immediately displays a duplicate error alert in monochromatic styling.

### 2.2 Participant Self-Service Lookup
1. Navigate to `http://localhost:3000/lookup`.
2. Enter your Registration ID and matching email address.
3. Click **Search Registration Record**.
4. **Verification:**
   - Displays confirmed status, event details, problem statement track, and QR check-in token.
   - Attempting a query with an unmatched or attacker email returns a clean 404 without leaking participant existence or PII.

### 2.3 Contactless Attendance Terminal
1. Navigate directly to `http://localhost:3000/admin/attendance`.
2. The URL seamlessly redirects to `/admin?tab=attendance` and automatically switches to the **Fast Check-in Terminal** tab.
3. Enter or scan a valid Registration ID (e.g., `BLUE-XXXX-XXXX`).
4. **Verification:**
   - Attendance is instantly confirmed with participant name and timestamp.
   - Re-entering the same ID immediately flags the record as already checked in with the original timestamp (HTTP 409 Conflict).

### 2.4 Certificate Verification & Download
1. Navigate to `http://localhost:3000/verify/CERT-BP27-DEMO-9999`.
2. **Verification:**
   - Displays the authentic credential card, recipient name, conference title, issuance timestamp, and SHA-256 fingerprint.
   - Clicking **Download Official Certificate (PDF)** generates and downloads an authentic landscape A4 certificate in pure TypeScript.
3. Navigate to an invalid ID (`http://localhost:3000/verify/CERT-INVALID-0000`).
   - Displays a clean monochromatic "Credential Record Not Found" card.

---

## 3. Automated Test Suite Execution

Run the complete regression suite:
```bash
npm test
```
- **15 Test Files:** 100% passing.
- **59 Automated Tests:** Covers registration, capacity race conditions, CSV sanitization, auth scrypt hashing, email quota tracking, Cloudflare Worker cron scheduler, and certificate lifecycle.
