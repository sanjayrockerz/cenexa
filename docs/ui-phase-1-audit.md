# Phase 1 UI route audit

Captured with Playwright against the original revision and the updated application. Desktop: 1440px; mobile: 390px; review also includes 768px tablet. Overflow counts refer to document width, with a 2px tolerance. Console counts include browser errors observed during each capture.

The screenshots and raw audit JSON are stored in the sibling `cenexa-visual-audit` directory. They may contain private records and are intentionally excluded from Git. Redirects are captured at their destination. The invoice interaction check opens a secure link through the authorized admin UI. Worker account content requires a separate worker session and was not available for authenticated capture.

| Route | Original | Updated | Presentation reviewed |
| --- | --- | --- | --- |
| `/` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared gutters and section spacing; retained the animated hero, six services and conditional media. |
| `/about` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared hero, content spacing and responsive cards. |
| `/admin` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared shell, metric cards, chart panels and responsive controls. |
| `/admin/calendar` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect retained. |
| `/admin/customers` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared table, filters, status badges and customer dialog. |
| `/admin/customers/[id]` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared shell and responsive detail layout; uses an existing record link when available. |
| `/admin/finance/advances` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, form, table and chart styles where used. |
| `/admin/finance/credit-emi` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, form, table and chart styles where used. |
| `/admin/finance/expenses` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, form, table and chart styles where used. |
| `/admin/finance/invoice-profile` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, form, table and chart styles where used. |
| `/admin/finance/invoices` | 2 views, 0 overflow, 2 console | 3 views, 0 overflow, 0 console | Shared table, filters, status badges and invoice dialogs. |
| `/admin/finance/invoices/new` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, form, table and chart styles where used. |
| `/admin/finance/payments` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, form, table and chart styles where used. |
| `/admin/finance/payroll` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, form, table and chart styles where used. |
| `/admin/finance/refunds` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, form, table and chart styles where used. |
| `/admin/finance/reports` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, form, table and chart styles where used. |
| `/admin/inquiries` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/leads` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect retained. |
| `/admin/login` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared field sizes, labels and responsive sign in card. |
| `/admin/management/internships` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/management/ownership` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/management/referrals` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/management/workers` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/projects` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared table, filters, status control and project dialog. |
| `/admin/projects/[id]` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared shell and responsive detail layout; uses an existing record link when available. |
| `/admin/reset-password` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/services` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect retained. |
| `/admin/system/audit-logs` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/system/notifications` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/system/security` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/system/settings` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect retained. |
| `/admin/website/reels` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/website/reviews` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/admin/website/settings` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect retained. |
| `/admin/website/testimonials` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared canvas, navigation, controls and dialogs where used. |
| `/careers` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared form controls and responsive content; existing application flow retained. |
| `/contact` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared form controls, focus styles and responsive layout. |
| `/cookies` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared container and content spacing. |
| `/faq` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared container and content spacing. |
| `/global-presence` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared hero and content spacing. |
| `/industries` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared hero spacing and responsive industry cards. |
| `/invoice/[invoiceNumber]` | Requires an existing record link or secure token | Requires an existing record link or secure token | Route capture requires a secure link; the invoice interaction check opens one through the authorized admin UI. |
| `/portfolio` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect to the corresponding service page. |
| `/privacy` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared container and content spacing. |
| `/process` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared hero and content spacing. |
| `/services` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared hero, container and service card spacing. |
| `/services/ai-automation` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect to the corresponding service page. |
| `/services/ai-automation-whatsapp-chatbots` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Separate capability groups and responsive project galleries; shared preview. |
| `/services/billing-software` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect to the corresponding service page. |
| `/services/custom-billing-software` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Separate capability groups and responsive project galleries; shared preview. |
| `/services/custom-software` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect to the corresponding service page. |
| `/services/digital-marketing` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared hero and responsive Reel cards with loading and fallback states. |
| `/services/website-development` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Responsive project grid and shared image preview. |
| `/services/whatsapp-chatbot` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Existing redirect to the corresponding service page. |
| `/terms` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared container and content spacing. |
| `/worker` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared admin presentation for the worker portal. The authorized admin session reaches worker sign in; worker account content requires a worker session. |
| `/worker/login` | 2 views, 0 overflow, 0 console | 3 views, 0 overflow, 0 console | Shared admin field and action styles with responsive sign in layout. |

## Verification

- TypeScript and the production build passed with the configured environment.
- Lint passed with 39 warnings and no errors; the baseline had 40 warnings.
- Use `node scripts/visual-audit.mjs <phase>` against a running server. Set `AUDIT_BASE_URL` and, for authorized admin views, `AUDIT_EMAIL` and `AUDIT_PASSWORD` in the process environment. The script does not save credentials or browser storage.
- `node scripts/visual-interactions.mjs` checks navigation, project previews, forms and, when authorized, the admin dashboard and customer dialog without submitting records.
