# Portal Performance Engineering — 20-point register

Checkpoint: local `master` at `14b9c753394cd6d7eb612d7af98e5fa7b14c5e12`, accumulated worktree preserved. No production records were created or changed.

Status meanings: **VERIFIED** means the stated behavior was directly confirmed; **PARTIAL** means code is present but the whole performance criterion is not demonstrated; **PENDING** means no sufficient runtime evidence exists; **BLOCKED** means a comparable or authorized check is unavailable.

| ID | Initial issue | Current implementation / evidence | Measurement | Status |
|---|---|---|---|---|
| P01 | No controlled baseline | Captured two warm authenticated runs on the current worktree before these edits, then repeated the same route visits in the same Edge session against the same local production build and live data. | See the five-workspace table below. Browser `goto` and visible-content readiness are measured separately. Query/request counts before instrumentation were unavailable. | VERIFIED |
| P02 | Payments appeared stuck in loading | The existing joined paged query, timeout/retry and deferred customer selector are retained. Added opt-in diagnostics for authentication, Supabase request and payment action stages. No duplicate payment-list request or effect loop was found. | Server action: 0.50–0.62s (auth 0.32–0.40s; joined Supabase query 0.17–0.27s; 4 actual rows). Warm route content appeared in 4.0–4.5s on direct visits and 2.64s on an in-app visit. Main remaining time is between action completion and browser-visible content; no 15s abort occurred. | PARTIAL |
| P03 | Need proof the payment listing shows real authorized records | Authenticated page rendered PAY-000125, PAY-000124, PAY-000123, PAY-000122 and their customer/invoice/advance references. Receipt download links were present. | Four rows; page total ₹68,000, Bank Transfer / UPI ₹65,000, Cash ₹3,000. | VERIFIED |
| P04 | Need distinguish invoice receipts from advance deposits and investigate the reported duplicate | Live rows showed PAY-000124 ₹3,000 against invoice CNX-2026-0001 and PAY-000122/PAY-000123 ₹20,000 each against ADV-0001/ADV-0002. Existing ownership evidence records ₹43,000 Urban collections and ₹27,000 invoice balance. No receipt was changed. | The two advance rows total ₹40,000; which transfer is genuine remains unknown. | PARTIAL |
| P05 | Dashboard primary content waited on secondary data | Financial and master summaries remain parallel; inquiry panel is separate and the alert scan is delayed. Opt-in tracing shows financial 803ms, master 666ms, primary action 803ms. Authenticated page showed actual revenue, collections, receivables, contribution, project activity and transactions before inquiries completed. | Direct route content: baseline median 4.53s, retest median 4.82s; in-app route 2.89s. Variation exceeds any reliable claim of improvement. | PARTIAL |
| P06 | Customer directory fetched wide customer rows and modal lookups on entry | Customer table now selects only fields needed for its rows. Customer/referral lookup data is deferred until Add/Edit opens. Metrics use database-side exact counts and only customer IDs for open receivables; metric errors no longer display fabricated zeroes. | Direct content: baseline median 4.14s, retest median 4.23s. Current actual summary: 3 total, 2 active, 3 new this month, 1 with pending payment. | PARTIAL |
| P07 | Customer Ownership delayed its overview behind separate history actions | Selected-customer profile, projects, invoices, payments, refunds, expenses, referrals and payroll are returned by one authenticated bundle action; the query filters and calculations remain customer-scoped. | Warm direct content baseline 11.87s; retest median 5.68s (5.46s and 5.90s). Actual Urban figures and tabs rendered; no second customer was switched to for isolation acceptance. | PARTIAL |
| P08 | Customer search latency unknown | Database-side search remains before pagination; the customer listing is now slimmer and modal lookups are deferred. | Same session: filtered Urban result changed from baseline 4.33s to 1.95s; displayed “Showing 1 of 1 customers.” | VERIFIED |
| P09 | Project directory loaded creation-only lookups at startup | Customer/service/worker form lookups now load only when New Project opens (or a `customerId` deep link requests the form). Listing continues to omit services/milestones while preserving customer and assigned-worker data. Diagnostics showed one project, one customer lookup, one assignment, list action 0.99s. | Direct content baseline median 4.24s; retest median 4.23s. Actual PRJ-0020 rendered; in-app navigation 2.93s. | PARTIAL |
| P10 | Project creation may allow repeated submits or full refreshes | New Project form opened with client/service/worker controls populated; existing in-flight guard and idempotency key remain. No production project was submitted. | Form opened in 1.47s after the button click. Persisted save latency and duplicate-click behavior remain unverified in an isolated authorized environment. | PARTIAL |
| P11 | Worker list/profile performance unknown | Existing worker list and server-scoped authorization changes remain in place; earlier authenticated view showed three worker records. No timing sample here. | Not measured. | PENDING |
| P12 | Invoice form may repeat lookups | Existing invoice form loads successfully; no post-change repeated timing sample or request-count audit. | Not measured. | PENDING |
| P13 | PDF generation may be expensive | PDF output path was not timed or generated in this execution. | Not measured. | PENDING |
| P14 | Advance list/detail performance | Existing database-side pagination/schedule scoping and advance schedule regression passed. No authenticated timing sample. | Not measured. | PENDING |
| P15 | EMI list/detail performance | Existing database-side pagination/settlement summaries and EMI regression passed. No authenticated timing sample. | Not measured. | PENDING |
| P16 | Payroll and referral loading | Existing separated referral activity/payout logic and worker loading states remain. No current timing sample or payout mutation. | Not measured. | PENDING |
| P17 | Notifications could block primary screens | Dashboard alerts are deferred; retry/error handling remains. No notification network/request timing sample. | Not measured. | PARTIAL |
| P18 | Analytics may repeat broad queries across tabs | Existing tabbed analytics and scoped aggregation implementation remain; aggregation regressions passed. No request-count or authenticated timing sample across tabs. | Not measured. | PENDING |
| P19 | Mutations must refresh confirmed records and avoid duplicates | Idempotency, advance/EMI, and report regression tests passed (23 focused tests total). No real payment/project/expense/payout mutation was submitted in this execution. | Test evidence only; live freshness unverified. | PARTIAL |
| P20 | Need authenticated before/after performance evidence | Matched local production build, Edge administrator session, and live data were used for direct route timing. | Repeated warm observations are recorded below. These are not production deployment timings; no p95 is claimed from two samples. Request counts before instrumentation and browser payload sizes were not available, so they are not inferred. | PARTIAL |

