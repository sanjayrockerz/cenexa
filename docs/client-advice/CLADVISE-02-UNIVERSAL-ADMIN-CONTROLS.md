# CLADVISE-02 — Universal Admin Controls

## Shared implementation

- `src/components/admin/admin-filter-toolbar.tsx`: responsive search, date, customer, division, status, payment-method, clear and export toolbar.
- `src/components/admin/customer-selector.tsx`: debounced authorized customer lookup by name, code or phone; UUIDs are not shown.
- `src/components/admin/confirm-action-dialog.tsx`: accessible confirmation, business reference, consequence, optional required reason, pending and error states.
- `src/components/admin/use-admin-refresh.ts` and `src/components/admin/admin-topbar.tsx`: Notification and Refresh topbar actions; refresh broadcasts to subscribed pages and calls `router.refresh()`.
- `src/lib/admin-controls/date-range.ts`: IST calendar presets, Monday–Sunday week, validated inclusive custom dates, UTC timestamp boundaries.
- `src/lib/admin-controls/csv.ts`: quoted UTF-8 CSV, formula-injection protection and download helper.
- `src/lib/admin-controls/payment-methods.ts`: Bank Transfer / NEFT, UPI, Cash, Card, Cheque display order and historical labels.

## Integrated module matrix

| Module | Search | Date filter | Customer filter | Export | Actions | Confirmation |
|---|---|---|---|---|---|---|
| Customers | Server-side name/contact/code/phone/email | Not integrated | N/A | All matching server pages | View/edit/archive | Archive requires reason and audit |
| Workers | Existing server-backed search | Not integrated | N/A | Current authorized worker list; excludes compensation | Existing row actions | Deactivation uses existing responsibility handover dialog |
| Projects | Existing search | Not integrated | Existing route context, no table selector | Current authorized project list | Existing row actions | Existing lifecycle controls |
| Services / rate cards | Existing search | N/A | N/A | Current authorized service list | Edit/archive/restore | Archive requires reason and audit |
| Invoices | Existing search | Invoice date | Yes | Matching loaded invoices | Existing payment/download/cancel actions | Cancellation reason required; backend RPC audits atomically |
| Payments | Existing search | Actual payment date | Yes | Matching loaded payments | Existing linked invoice/receipt actions | No reversal action added here |
| Advances | Existing search | Next due date | Yes | Matching loaded advances | Existing settlement/correction actions | Existing correction reason flow retained |
| Credit / EMI | Existing search, customer, status and ageing | Due date range | Yes | Existing CSV action | Existing payment/schedule actions | Early settlement uses shared confirmation |
| Expenses | Existing search/category/status | Expense incurred date | Yes | Matching loaded expenses | Existing settle/reverse actions | Reversal reason required |
| Refunds | Existing search/mode | Processed date | Yes | Matching loaded refunds | Existing refund/reversal actions | Existing reason-required correction flow |
| Payroll, referrals, leads, inquiries, calendar, internships, ownership, notifications, reports, dashboard, settings | Existing module controls retained | Existing module-specific controls retained where present | Existing context where present | Not consolidated in this phase | Existing controls retained | Not comprehensively migrated |

## Filter semantics and limitations

- Date presets are computed in Asia/Kolkata. Custom date bounds are inclusive at the UI and converted to `[from, toExclusive)` UTC boundaries. Transaction pages use their stated date fields; outstanding liabilities continue to use due-date semantics.
- Customer search uses business names/codes/phone. UUIDs remain internal. New customer codes use the database sequence with a minimum three-digit suffix; historical codes are not rewritten.
- Filtered finance-page tables and exports currently operate on the authorized rows returned by their existing loaders. Most finance loaders still retrieve all matching module rows before client filtering; server-side paginated search/export is not yet consolidated across the portal.
- Some retained modules do not yet use the shared toolbar or CSV export. No export is claimed for those modules in the matrix.
- No live browser interaction requiring an authenticated administrator was executed, and no production financial writes were made.
- End-to-end performance timings were not collected. This change does not claim a measured latency improvement.

## Verification record

Source-level utility tests cover IST Today/week/month/custom boundaries, Monday week start, leap-day validation, payment ordering, CSV formula injection, shared-toolbar adoption and confirmation contracts. Existing Phase 3/4/5, Phase 6, scope-reduction, idempotency, advance-schedule and financial-lifecycle suites were executed. TypeScript and production build pass. ESLint reports warnings but no errors. The browser layout acceptance suite passes 32/32 at 11 viewports; it exercises the public website layout and is not authenticated administrator acceptance. Supabase migration history is applied through `20261207000014`; a read-only catalog query confirmed the two-argument invoice cancellation RPC is executable by `authenticated`, while the old reason-free RPC is not.
