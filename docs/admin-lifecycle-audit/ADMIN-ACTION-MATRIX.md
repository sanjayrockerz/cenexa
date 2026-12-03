# Admin Action Matrix

## Legend

- **Functional** — handler reaches a validated persistent operation.
- **Partial** — some local behavior exists, but persistence, authorization or related records are incomplete.
- **UI only** — control renders or changes local state without a business mutation.
- **Demo only** — fixture/in-memory behavior is presented as an operational workflow.
- **Failed** — browser/runtime error prevents use.

## Matrix

| Route/module | Actions inspected | Classification | Exact evidence |
|---|---|---|---|
| `/admin/login` | Sign in, demo login, MFA | Failed / Demo only | [`src/app/admin/login/page.tsx`](../../src/app/admin/login/page.tsx), [`src/lib/auth/actions.ts`](../../src/lib/auth/actions.ts), MFA runtime error |
| `/admin` | Dashboard filters, transaction drawer, quick actions | Demo only / UI only | [`src/app/admin/page.tsx`](../../src/app/admin/page.tsx), [`src/components/admin/dashboard/quick-action-modals.tsx:18-27`](../../src/components/admin/dashboard/quick-action-modals.tsx:18) |
| Shared admin shell | Export CSV, search, filter view | UI only | [`src/components/admin/admin-module-page.tsx:42-61`](../../src/components/admin/admin-module-page.tsx:42) has no export handler; footer identifies local demo state. |
| Customers | Create, edit, archive, restore, search/pagination | Partial | [`src/app/admin/customers/page.tsx`](../../src/app/admin/customers/page.tsx), [`src/lib/data/customers.ts`](../../src/lib/data/customers.ts) |
| Customer detail | Tabs, linked projects/invoices/payments/advances | Partial | [`src/app/admin/customers/[id]/page.tsx`](../../src/app/admin/customers/[id]/page.tsx); missing agreements, ownership, refunds, payroll and full activity. |
| Workers | Create, edit, activate/deactivate, compensation display | Partial | [`src/app/admin/management/workers/page.tsx`](../../src/app/admin/management/workers/page.tsx), [`src/lib/data/workers.ts`](../../src/lib/data/workers.ts) |
| Services | Create, edit, archive, restore | Partial | [`src/app/admin/services/page.tsx`](../../src/app/admin/services/page.tsx), [`src/lib/data/services.ts`](../../src/lib/data/services.ts) |
| Projects | Create, status update, view | Partial | [`src/app/admin/projects/page.tsx`](../../src/app/admin/projects/page.tsx), [`src/lib/data/projects.ts`](../../src/lib/data/projects.ts); no manager/reassignment/history transaction. |
| Project detail | Status/detail tabs | Partial | [`src/app/admin/projects/[id]/page.tsx`](../../src/app/admin/projects/[id]/page.tsx); status handler is not fully wired and milestone editing is absent. |
| Calendar | Create event, mark done/planned | Demo only | [`src/app/admin/calendar/page.tsx`](../../src/app/admin/calendar/page.tsx), [`src/lib/data/calendar.ts`](../../src/lib/data/calendar.ts); in-memory only. |
| Leads | Create, stage update, convert customer | Demo only | [`src/app/admin/leads/page.tsx`](../../src/app/admin/leads/page.tsx), [`src/lib/data/leads.ts`](../../src/lib/data/leads.ts); non-idempotent fixture conversion. |
| Inquiries | List, convert lead/customer | Partial/demo | [`src/app/admin/inquiries/page.tsx`](../../src/app/admin/inquiries/page.tsx), [`src/app/api/inquiries/route.ts`](../../src/app/api/inquiries/route.ts); unauthenticated GET and in-memory source. |
| Invoices | Create draft/issue, preview, download | Partial/unsafe | [`src/app/admin/finance/invoices/new/page.tsx`](../../src/app/admin/finance/invoices/new/page.tsx), [`src/lib/data/invoices.ts`](../../src/lib/data/invoices.ts) |
| Invoice PDF | Download | Partial/unsafe | [`src/app/api/admin/invoices/[id]/pdf/route.ts`](../../src/app/api/admin/invoices/[id]/pdf/route.ts) has no auth check. |
| Payments | Record payment, filters | Partial/unsafe | [`src/app/admin/finance/payments/page.tsx`](../../src/app/admin/finance/payments/page.tsx), [`src/lib/data/payments.ts`](../../src/lib/data/payments.ts) |
| Advances | Create advance, mark instalment paid | Partial/unsafe | [`src/app/admin/finance/advances/page.tsx`](../../src/app/admin/finance/advances/page.tsx), [`src/lib/data/advances.ts`](../../src/lib/data/advances.ts) |
| Credit/EMI | Part payment, create EMI plan, aging view | Demo only | [`src/app/admin/finance/credit-emi/page.tsx`](../../src/app/admin/finance/credit-emi/page.tsx), [`src/lib/data/credit-emi.ts`](../../src/lib/data/credit-emi.ts) |
| Refunds | Create refund | Demo only | [`src/app/admin/finance/refunds/page.tsx`](../../src/app/admin/finance/refunds/page.tsx), [`src/lib/data/refunds.ts`](../../src/lib/data/refunds.ts) |
| Expenses | Create expense, division filters | Partial | [`src/app/admin/finance/expenses/page.tsx`](../../src/app/admin/finance/expenses/page.tsx), [`src/lib/data/expenses.ts`](../../src/lib/data/expenses.ts) |
| Financial reports | Generate report, export | Demo only/UI only | [`src/app/admin/finance/reports/page.tsx`](../../src/app/admin/finance/reports/page.tsx) uses mock arrays and hardcoded values; shared export has no handler. |
| Notifications | Resolve, snooze | UI only | [`src/app/admin/system/notifications/page.tsx`](../../src/app/admin/system/notifications/page.tsx) changes React state only. |
| Security | MFA dialog, session/security cards | UI only/failed | [`src/app/admin/system/security/page.tsx`](../../src/app/admin/system/security/page.tsx) is presentational; MFA module fails at runtime. |
| Audit logs | View/filter | Partial | [`src/app/admin/system/audit-logs/page.tsx`](../../src/app/admin/system/audit-logs/page.tsx), [`src/lib/data/audit.ts`](../../src/lib/data/audit.ts); actor is hardcoded locally. |
| Client spend | Record, mark re-billed | Demo only | [`src/app/admin/management/client-spend/page.tsx`](../../src/app/admin/management/client-spend/page.tsx), [`src/lib/data/client-spend.ts`](../../src/lib/data/client-spend.ts) |
| Referrals | Create partner, payout | Demo only | [`src/app/admin/management/referrals/page.tsx`](../../src/app/admin/management/referrals/page.tsx), [`src/lib/data/referrals.ts`](../../src/lib/data/referrals.ts) |
| Internships | Applicant status | UI only | [`src/app/admin/management/internships/page.tsx`](../../src/app/admin/management/internships/page.tsx) uses hardcoded applicants and local state. |
| Website reviews | Create/edit/delete/publish | Partial/unsafe | [`src/lib/data/website-content.ts`](../../src/lib/data/website-content.ts), [`src/app/api/reviews/route.ts`](../../src/app/api/reviews/route.ts); public unverified POST. |
| Website testimonials | Upload/edit/delete/publish | Partial/unsafe | [`src/app/admin/website/testimonials/page.tsx`](../../src/app/admin/website/testimonials/page.tsx), duplicate migration tables and broad policies. |
| Website reels | Add/edit/reorder/archive | Partial | [`src/app/admin/website/reels/page.tsx`](../../src/app/admin/website/reels/page.tsx), API route and Phase 20261201 migration require role review. |

## Visible-but-nonfunctional control inventory

- Dashboard quick-action Save Record.
- Dashboard Export CSV.
- Shared module Export CSV.
- Shared module Filter View.
- Reports Generate Tax Report.
- Notification resolve/snooze persistence.
- Security session/failed-attempt metrics.
- Internship applicant workflow persistence.
- Client-spend re-bill invoice creation.
- EMI schedule settlement controls.