## Five-workspace matched timings

Environment: local production build (`next build` + `next start -p 3001`), existing authenticated Edge administrator session, live Supabase data, warm direct route visits. Navigation is time until `goto` resolves; content is time from navigation start until the named primary record/summary is visible. A separate in-app click sample is shown only where captured and is not mixed into direct-route deltas.

| Workspace | Before: content-ready (2 samples) | After: content-ready (2 samples) | Route `goto` before / after (approx.) | Post-change server/query evidence | Improvement |
|---|---:|---:|---|---|---|
| Payments | 4.11s warm (first 16.45s outlier) | 4.12s repeat; 4.54s later run | 0.81s / 0.61–0.73s | List action 0.50–0.62s; auth 0.32–0.40s; primary PostgREST query 0.17–0.27s; 4 receipts | No measurable direct-route improvement; action query itself is fast |
| Dashboard | 4.53s median | 4.82s median | 0.61–0.74s / 0.63–1.07s | Financial 0.80s, master 0.67s, primary action 0.80s; secondary inquiries separated | No reliable direct-route improvement; inquiries do not block primary data |
| Customers | 4.14s median | 4.23s median | 0.63–0.95s / 0.52–0.72s | Accurate counts; modal lookups deferred; Urban search 1.95s | Search improved ~55%; directory readiness unchanged |
| Customer Ownership | 11.87s warm repeat | 5.68s median | 0.74s / 0.58–0.79s | One bundle action; scoped financial data and actual figures | ~52% faster vs prior warm repeat |
| Projects | 4.24s median | 4.23s median | 0.68–0.69s / 0.58–0.65s | List action 0.99s; one project/customer/assignment; creation lookups deferred | Direct-route readiness unchanged |

The post-run request logs are interleaved with shared admin-shell notification work, so exact per-route total request counts are not defensible from these logs. The Payments list endpoint itself makes one joined page request (or related search requests when a search term is present). No browser payload size was available from the authenticated capture API.

## Checks run on the current worktree

- `npm run typecheck`: passed after the production build completed. One concurrent run failed because `next build` was regenerating `.next-build/types`; the serial rerun passed.
- `npm run lint`: passed with 0 errors and 40 warnings, mostly existing unused-variable and React Hook dependency warnings.
- `npm run build`: passed; Next.js generated 35 static pages.
- Focused regression suite: 23 passed, 0 failed, including payment list performance, payment dialog lazy lookup, advances, EMI, idempotency, analytics cost breakdown, workers, referrals, and exports.
- `git diff --check`: passed; Git printed line-ending normalization notices only.
- Final focused run: payment list and customer/project shared-control suites passed, as did Phase 3 master-data behavior (15 checks). `tests/cladvise01-scope-reduction.test.mjs` failed an existing assertion requiring `getEligibleBillingOccurrences` in the invoice page; that invoice behavior is outside this performance batch and was not changed here.

## Release status

No commit, push, or deployment was made. The worktree contains accumulated changes outside this performance slice, so publishing it as a whole would include unreviewed work. No production migration or real financial mutation was performed in this execution. The payment records above remain as found; the duplicate Urban advance still needs the owner to identify which of the two ₹20,000 transfers was genuine before any audited correction.
