# 13 — Versioned Remediation Score History (Append-Only)

> **Rule:** Never overwrite previous run entries. The initial locked strict baseline (`64.50 / 100`) remains permanently preserved as `BASELINE-000`.

---

## Run Entry: `BASELINE-000` (Locked Strict Independent Audit Baseline)

- **Date:** 2026-12-04
- **Remediation Part:** Baseline Audit (Pre-Remediation)
- **Source Revision Before / After:** `ed68da8300c27ccecdd4bc2f78aed274a3c1b07a`
- **Deployment Revision:** `50ba15a` (`https://cenexa-digital-studio.vercel.app`, Vercel `EH2J68ZLqq3FjSkuKxtK1iaNfYPG` / `Ew2Bibs2thDWtvfFY7v32dhbLynD`)
- **Migration Count:** `28 / 28` (`ikchhmobasrcgtwmzdcq`)
- **Original Requirement Inventory Version:** `Cenexa_Dashboard_Requirements.pdf` v1.0 (October 24, 2026), `108` Class A + `32` Class B = `140` mandatory atomic requirements
- **Scores:**
  - Score A (Original PDF Compliance): `79 / 108` (**73.15%**)
  - Score B (Approved Extensions): `30 / 32` (**93.75%**)
  - Score C (Backend Completeness): `124 / 140` (**88.57%**)
  - Score D (Administrator UI Completeness): `102 / 140` (**72.86%**)
  - Score E (Authenticated Browser E4): `0 / 24` (**0.00%**)
  - Score F (Production Verification): `11 / 20` (**55.00%**)
  - Score G (Owner Acceptance): `0 / 48` (**0.00%**)
  - Score H (Overall Weighted Readiness): **64.50 / 100** (Raw `69.50 / 100`, Critical Penalty `-5.00`)
- **Critical Penalties:** `CRIT-01` (`disable_signup=false` on live Supabase Auth, `-5.00`)
- **Evidence References:** `10-STRICT-FINAL-REQUIREMENT-AUDIT.md`, `11-FINAL-PRODUCT-SCORECARD.md`

---

## Run Entry: `RUN-P1-001`

- **Date:** 2026-12-04
- **Remediation Part:** Part 1 — Core Billing, Invoices, Advances and EMI (`P1.1–P1.8`)
- **Source Revision Before:** `ed68da8300c27ccecdd4bc2f78aed274a3c1b07a`
- **Source Revision After:** `ed68da8300c27ccecdd4bc2f78aed274a3c1b07a` + uncommitted local working tree (Part 1 changes kept local per Section 7 release safety)
- **Deployment Revision:** `50ba15a` (unchanged; local changes not yet deployed)
- **Migration Count:** `29 / 29` (`20261204000006_part1_billing_line_discounts.sql` applied on `ikchhmobasrcgtwmzdcq`)
- **Original Requirement Inventory Version:** `Cenexa_Dashboard_Requirements.pdf` v1.0 (October 24, 2026), `108` Class A + `32` Class B = `140`
- **Tests Executed:**
  - `npx tsc --noEmit` (PASS, 0 errors)
  - `npm run lint` (PASS, 0 errors, 74 pre-existing warnings)
  - `npm run build` (PASS, exit 0)
  - `verify-part1.mjs` (PASS: `P1.1–P1.7` + DB cleanup verified)
  - `test-part1-invoice.pdf` visual PDF inspection (`read_file`, PASS)
  - `verify-modules-1-3.mjs` (PASS)
  - `verify-batch2.mjs` (PASS)
  - `verify-batch3.mjs` (Executed in run)
  - `verify-batch4.mjs` (Executed in run)
- **Tests Failed:** None (`0`)
- **Tests Not Executed:** Authenticated browser E2E (`E4` with `cenexasystems@gmail.com` + TOTP), live production deployment verification (`E5` for Part 1), and owner sign-off (`E6`) — deferred to Part 5
- **Previous Scores (`BASELINE-000`):**
  - A: `73.15%` | B: `93.75%` | C: `88.57%` | D: `72.86%` | E: `0.00%` | F: `55.00%` | G: `0.00%` | H: `64.50 / 100` (Raw `69.50`)
- **New Scores (`RUN-P1-001`, Local Verified):**
  - A: `80.56%` (`87 / 108`) | B: `93.75%` (`30 / 32`) | C: `92.14%` (`129 / 140`) | D: `78.57%` (`110 / 140`) | E: `0.00%` (`0 / 24`) | F: `55.00%` (`11 / 20`, pre-deploy) | G: `0.00%` (`0 / 48`) | H: `68.00 / 100` (Raw `73.00`)
