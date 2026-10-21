# Scope Conflicts and External Dependencies

| Conflict / dependency | Evidence | Impact | Recommended decision |
|---|---|---|---|
| Admin-editable reviews and video testimonials vs frontend-only, no CMS/admin scope | DOCX Part D24 excludes backend/CMS/admin; final changes require administrator editing | Cannot honestly satisfy “admin-editable” with static React alone | Choose: static structured content for launch, approved external review/video source, or CMS/admin phase. |
| Direct enquiry to WhatsApp number vs form submission requirement | Brief requires form endpoint; final changes require WhatsApp `9994981576`; number lacks country code in repository | WhatsApp click-to-chat is not the same as reliable form submission or CRM delivery | Confirm full international number and choose whether form also posts to an endpoint. |
| Careers Google Form with resume/email behavior vs frontend scope | Google Form is external and no URL/configuration exists | Frontend can link/embed only; attachment/email behavior is owned by Google Form configuration | Client supplies real form URL and confirms upload/email permissions. |
| Official WhatsApp Business Platform claim | Brief says confirm before publishing | Compliance/claim risk | Verify platform/API status before copy is locked. |
| Billing tax/currency support | Brief explicitly says confirm before public listing | Country-specific accuracy risk | Provide a supported-country/tax/currency matrix. |
| Reviews/admin editing and privacy consent across 11 markets | Brief requires consent/legal pages; legal text is not supplied | Compliance and publishing risk | Obtain legal review and consent policy. |
| Arabic/RTL at launch vs phase 2 | Brief recommends phase 2 but asks RTL-ready foundations | Layout architecture changes if deferred carelessly | Decide launch language scope; use logical CSS/i18n-ready data regardless. |
| Pricing vs quote-only | Open question in brief | Changes CTA/form and SEO copy | Approve “Get a quote” only or pricing strategy. |
| Blog/country landing pages phase 1 vs phase 2 | Optional/open question | Affects templates, SEO, sitemap | Decide release scope; keep reusable templates if deferred. |
| Analytics/Meta IDs and consent rules | Placeholder requirement, no IDs/policy | Cannot verify tracking | Supply IDs and approved consent behavior. |

