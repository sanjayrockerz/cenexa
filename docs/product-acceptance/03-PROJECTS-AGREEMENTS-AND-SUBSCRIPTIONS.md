# 03 — Projects, Commercial Agreements & Subscriptions

## 1. Projects (`/admin/projects`, `/admin/projects/[id]`)
- **Operations:** Create project (`projects.ts` — persists `project_manager_id`), assign Project Manager & add/remove active execution workers (`project_assignments`), add/edit/complete milestones (`project_milestones`), trigger milestone billing (`updateProjectMilestoneStatus` → `create_milestone_billing_occurrence` guarded by `is_authorized_financial_caller()` + `ON CONFLICT DO NOTHING`), reassign PM (`reassign_project_manager` RPC).
- **Status:** **IMPLEMENTED** (Local; concurrent milestone billing, PM reassignment, and SaaS independence verified in `verify-batch2.mjs`; interactive browser acceptance pending).

## 2. Commercial Agreements (`/admin/commercial/agreements`)
- **Supported Models:** `ONE_TIME`, `SAAS`, `HYBRID`, `DIGITAL_MKT` with independent `agreement_charge_components` (`ONE_TIME`, `WEEKLY`, `MONTHLY`, `YEARLY`, `MILESTONE`).
- **Lifecycle Actions:** Activate, Pause, Resume, Cancel, Amend (`amend_commercial_agreement` RPC — creates version `v+1` preserving historical pricing), Renew (`renew_commercial_agreement` RPC), Reassign Owner (`reassign_agreement_owner` RPC), and Scheduler Execution History (`getBillingExecutionJobs` displaying `billing_execution_jobs`).
- **Billing Scheduler (`/api/internal/billing/scheduler`):** Calls `process_due_billing_schedules` (`advance_billing_date` handles Jan 31 → Feb 28/29 → Mar 31) and `process_due_recurring_expenses`, logging to `billing_execution_jobs`.
- **Status:** **IMPLEMENTED** (Local; month-end/leap-year boundaries, v1->v2 amendments, and concurrent deduplication verified in `verify-batch2.mjs`; first automatic Vercel cron `0 1 * * *` UTC awaiting schedule elapsed).

## 3. Acceptance Cases
| Test ID | Objective | Navigation & Action | Expected Result & Status |
|---|---|---|---|
| **PRJ-01** | Create project + milestones + workers | `/admin/projects` -> New Project -> `/admin/projects/[id]` | `projects`, `project_assignments`, `project_milestones` persisted. **IMPLEMENTED** |
| **AGR-01** | Create Hybrid agreement & generate occurrence | `/admin/commercial/agreements` -> Create -> Activate -> Run Scheduler | `billing_occurrences` row `ELIGIBLE` created once. **IMPLEMENTED** |
| **AGR-02** | Amend & renew agreement | `/admin/commercial/agreements` -> Amend -> Renew | `commercial_agreement_versions` v2 created; v1 `effective_to` closed. **IMPLEMENTED** |
| **AGR-03** | Complete project while SaaS remains active | `/admin/projects/[id]` -> Mark Completed | Project `COMPLETED`; linked `SAAS` agreement stays `ACTIVE`. **IMPLEMENTED** |