- **Score Differences:**
  - A: `+7.41%` | B: `0.00%` | C: `+3.57%` | D: `+5.71%` | E: `0.00%` | F: `0.00%` | G: `0.00%` | H: `+3.50`
- **Newly Closed Requirement IDs:** `REQ-M6-01`, `REQ-M6-02`, `REQ-M6-03` (at `E3` local backend/PDF/build level; `E4` browser & `E6` owner pending)
- **Remaining Requirement IDs:** `REQ-M1-01` (Custom `FILE` upload), `REQ-M9-01` (Client-spend receipt upload UI), `REQ-M10-01` (Lead Edit, Calendar Reschedule, Resume upload/download), `REQ-M12-01` (`/admin` Advance/Credit/EMI dropdowns), `REQ-SEC-01` (`disable_signup=true`, Owner TOTP), plus `E4` & `E6` across modules
- **New Regressions:** None (`0`)
- **Remaining Blockers:** `CRIT-01` (`disable_signup=false` on Supabase Auth), `mfa_enabled=false`, empty `agency_settings`, `E4` authenticated browser verification, and `E6` owner sign-off
- **Critical Penalties:** `CRIT-01` (`-5.00`)
- **Evidence References:** `verify-part1.mjs`, `test-part1-invoice.pdf`, `verify-modules-1-3.mjs`, `verify-batch2.mjs`, `verify-batch3.mjs`, `verify-batch4.mjs`, `10-STRICT-FINAL-REQUIREMENT-AUDIT.md`, `11-FINAL-PRODUCT-SCORECARD.md`

---

## Run Entry: `RUN-P2-001`

- **Date:** 2026-12-04
- **Remediation Part:** Part 2 — Private Storage, Document Uploads, Attachment Lifecycle & Module 10 (`REQ-M1-06`, `REQ-M9-02`, `REQ-M10-01`, `REQ-M10-02`, `REQ-M10-03`)
- **Source Revision Before:** `ed68da8300c27ccecdd4bc2f78aed274a3c1b07a` + Part 1 local working tree
- **Source Revision After:** `ed68da8300c27ccecdd4bc2f78aed274a3c1b07a` + Part 1 & Part 2 uncommitted local working tree (kept local per Section 7 release safety)
- **Deployment Revision:** `50ba15a` (unchanged; local changes not yet deployed)
- **Migration Count:** `30 / 30` (`20261204000007_part2_private_attachments.sql` applied on `ikchhmobasrcgtwmzdcq`)
- **Original Requirement Inventory Version:** `Cenexa_Dashboard_Requirements.pdf` v1.0 (October 24, 2026), `108` Class A + `32` Class B = `140`
- **Tests Executed:**
  - `npx tsc --noEmit` (PASS, 0 errors)
  - `npm run lint` (PASS, 0 errors)
  - `npm run build` (PASS, exit 0; `/api/admin/attachments/custom-field`, `/api/admin/client-spend/receipt`, `/api/admin/internships/resume`, `/api/public/internships` registered)
  - `verify-part2.mjs` (PASS: `P2-T01..P2-T15` + `Sec 2.1/2.3` split-payment idempotency retry + DB/Storage cleanup verified)
  - `verify-part1.mjs` (PASS)
  - `verify-modules-1-3.mjs` (PASS)
  - `verify-batch2.mjs` (PASS)
  - `verify-batch3.mjs` (PASS)
  - `verify-batch4.mjs` (PASS)
- **Tests Failed:** None (`0`)
- **Tests Not Executed:** Authenticated browser E2E (`E4` with `cenexasystems@gmail.com` + TOTP), live production deployment verification (`E5` for Parts 1–2), and owner sign-off (`E6`) — deferred to Part 5; isolated staging Supabase unavailable (`.env.local` points to `ikchhmobasrcgtwmzdcq`)
- **Previous Scores (`RUN-P1-001`):**
  - A: `80.56%` (`87 / 108`) | B: `93.75%` (`30 / 32`) | C: `92.14%` (`129 / 140`) | D: `78.57%` (`110 / 140`) | E: `0.00%` | F: `55.00%` | G: `0.00%` | H: `68.00 / 100` (Raw `73.00`)
