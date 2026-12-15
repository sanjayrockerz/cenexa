# CENEXA-CLOSURE-01 — accumulated worktree release report

Date: 15 Dec 2026 (Asia/Kolkata)

## Git baseline and remote

- Initial HEAD: `5ba20d1c10bead0a0c2c3636d0f6c6cb136a9033` (`Fix testimonial video playback and uploads`).
- Isolated stabilization commit: `f1f4eae` (`fix(worker): grant RLS-scoped assignment reads`), containing only the corrected pending worker policy migration and its rollback-only two-worker test. This commit remains local and unpushed.
- Branch: `master`.
- Current `origin/master`: `e39ce93` (`Add integrated industries hero illustration`); fetched and confirmed as an ancestor of local master. After the isolated worker commit, local master has nine commits ahead and zero commits behind.
- Existing public showcase branch: `codex/final-selected-work` at `0480b94`, already present on `origin/codex/final-selected-work`.
- The initial worktree had approximately 84 changed/untracked entries. After the two scoped commits, 82 other entries remain changed/untracked. No owner change was reset or overwritten; all other accumulated changes remain untouched.
- No push or deployment has occurred.

## Change classification

| Group | Change inventory | Release review |
|---|---|---|
| Approved public website and showcase | `src/components/portfolio/portfolio-showcase.tsx`, `website-project-card.tsx`, `service-page.tsx`, shared header/footer/floating widgets, `src/lib/whatsapp.ts`, contact/consultation/careers/internship components, `public/cust and bill/`, `public/fonts/` | Showcase implementation exists separately on `codex/final-selected-work`; public WhatsApp and form changes are mixed into this tree. Keep public assets and website commits separate from finance. |
| Invoice and PDF | `src/app/admin/finance/invoices/new/page.tsx`, invoice list, invoice profile route/form, invoice and receipt PDF libraries/routes, PDF font/text helpers, invoice scheduler route, `tests/pdf-document-regression.test.mjs`, PDF artifacts | Current branch commits include `20261214000002` issuance-number support, which is installed in production. New schedule-specific paths remain gated by the absent schedule RPC migration. |
| Billing and payment transactions | Advances, EMI, payments, `src/lib/data/{advances,credit-emi,invoices,payments}.ts`, date-range helpers, invoice schedule/EMI summary helpers, database types and schedule migrations/tests | Existing P1 RPCs are present in production. The newly added invoice-linked schedule and payment RPCs are not; isolate dependent code until approved migration rollout. |
| Notifications | Notifications page, follow-up panel, topbar, `src/lib/data/alerts.ts`, notification identity/time/error helpers, payment alert audio | `alerts.ts` and topbar overlap shared financial alert presentation. Review as one notification behavior group before release. |
| Analytics | Reports page, `dashboard-metrics.ts`, new `analytics-depth-panels.tsx`, analytics acceptance register | Uses existing schema and financial data services. No schema migration required by these UI/aggregation changes. |
| Worker access and portal | Worker page/login/reset, auth callback, worker-account panel, `worker-auth.ts`, worker visibility migration and SQL test | Policy migration is absent in production. Existing project RLS is in place; assignment-row policy is required for assigned-project visibility. Keep worker release gated until migration and two-worker runtime check. |
| Tests and acceptance records | `tests/*`, `tests/sql/*`, `docs/final-execution/*`, `package.json`, `package-lock.json`, `src/types/database.types.ts` | Types and package files span several feature groups and should not be bundled indiscriminately. This report and the 60-point register contain current evidence. |
| Owner files and temporary artifacts | `artifacts/` sample PDF/render evidence, `output/`, `tmp/` local disposable Postgres/Supabase data, logs, prototypes | Preserved and excluded from release commits. `.env.local` was not staged or printed. |

### Overlapping files reviewed

- `src/app/admin/finance/invoices/new/page.tsx` combines invoice editing/preview and invoice-linked payment plan controls.
- `src/lib/data/invoices.ts` contains both the existing issued-number RPC and the new schedule RPC callsite.
- `src/lib/data/payments.ts` combines ordinary receipt recording with the pending invoice-schedule payment RPC.
- `src/lib/data/alerts.ts` feeds both payment follow-up and notification surfaces.
- `src/app/admin/finance/reports/page.tsx` combines Overview, reports, export, and the newly separated analytics tabs.
- `src/lib/data/dashboard-metrics.ts` is shared by dashboard and Analytics aggregation.
- `src/types/database.types.ts`, `package.json`, and `package-lock.json` span multiple groups.

