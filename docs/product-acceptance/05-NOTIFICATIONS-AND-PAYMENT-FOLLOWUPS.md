# 05 — Notifications & Payment Follow-Ups (Priority Module A)

## 1. Current Architecture & Sources
- **Server Engine:** `getSystemAlerts()` in `src/lib/data/alerts.ts:31-278` (derived dynamically on read, filtered by `notification_states` table).
- **UI Surfaces:**
  - `AdminTopbar` (`src/components/admin/admin-topbar.tsx:24-43`) — bell badge & dropdown refreshed on `pathname` change.
  - `/admin/system/notifications` (`src/app/admin/system/notifications/page.tsx`) — active alarms list + `Snooze` (`Dismiss`) / `Actioned` (`RESOLVED`).
  - `PaymentFollowupsPanel` (`src/components/admin/notifications/followups-panel.tsx`, local uncommitted) — `CALL` / `MESSAGE` / `NOTE` logging, `promisedDate`, `remark`, `payment_followups` history, `Snooze 24h`, and `Record Payment` link.

### 1.1 Notification Sources Matrix (`src/lib/data/alerts.ts`)

| Source Entity | Trigger Condition | Alert Identity (`alert_key`) | Category / Severity | Recipient & Link |
|---|---|---|---|---|
| **Invoices (`invoices`)** | `status NOT IN ('PAID','DRAFT','CANCELLED')` & `balancePaise > 0` & (`dueDate < today` or `OVERDUE`) | `alert-ovd-${inv.id}` | `OVERDUE_INVOICE` / `CRITICAL` | Admin -> `/admin/finance/invoices` |
| **Invoices (`invoices`)** | `dueDate` between `today` and `today + 3 days` (hardcoded!) | `alert-due-${inv.id}` | `UPCOMING_DUE` / `WARNING` | Admin -> `/admin/finance/invoices` |
| **Advance Instalments** | `adv.status !== 'SETTLED'`, `inst.status !== 'PAID'`, `inst.dueDate < today` | `alert-adv-ovd-${inst.id}` | `ADVANCE_TRANCHE` / `CRITICAL` | Admin -> `/admin/finance/advances` |
| **Public Inquiries** | `inq.status === 'NEW'` | `alert-inq-${inq.id}` | `NEW_INQUIRY` / `INFO` | Admin -> `/admin/inquiries` |
| **Meetings (`calendar_events`)** | `status === 'PLANNED'` & `eventDate` within `today..+3d` | `alert-mtg-${mtg.id}` | `UPCOMING_DUE` / `INFO` | Admin -> `/admin/calendar` |
| **Internships** | `app.status === 'NEW'` | `alert-app-${app.id}` | `NEW_INQUIRY` / `INFO` | Admin -> `/admin/management/internships` |
| **Payroll Liabilities** | `w.outstandingLiabilityPaise > 0` | `alert-pay-${w.workerId}` | `UPCOMING_DUE` / `WARNING` | Admin -> `/admin/finance/payroll` |
| **Client Ad Funds** | `PASS_THROUGH_FUND` remaining `< ₹5,000` | `alert-fund-${cid}` | `UPCOMING_DUE` / `WARNING` | Admin -> `/admin/management/client-spend` |

## 2. Remediations Implemented (Local, Uncommitted)
1. **Dynamic Lead Window (`alerts.ts`):** Uses `agency_settings.reminder_lead_days` and `Asia/Kolkata` (`getIstDateString`) instead of a hardcoded 3-day window.
2. **Popup & Sound Runtime Execution (`admin-topbar.tsx`):** `handleRefresh` calls `getSystemAlerts()`, and `AdminTopbar` triggers a right-side corner toast popup (`popupAlarmEnabled`) and Web Audio chime (`soundAlarmEnabled`) without re-firing on unchanged alert batches.
3. **Complete Alert Sources (`alerts.ts`):** Added `EMI_INSTALMENT`, `AGREEMENT_RENEWAL`, `RECURRING_EXPENSE`, and `LEAD_FOLLOWUP` alongside invoices, advance instalments, inquiries, meetings, internships, payroll liabilities, and client ad funds.
4. **Division & State Tabs (`/admin/system/notifications`):** Added `COMBINED` / `WEB_DEV` / `DIGITAL_MKT` division filter and `ALL` / `OVERDUE` / `DUE_TODAY` / `UPCOMING` status tabs.
5. **Follow-up to Payment Context (`followups-panel.tsx`, `payments/page.tsx`):** `Record Payment` navigates with `?customerId=...&invoiceId=...` and pre-opens/pre-selects the customer in `payments/page.tsx`.

## 3. Acceptance Test Cases (Priority A)

| Test ID | Objective | Prerequisite & Nav | Steps & Expected Result | Status |
|---|---|---|---|---|
| **NTF-01** | Upcoming & Overdue Invoice Alert | Unpaid `PENDING` invoice (`INV-TEST-01`, `₹10,000`, due `today+2d` then `today-1d`) | Open `/admin/system/notifications` -> `Due Soon` (`alert-due-...`) appears; when overdue, `Overdue` (`alert-ovd-...`) `CRITICAL` appears. **Negative:** `DRAFT` / `PAID` / `CANCELLED` invoices produce `0` alerts. | **IMPLEMENTED** |
| **NTF-02** | Partial Payment Keeps Alert Active | Record `₹4,000` partial payment at `/admin/finance/payments` | Reload `/admin/system/notifications` -> Alert remains active with updated balance `₹6,000`. | **IMPLEMENTED** |
| **NTF-03** | Full Settlement Clears Alert Automatically | Record remaining `₹6,000` payment | Invoice becomes `PAID` (`balancePaise=0`) -> Alert disappears from active list without manual dismiss. | **IMPLEMENTED** |
| **NTF-04** | Snooze 24h & Expiration | Click `Dismiss` / `Snooze 24h` on `alert-ovd-...` | `notification_states` upserts `state='SNOOZED'`, `snoozed_until=+24h`; disappears until expiry, then returns if still unpaid. | **IMPLEMENTED** |
| **NTF-05** | Resolve Does Not Fake-Settle Debt | Click `Actioned` (`RESOLVED`) | `notification_states.state='RESOLVED'` hides alert, **while `invoices.balance_paise` remains unchanged** (no fictitious payment). | **IMPLEMENTED** |
| **NTF-06** | Call/Message Log & Promised Date | In `PaymentFollowupsPanel`: Activity=`Phone call`, Promised=`+5d`, Notes=`Customer promised NEFT`, click `Save Follow-up` | `payment_followups` row persisted with `actor_email`; survives page reload. **Negative:** Empty remark rejected. | **IMPLEMENTED** (Local) |
| **NTF-07** | Right-Side Popup & Audio Chime | Enable `popupAlarmEnabled=true`, `soundAlarmEnabled=true` in `/admin/system/settings` | Right-side popup + Web Audio chime fires in `AdminTopbar` for due-today/overdue alerts. | **IMPLEMENTED** (Local; awaits interactive browser pass) |
| **NTF-08** | Authorization & Unauthenticated Denial | Call `getSystemAlerts()` / `recordPaymentFollowup()` unauthenticated or as Worker | Rejected (`Unauthorized`). | **IMPLEMENTED** |