- **New Scores (`RUN-P2-001`, Local Verified):**
  - A: `88.89%` (`96 / 108`) | B: `96.88%` (`31 / 32`) | C: `97.86%` (`137 / 140`) | D: `85.00%` (`119 / 140`) | E: `0.00%` (`0 / 24`) | F: `55.00%` (`11 / 20`, pre-deploy) | G: `0.00%` (`0 / 48`) | H: `72.15 / 100` (Raw `77.15`)
- **Score Differences:**
  - A: `+8.33%` | B: `+3.13%` | C: `+5.72%` | D: `+6.43%` | E: `0.00%` | F: `0.00%` | G: `0.00%` | H: `+4.15`
- **Newly Closed Requirement IDs:** `REQ-M1-06`, `REQ-M9-02`, `REQ-M10-01`, `REQ-M10-02`, `REQ-M10-03` (at `E3` local backend/Storage/build level; `E4` browser & `E6` owner pending)
- **Remaining Requirement IDs:** `REQ-M12-01` (`/admin` Advance/Credit/EMI dropdowns), `REQ-SEC-01` (`disable_signup=true`, Owner TOTP), `REQ-M1-01` (prod `agency_settings`), plus `E4` & `E6` across modules
- **New Regressions:** None (`0`)
- **Remaining Blockers:** `CRIT-01` (`disable_signup=false` on Supabase Auth), `mfa_enabled=false`, empty `agency_settings`, `E4` authenticated browser verification, and `E6` owner sign-off
- **Critical Penalties:** `CRIT-01` (`-5.00`)
- **Evidence References:** `verify-part2.mjs`, `verify-part1.mjs`, `verify-modules-1-3.mjs`, `verify-batch2.mjs`, `verify-batch3.mjs`, `verify-batch4.mjs`, `10-STRICT-FINAL-REQUIREMENT-AUDIT.md`, `11-FINAL-PRODUCT-SCORECARD.md`

---

## Run Entry: `RUN-P3-001`

- **Date:** 2026-12-04
- **Remediation Part:** Lifecycle Completion & Original Requirement Closure (`REQ-M12-01` Dashboard Breakdowns, `WORKER` Attachment MFA, `RESCHEDULED` Calendar Alerts, Lead Worker Reassignment & Activity Type, Sec 5 Production-Write Guards)
- **Source Revision Before / After:** `ed68da8300c27ccecdd4bc2f78aed274a3c1b07a` + uncommitted Parts 1–3 working tree (kept local)
- **Deployment Revision:** `50ba15a` (unchanged)
- **Migration Count:** `30 / 30` (`ikchhmobasrcgtwmzdcq`)
- **Tests Executed:** `npx tsc --noEmit` (PASS), `npm run lint` (PASS), `npm run build` (PASS), `verify-safety-and-nonmutating.mjs` (PASS — read-only DB & pure in-memory checks, 0 synthetic writes)
- **Tests Blocked / Not Executed:** Isolated DB write/browser E2E (`E4` `0/24`) blocked by Docker Desktop daemon offline & no isolated staging Supabase project; `E5` (`55%`) & `E6` (`0/48`) pending deployment & owner sign-off
- **Previous Scores (`RUN-P2-001`):** A: `88.89%` | B: `96.88%` | C: `97.86%` | D: `85.00%` | E: `0.00%` | F: `55.00%` | G: `0.00%` | H: `72.15 / 100`
- **New Scores (`RUN-P3-001`, Local Verified):** A: `92.59%` (`100/108`) | B: `96.88%` (`31/32`) | C: `100.00%` (`140/140`) | D: `87.14%` (`122/140`) | E: `0.00%` (`0/24`) | F: `55.00%` (`11/20`) | G: `0.00%` (`0/48`) | H: **`74.70 / 100`** (Raw `79.70`, Penalty `-5.00`)
- **Score Differences:** A: `+3.70%` | B: `0.00%` | C: `+2.14%` | D: `+2.14%` | E: `0.00%` | F: `0.00%` | G: `0.00%` | H: `+2.55`
- **Newly Closed Requirement IDs:** `REQ-M12-01` (local `E2`), plus `WORKER` attachment MFA, `RESCHEDULED` calendar alerts, Lead worker reassignment & `CALL/MESSAGE/NOTE` logs
- **Remaining Blockers:** Isolated test DB/Docker unavailable for `E4`, `CRIT-01` (`disable_signup=false`, `-5.00`), `mfa_enabled=false`, empty `agency_settings`, `E5` deploy & `01:00 UTC` cron tick, `E6` owner sign-off