## Database dependency inventory

Connection was made through the configured rotated `SUPABASE_DB_URL`; the pooler username matched project reference `ikchhmobasrcgtwmzdcq`. The Supabase MCP metadata tools returned permission errors, so read-only catalog and migration-history checks used the connection string without echoing credentials.

| Migration | Production status | Verified compatibility and dependency | Release consequence |
|---|---|---|---|
| `20261214000001_p1_atomic_financial_writes.sql` | Applied | History row present. Required advance, EMI, refund/payment and project atomic RPCs are installed with authenticated execution. | Existing P1 callsites are compatible. No production records were changed. |
| `20261214000002_atomic_invoice_issuance_numbers.sql` | Applied | History row and six-argument issued-number RPC present. Calendar-year sequence RPC present. | Existing invoice issuance callsite is compatible. |
| `20261214150842_invoice_linked_payment_schedule_atomic.sql` | Not applied | Applied to existing disposable local P1 database; SQL regression passed. Production base tables/columns and called P1 RPCs exist. Schedule creation and payment RPCs are absent in production. | Invoice-linked advance/EMI plan UI and settlement callsites must remain unreleased until approval and application. |
| `20261214152538_fix_invoice_issued_number_audit.sql` | Not applied | Local transactional migration validation passed after existing numbering migration. Production base issuance RPC and audit dependencies exist. | Needed with schedule rollout so wrapper does not rewrite append-only audit history. |
| `20261214152636_fix_advance_order_code_generation.sql` | Not applied | Local migration validation passed; production `adv_code_seq` and atomic advance RPC exist. | Needed to reserve existing ADV sequence values safely during schedule rollout. |
| `20261214143607_worker_assignment_visibility_and_retire_legacy_access.sql` | Not applied | Local two-worker RLS regression passed after adding the missing authenticated SELECT grant. Production already grants SELECT and has project RLS, but lacks the worker-only assignment policy. | Needed for assigned-project visibility; the row policy maps each authenticated worker to their own assignments. Retires worker-only Leads/Calendar policies. |

All four pending files were validated in the existing local disposable `cenexa_p1_fresh` database. The invoice schedule SQL regression and worker assignment isolation SQL regression both completed and rolled back fixtures. No new database was created and no production schema or business data was changed.

## Exact-worktree checks

- `npm run typecheck`: passed on the sequential rerun after the parallel build regenerated `.next-build/types` (the initial concurrent run raced those generated files and failed with TS6053).
- `npm run lint`: passed, 0 errors and 43 warnings.
- `npm run build`: passed.
- Focused unit/source regression set: 24 pass. The consultation browser regression passed when the local production build server was ready; it intercepts inquiry writes and uses invalid-consent validation for internships. The contact browser persistence suite was not rerun because it reads a persisted inquiry and needs an isolated backend; it was not pointed at production to avoid creating a real inquiry.
- `tests/sql/invoice-linked-schedule.atomic.sql`: passed in local disposable database.
- `tests/sql/worker-assignment-visibility.atomic.sql`: passed in local disposable database after the grant correction.
- `git diff --check`: passed (Git emitted LF-to-CRLF normalization warnings only).

## Commit, push, deployment, and acceptance

- Commit created: `f1f4eae` — `fix(worker): grant RLS-scoped assignment reads`. This is a pending-schema group and contains only the worker policy migration plus its isolated RLS test.
- No push performed. At this report checkpoint, local master has ten commits not in remote master, including coherent UI, billing, worker, and closure commits; the final push decision requires the pending migration approval and a verified clean-release boundary.
- No Vercel deployment or production smoke check performed. The new invoice-linked schedule RPC callsites cannot be deployed before the schedule migrations; worker assignment visibility is also incomplete without its policy.
- Exact outstanding approval set: the four pending migrations listed above. Applying them is a persistent production schema change. Invoice schedule migrations add linkage columns/indexes, private idempotency tables, RPCs and a payment guard; the wrapper repairs preserve append-only audit history and ADV sequence integrity. The worker migration adds own-assignment row visibility, revokes the obsolete worker Leads/Calendar policies, and retains project RLS.
- Actual worker account lifecycle and two-worker connected authorization remain unverified. See the 60-checkpoint register for per-checkpoint evidence/status.
