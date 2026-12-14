# Targeted admin filter and removal acceptance

Snapshot: local worktree after the 2026-12-14 targeted changes. “Implemented — verification pending” means the source contains the wired behavior; it does not claim an authenticated browser run or connected Supabase verification.

| Module | Search | Date filters | Full filtered totals | Export | Notes |
| --- | --- | --- | --- | --- | --- |
| Customers | Implemented — server query | Implemented — created date | Count is server-filtered; financial totals not applicable here | CSV/XLSX handler uses all matching customers | Browser verification pending |
| Projects | Implemented — server query | Implemented — project date | Full financial summary parity not verified | CSV/XLSX handler present | Browser verification pending |
| Workers | Implemented — server query | Implemented — joining date | Financial summary not applicable in this list | CSV/XLSX handler uses filtered query | Confidential payroll remains MFA-gated |
| Invoices | Implemented — server query | Implemented — invoice date | Full-scope parity not verified | CSV/XLSX handler present | Must distinguish period activity from as-of balances |
| Payments | Implemented — server query | Implemented — payment date | Full-scope parity not verified | CSV/XLSX handler present | Browser and downloaded data not verified |
| Advances | Implemented — server query | Implemented — creation date | Implemented — `getAdvanceSummary` applies the same filters across all matches | CSV/XLSX handler uses full matching query | Focused tests and production build pass; authenticated page rendering pending |
| EMI | Implemented — server search | Implemented — matching due dates | Full monetary summary parity not independently verified; filtered record count is server-reported | CSV/XLSX reloads all matching schedules from the authorized query | Credit navigation/tab and standalone creation entry points are removed; existing EMI actions remain. List page is now sliced in the database with an exact count; export intentionally reloads the full filtered dataset. Authenticated browser verification remains pending. |
| Refunds | Implemented — server query | Implemented — refund date | Full-scope parity not verified | CSV/XLSX handler present | Existing refund safety tests pass; browser verification pending |
| Expenses | Implemented — server query | Implemented — incurred/created date | Implemented — complete matching dataset summary with shared-cost allocation | CSV/XLSX handler uses matching records | Pure aggregation tests pass |
| Payroll | Implemented — server query | Implemented — payroll period | Full-scope parity not verified | CSV/XLSX handler present | Actual connected compensation verification pending |
| Referrals | Implemented — server query | Implemented — activity date | Full-scope payout/earned parity not independently verified | CSV/XLSX handler present | Monthly accrual/payout unit tests pass |
| Internships | Implemented — server query | Implemented — application date | Not applicable | CSV/XLSX handler present | No financial totals |
| Notifications | Implemented — complete generated alert set | Implemented — Asia/Kolkata range | Filtered alert counts use the same matching set | Not applicable | Information/overdue/today/upcoming filters are supported; authenticated route check pending |
| Customer Ownership | Implemented — server query | Implemented — customer creation date | Server-filtered record count | CSV/XLSX handler uses full matching customers | New pagination and filter controls are locally implemented |
| Analytics | Report-specific search | Implemented — presets and custom range | Partial — period metrics and all-time open receivables separated; other reconciliations remain | Report-specific CSV/XLSX paths; complete catalogue not verified | Weekly/monthly groupings are implemented locally; visual and data reconciliation pending |

## Credit, EMI, and Advances controls

- Sidebar and breadcrumb call the retained workspace **EMI**; the Credit tab is not selectable.
- Standalone EMI plan creation has no visible trigger; existing EMI schedules, history, collection, amendment, and settlement controls remain.
- Advances no longer exposes its “Create First Advance Order” action. Existing advance records and settlement/correction workflows remain visible.
- Direct visual verification is pending; source-only checks do not prove the authenticated screen rendering.

## Verification boundary

- Latest TypeScript and production build passed after the customer/project workspace edits; Next generated all 35 static pages.
- Focused non-browser suites passed for scope removal, shared controls, website content, refunds, referral accrual, and exports. The combined focused run also included a `frontend-final` failure solely because its test server was stopped during the run; rerun with the server active passed 58/58 checks.
- Public browser acceptance passed: homepage/menu/internship at 1440, 768, and 390 px; selected work and project order; review image/link; industries hero; 58 frontend checks; and 34 phase-7 layout checks. The footer/floating-elements browser test now passes after its obsolete WhatsApp assertion and removed unauthenticated demo-login flow were corrected.
- Full ESLint passed with zero errors and 69 warnings after the latest customer/project edits.
- The focused rerun passed all 12 selected admin/financial/export test files after correcting the project invoice action's accessible label.
- The admin browser route redirected to the authorized sign-in/MFA screen. No authenticated admin visual run was performed; do not treat source checks as proof of form/table appearance.
- Production Supabase migration and Vercel deployment remain blocked because the P1 RPC migration is unapplied and no isolated Cenexa Supabase project is configured.
- This request’s customer/project edit and lazy-history updates are documented in `ADMIN-UX-01-STATUS.md`; authenticated admin screenshots remain blocked by the local login page’s “Failed to fetch” state.