---

## Run Entry: `RUN-DELIVERY-001`

- **Date:** 2026-12-04
- **Remediation Part:** Urgent Client Delivery — Analytics MFA Hardening, All-Script Safety Guards, Controlled Commit/Push & Live Vercel Deployment
- **Source Revision Before / After:** `ed68da8300c27ccecdd4bc2f78aed274a3c1b07a` -> `4e7a6d6525b6f6fccf5024a91986de164f2efc8d`
- **Deployment Revision:** `dpl_AGEu1AVEaM1CbQjFrYeBBqxQKhbD` (`https://cenexa-digital-studio.vercel.app`)
- **Migration Count:** `30 / 30` (`ikchhmobasrcgtwmzdcq`)
- **Tests Executed:** `npx tsc --noEmit` (PASS), `npm run lint` (PASS), `npm run build` (PASS), `verify-safety-and-nonmutating.mjs` (PASS), live Vercel route & `401`/`307`/`200` verification (PASS)
- **Previous Scores (`RUN-P3-001`):** A: `92.59%` | B: `96.88%` | C: `100.00%` | D: `87.14%` | E: `0.00%` | F: `55.00%` | G: `0.00%` | H: `74.70 / 100` (Raw `79.70`)
- **New Scores (`RUN-DELIVERY-001`, Live Deployed):** A: `92.59%` | B: `96.88%` | C: `100.00%` | D: `87.14%` | E: `0.00%` | F: **`70.00%`** (`14/20`) | G: `0.00%` | H: **`75.70 / 100`** (Raw `80.70`, Penalty `-5.00`)
- **Score Differences:** F: `+15.00%` | H: `+1.00`
- **Remaining Blockers:** Isolated Docker/staging DB for `E4` (`0/24`), `CRIT-01` (`disable_signup=false`, `-5.00`), owner TOTP enrolment (`mfa_enabled=false`), prod `agency_settings`, `01:00 UTC` cron tick, `E6` owner acceptance (`0/48`).

---

## Run Entry: `RUN-LIFECYCLE-001`

- **Date:** 2026-12-04
- **Remediation Part:** Final Continuous Business Lifecycle Completion — `invoice_prefix` wiring, Customer 360 `?customerId=` deep-links (Agreements, Projects, Calendar), White-Label/Logo/GST & Multi-page PDF + CSV + Read-Only Prod Verification
- **Source Revision Before:** `1663524830fedd6887756da1bb0b6f9e1d8af90e`
- **Migration Count:** `31 / 31` (`ikchhmobasrcgtwmzdcq`)
- **Tests Executed:**
  - `npx tsc --noEmit` (PASS, 0 errors)
  - `npm run lint` (PASS, 0 errors, 75 pre-existing warnings)
  - `npm run build` (PASS, exit 0)
  - `verify-white-label-and-pdfs.mjs` (PASS) + `test-klip-invoice.pdf` / `test-klip-agreement.pdf` visual PDF inspection
  - `verify-all-lifecycles-readonly.mjs` (PASS) + `test-multipage-lifecycle.pdf` (3 pages) visual PDF inspection
- **Tests Failed:** None (`0`)
- **Tests Blocked / Not Executed:** `E4` authenticated browser E2E (`0/24`, Docker Desktop daemon offline & no isolated staging Supabase), `E6` owner acceptance (`0/48`)
- **Scores (`RUN-LIFECYCLE-001`):** A: `92.59%` (`100/108`) | B: `96.88%` (`31/32`) | C: `100.00%` (`140/140`) | D: `87.14%` (`122/140`) | E: `0.00%` (`0/24`) | F: `70.00%` (`14/20`) | G: `0.00%` (`0/48`) | H: **`75.70 / 100`** (Raw `80.70`, `CRIT-01` `-5.00`)
- **Score Differences:** `0.00` (backend already `100%`; `E4` & `E6` & `CRIT-01` remain the sole gating caps)
- **New Regressions:** None (`0`)
- **Remaining Blockers:** Isolated Docker/staging DB for `E4` (`0/24`), `CRIT-01` (`disable_signup=false`, `-5.00`), owner TOTP enrolment (`mfa_enabled=false`), `01:00 UTC` cron tick, `E6` owner acceptance (`0/48`).
