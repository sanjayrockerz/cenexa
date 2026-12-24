export type BusinessLine = "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";

export type DateRangePreset = "THIS_WEEK" | "THIS_MONTH" | "LAST_MONTH" | "QUARTER" | "YEAR" | "CUSTOM";

export type PaymentMethod = "UPI" | "BANK_TRANSFER" | "CASH" | "CARD" | "CHEQUE" | "UPI_QR";

export type InvoiceStatus = "PAID" | "PENDING" | "OVERDUE" | "CREDIT" | "REFUNDED" | "CANCELLED";

export type InvoiceType = "TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT_INVOICE" | "EMI_INVOICE";

export interface Customer {
  id: string;
  code: string; // e.g. CUS-001
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  gstin?: string;
  businessLine: "WEB_DEV" | "DIGITAL_MKT" | "BOTH";
  totalBilled: number;
  totalPaid: number;
  outstanding: number;
  status: "ACTIVE" | "INACTIVE";
  joinedDate: string;
}

export interface InvoiceItem {
  id: string;
  description: string;
  timeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string; // e.g. INV-2026-0101
  customerId: string;
  customerName: string;
  businessLine: "WEB_DEV" | "DIGITAL_MKT";
  invoiceType: InvoiceType;
  issueDate: string;
  dueDate: string;
  paymentTerms?: string;
  termsAndConditions?: string;
  projectId?: string;
  agreementId?: string;
  items: InvoiceItem[];
  subtotal: number;
  discountAmount: number;
  isGstApplicable: boolean;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  status: InvoiceStatus;
  paymentMethod?: PaymentMethod;
  notes?: string;
}

export interface Transaction {
  id: string;
  reference: string; // e.g. TXN-2026-081
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  businessLine: "WEB_DEV" | "DIGITAL_MKT";
  date: string;
  amount: number;
  method: PaymentMethod;
  status: "PAID" | "PENDING" | "OVERDUE" | "FAILED";
  transactionNotes?: string;
}

export interface AdvanceOrder {
  id: string;
  code: string; // ADV-001
  customerId: string;
  customerName: string;
  businessLine: "WEB_DEV" | "DIGITAL_MKT";
  totalValue: number;
  received: number;
  balance: number;
  nextDueDate: string;
  status: "OPEN" | "PARTLY_PAID" | "SETTLED" | "CANCELLED";
  milestones: {
    name: string;
    amount: number;
    dueDate: string;
    status: "PAID" | "PENDING" | "OVERDUE";
  }[];
}

export interface Expense {
  id: string;
  reference: string;
  category: "SOFTWARE" | "RENT" | "MARKETING" | "UTILITIES" | "SALARIES" | "HARDWARE" | "OTHER";
  vendor: string;
  amount: number;
  date: string;
  businessLine: "WEB_DEV" | "DIGITAL_MKT" | "SHARED";
  paymentMethod: PaymentMethod;
  receiptUrl?: string;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  customerId: string;
  customerName: string;
  businessLine: "WEB_DEV" | "DIGITAL_MKT";
  serviceType: string;
  value: number;
  startDate: string;
  targetDate: string;
  progressPercentage: number;
  status: "PLANNING" | "IN_PROGRESS" | "REVIEW" | "COMPLETED";
}

export interface Lead {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  source: "WEBSITE" | "WHATSAPP" | "REFERRAL" | "INSTAGRAM" | "LINKEDIN";
  businessLine: "WEB_DEV" | "DIGITAL_MKT" | "BOTH";
  estimatedValue: number;
  stage: "NEW" | "CONTACTED" | "QUALIFIED" | "PROPOSAL" | "WON" | "LOST";
  followUpDate: string;
  assignedWorker: string;
}

export interface WebsiteInquiry {
  id: string;
  name: string;
  businessName?: string;
  email: string;
  phone: string;
  country: string;
  budgetRange: string;
  services: string[];
  message: string;
  createdAt: string;
  status: "NEW" | "CONTACTED" | "CONVERTED" | "DISMISSED";
}

export interface WorkerSummary {
  id: string;
  code: string; // WRK-001
  name: string;
  role: string;
  businessLine: "WEB_DEV" | "DIGITAL_MKT" | "BOTH";
  monthlySalary: number;
  pendingPayout: number;
  completedTasks: number;
}

export interface CalendarEvent {
  id: string;
  title: string;
  type: "MEETING" | "SHOOT" | "DELIVERY" | "RENEWAL";
  date: string;
  time: string;
  clientName: string;
  status: "SCHEDULED" | "COMPLETED" | "RESCHEDULED";
}

export interface IncomeExpensePoint {
  month: string;
  income: number;
  expenses: number;
}

export interface ProfitLossPoint {
  month: string;
  grossRevenue: number;
  expenses: number;
  netProfit: number;
}

export interface ServiceRevenueBreakdown {
  serviceName: string;
  businessLine: "WEB_DEV" | "DIGITAL_MKT";
  amount: number;
  percentage: number;
  color: string;
}

export interface DivisionComparison {
  metric: string;
  webDev: number;
  digitalMkt: number;
  combined: number;
  unit?: string;
}

export interface ReceivableAgingBucket {
  bucket: "0_30" | "31_60" | "61_90" | "90_PLUS";
  label: string;
  amount: number;
  count: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
}

export interface LeadFunnelStage {
  stage: string;
  count: number;
  value: number;
  conversionRate: number;
}

export interface ActivityItem {
  id: string;
  timestamp: string;
  type: "PAYMENT" | "INVOICE" | "LEAD" | "INQUIRY" | "MILESTONE" | "REFUND";
  title: string;
  description: string;
  actor: string;
}

// ------------------------------------------------------------------------------
// Phase 3 Master Data Domain Models (Fixed Integer Paise)
// ------------------------------------------------------------------------------

export interface CustomerEntity {
  id: string;
  code: string; // e.g. CUS-0001
  customerCode?: string; // Compatibility alias
  companyName: string;
  contactPerson: string;
  phone: string;
  email?: string;
  billingAddress: string;
  gstin?: string;
  businessDivisions: ("WEB_DEV" | "DIGITAL_MKT")[];
  businessDivision?: "WEB_DEV" | "DIGITAL_MKT"; // Primary division compatibility
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  notes?: string;
  whatsapp?: string;
  country?: string;
  stateRegion?: string;
  postalCode?: string;
  acquisitionSource?: string;
  originalAcquisitionOwnerId?: string;
  accountManagerId?: string;
  salesRepresentativeId?: string;
  customFields?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type AgreementStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "EXPIRED" | "CANCELLED";
export type AgreementFrequency = "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
export type AgreementArrangement = "ONE_TIME" | "RETAINER" | "SAAS" | "HOSTING" | "DOMAIN" | "MAINTENANCE" | "HYBRID" | "CUSTOM";

export interface AgreementChargeComponentEntity {
  id: string;
  description: string;
  amountPaise: number;
  quantity: number;
  frequency: AgreementFrequency;
  billingTrigger: "SCHEDULED" | "MILESTONE" | "MANUAL";
  anchorDate: string;
  startDate: string;
  endDate?: string;
  dueTermsDays: number;
  milestoneId?: string;
  status: "ACTIVE" | "PAUSED" | "ENDED";
}

export interface BillingScheduleEntity {
  id: string;
  componentId: string;
  frequency: AgreementFrequency;
  anchorDate: string;
  nextBillingDate: string;
  lastProcessedPeriod?: string;
  timezone: string;
  status: "ACTIVE" | "PAUSED" | "COMPLETED" | "FAILED";
  lastError?: string;
}

export interface BillingOccurrenceEntity {
  id: string;
  agreementId: string;
  agreementCode?: string;
  customerId: string;
  componentId: string;
  servicePeriodStart: string;
  servicePeriodEnd: string;
  amountPaise: number;
  dueDate: string;
  state: "ELIGIBLE" | "INVOICED" | "CANCELLED" | "FAILED";
  invoiceId?: string;
  triggerKey: string;
}

export interface CommercialAgreementEntity {
  id: string;
  agreementCode: string;
  customerId: string;
  customerName: string;
  name: string;
  arrangementType: AgreementArrangement;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT";
  serviceId?: string;
  projectId?: string;
  responsibleWorkerId?: string;
  startDate: string;
  endDate?: string;
  status: AgreementStatus;
  paymentTermsDays: number;
  renewalType: "NONE" | "MONTHLY" | "YEARLY" | "CUSTOM";
  renewalNoticeDays: number;
  timezone: string;
  notes?: string;
  versionId: string;
  versionNumber: number;
  components: AgreementChargeComponentEntity[];
  schedules: BillingScheduleEntity[];
  occurrences: BillingOccurrenceEntity[];
  createdAt: string;
  updatedAt: string;
}

export interface ServiceTimelineOption {
  timeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
  pricePaise: number;
}

export interface ServiceEntity {
  id: string;
  code: string; // e.g. SRV-0001
  name: string;
  description: string;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT";
  defaultPricePaise: number; // Integer paise (e.g. ₹50,000 = 5000000 paise)
  defaultTimeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
  alternativeTimelines?: ServiceTimelineOption[];
  status: "ACTIVE" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
}

export interface ProjectServiceAssignment {
  id?: string;
  serviceId: string;
  serviceName: string;
  agreedRatePaise: number; // Snapshot pricing
  quantity: number;
  billingTimeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
  subtotalPaise: number;
}

export interface ProjectWorkerAssignment {
  workerId: string;
  workerName: string;
  role: string;
  assignedAt?: string;
}

export interface ProjectMilestoneItem {
  id: string;
  title: string;
  targetDate: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
}

export interface ProjectEntity {
  id: string;
  code: string; // e.g. PRJ-0001
  name: string;
  customerId: string;
  customerName: string;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT";
  description: string;
  projectManagerId?: string;
  projectManagerName?: string;
  services: ProjectServiceAssignment[];
  assignedWorkers: ProjectWorkerAssignment[];
  startDate: string;
  expectedCompletionDate: string;
  actualCompletionDate?: string;
  status: "PLANNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
  agreedValuePaise: number; // Sum of agreed service prices (Distinct from revenue or payments!)
  milestones: ProjectMilestoneItem[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkerCompensation {
  workerId: string;
  monthlySalaryPaise: number;
  projectRatePaise: number;
  incentivePercentage: number;
  payoutMethod?: "BANK_TRANSFER" | "UPI" | "CASH" | "CHEQUE";
  payoutDetails?: Record<string, string>;
}

export interface WorkerEntity {
  id: string;
  code: string; // e.g. WRK-0001
  fullName: string;
  phone: string;
  email: string;
  address?: string;
  joiningDate: string;
  designation: string;
  businessDivisions: ("WEB_DEV" | "DIGITAL_MKT")[];
  engagementType: "FULL_TIME" | "CONTRACT" | "PART_TIME" | "INTERN";
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  notes?: string;
  assignedProjectIds?: string[];
  compensation?: WorkerCompensation; // Protected by confidential financial step-up
  createdAt: string;
  updatedAt: string;
}

// Fixed-precision monetary helpers (Paise standard)
export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  const formatted = Math.abs(rupees).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return rupees < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

// ------------------------------------------------------------------------------
// Phase 4 Financial Domain Models (Paise Standard)
// ------------------------------------------------------------------------------

export interface SplitPaymentDetail {
  mode: PaymentMethod;
  amountPaise: number;
  paymentDate?: string;
  reference?: string;
}

export interface InvoiceItemEntity {
  id: string;
  invoiceId?: string;
  serviceId?: string;
  description: string;
  ratePaise: number;
  quantity: number;
  billingTimeline: "ONE_TIME" | "WEEKLY" | "MONTHLY" | "YEARLY";
  startDate?: string;
  endDate?: string;
  discountType?: "NONE" | "FLAT_RUPEE" | "PERCENTAGE";
  discountValue?: number;
  discountPaise?: number;
  amountPaise: number;
}

export interface InvoiceEntity {
  id: string;
  invoiceNumber: string; // e.g. INV-0001 or TAX-0001
  customerId: string;
  customerName?: string;
  customerGstin?: string;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT";
  invoiceType: "TAX_INVOICE" | "ADVANCE_INVOICE" | "CREDIT" | "EMI";
  status: "DRAFT" | "PENDING" | "PART_PAID" | "PAID" | "OVERDUE" | "CANCELLED" | "REFUNDED";
  subtotalPaise: number;
  discountType?: "FLAT_RUPEE" | "PERCENTAGE";
  discountValue?: number;
  discountPaise: number;
  gstEnabled: boolean;
  gstType?: "INTRA_STATE" | "INTER_STATE";
  gstRatePercent?: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  totalPaise: number;
  paidPaise: number;
  balancePaise: number;
  issueDate: string;
  dueDate: string;
  paymentTerms?: string;
  termsAndConditions?: string;
  advanceAppliedPaise?: number;
  projectId?: string;
  agreementId?: string;
  companySnapshot?: Record<string, unknown>;
  customerSnapshot?: Record<string, unknown>;
  paymentMode?: PaymentMethod | "CREDIT" | "SPLIT";
  splitDetails?: SplitPaymentDetail[];
  items: InvoiceItemEntity[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEntity {
  id: string;
  paymentNumber: string; // PAY-0001
  invoiceId?: string;
  invoiceNumber?: string;
  advanceId?: string;
  advanceNumber?: string;
  projectId?: string;
  projectName?: string;
  projectPaymentType?: "ADVANCE" | "SETTLEMENT";
  customerId: string;
  customerName?: string;
  customerCode?: string;
  customerPhone?: string;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT";
  amountPaise: number;
  paymentMode: PaymentMethod;
  paymentDate: string;
  referenceNote?: string;
  allocationType: "DIRECT_INVOICE" | "ADVANCE_DEPOSIT" | "ADVANCE_SETTLEMENT" | "CREDIT_INSTALLMENT" | "EMI_INSTALLMENT";
  createdAt: string;
}

export interface AdvanceInstalmentEntity {
  id: string;
  advanceId?: string;
  instalmentNumber: number;
  amountPaise: number;
  dueDate: string;
  status: "PENDING" | "PAID" | "OVERDUE" | "REVERSED" | "CANCELLED";
  paidDate?: string;
  paymentId?: string;
  paymentMode?: string;
}

export interface AdvanceOrderEntity {
  id: string;
  advanceNumber: string; // ADV-0001
  customerId: string;
  customerName?: string;
  invoiceId?: string;
  projectId?: string;
  agreementId?: string;
  invoiceNumber?: string;
  scheduleSource?: "STANDALONE" | "INVOICE_PAYMENT_PLAN";
  businessDivision: "WEB_DEV" | "DIGITAL_MKT";
  totalOrderValuePaise: number;
  receivedPaise: number;
  balancePaise: number;
  status: "OPEN" | "PARTLY_PAID" | "SETTLED" | "CANCELLED";
  nextDueDate?: string;
  nextDueAmountPaise?: number;
  instalments: AdvanceInstalmentEntity[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmiInstalmentEntity {
  id: string;
  emiId?: string;
  instalmentNumber: number;
  dueDate: string;
  amountPaise: number;
  status: "PENDING" | "PAID" | "OVERDUE";
  paidDate?: string;
  paymentId?: string;
}

export interface EmiPlanEntity {
  id: string;
  emiNumber: string; // EMI-0001
  customerId: string;
  customerName?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  scheduleSource?: "STANDALONE" | "INVOICE_PAYMENT_PLAN";
  businessDivision: "WEB_DEV" | "DIGITAL_MKT";
  totalPrincipalPaise: number;
  downPaymentPaise: number;
  chargeType?: "FLAT_RUPEE" | "PERCENTAGE";
  chargeValue?: number;
  chargePaise: number;
  totalPayablePaise: number;
  durationMonths: number;
  monthlyInstalmentPaise: number;
  status: "ACTIVE" | "COMPLETED" | "DEFAULTED";
  startDate: string;
  instalments: EmiInstalmentEntity[];
  createdAt: string;
}

export interface RefundEntity {
  id: string;
  refundNumber: string; // REF-0001
  invoiceId: string;
  advanceId?: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT";
  refundAmountPaise: number;
  refundMode: "CASH" | "BANK_TRANSFER" | "UPI" | "UPI_QR" | "CARD" | "CHEQUE" | "CREDIT_NOTE";
  reason: string;
  status: "PROCESSED" | "CANCELLED";
  processedAt: string;
  createdAt: string;
}

export interface CompanyExpenseEntity {
  id: string;
  expenseNumber: string; // EXP-0001
  category: "RENT" | "SOFTWARE" | "OWN_ADS" | "TRAVEL" | "UTILITIES" | "SALARIES" | "TOOLS" | "OTHER";
  businessDivision: "WEB_DEV" | "DIGITAL_MKT" | "SHARED";
  vendorName: string;
  amountPaise: number;
  paymentMode: PaymentMethod;
  expenseDate: string;
  isRecurring: boolean;
  recurringFrequency?: "MONTHLY" | "YEARLY";
  billUrl?: string;
  notes?: string;
  createdAt: string;
}

// ==========================================
// PHASE 5: OPERATIONS & GROWTH TYPES
// ==========================================

export interface LeadEntity {
  id: string;
  leadCode: string;
  name: string;
  company: string;
  phone: string;
  email?: string;
  source: string;
  businessDivision: "WEB_DEV" | "DIGITAL_MKT";
  stage: "NEW" | "CONTACTED" | "QUALIFIED" | "PROPOSAL" | "WON" | "LOST";
  estimatedValuePaise: number;
  nextFollowUpDate?: string;
  remarks?: string;
  assignedWorkerId?: string;
  convertedCustomerId?: string;
  createdAt: string;
}

export interface CalendarEventEntity {
  id: string;
  title: string;
  eventType: "MEETING" | "SHOOT" | "REVIEW" | "DELIVERY" | "RENEWAL";
  customerId?: string;
  customerName: string;
  assignedWorkerId?: string;
  assignedWorkerName?: string;
  eventDate: string;
  eventTime?: string;
  durationMinutes?: number;
  status: "PLANNED" | "DONE" | "RESCHEDULED" | "CANCELLED";
  locationOrLink?: string;
  notes?: string;
  createdAt: string;
}

export interface InquiryEntity {
  id: string;
  name: string;
  businessName?: string;
  phone: string;
  email: string;
  country?: string;
  services: string[];
  budgetRange?: string;
  message?: string;
  status: "NEW" | "CONVERTED_LEAD" | "CONVERTED_CUSTOMER" | "ARCHIVED";
  convertedLeadId?: string;
  convertedCustomerId?: string;
  createdAt: string;
}

export interface ReferralPartnerEntity {
  id: string;
  partnerCode: string;
  partnerName: string;
  contactPhone?: string;
  contactEmail?: string;
  referredCustomerId?: string;
  referredCustomerName: string;
  commissionType: "PERCENTAGE" | "FLAT";
  commissionValue: number;
  earnedPaise: number;
  paidPaise: number;
  balancePaise: number;
  status: "ACTIVE" | "SETTLED";
  createdAt: string;
}

export interface ClientSpendEntity {
  id: string;
  spendCode: string;
  customerId?: string;
  customerName: string;
  projectName?: string;
  spendDate?: string;
  description?: string;
  receiptRef?: string;
  platformVendor?: string;
  adAccountPlatform?: "META_ADS" | "GOOGLE_ADS" | "LINKEDIN_ADS";
  fundingType: "PASS_THROUGH_FUND" | "RECOVERABLE_POST_PAY" | "CLIENT_FUNDED" | "AGENCY_POSTPAY_RECOVERABLE";
  budgetDepositedPaise?: number;
  allocatedBudgetPaise?: number;
  amountSpentPaise?: number;
  amountPaise?: number;
  spentPaise?: number;
  agencyFeeMarkupPercent?: number;
  reBilledInvoiceNumber?: string | null;
  status: "ACTIVE" | "RE_BILLED" | "SETTLED";
  createdAt: string;
}

export interface AgencySettingsEntity {
  agencyName?: string;
  companyName: string;
  legalName?: string;
  gstin: string;
  taxIdentifier?: string;
  registeredAddress?: string;
  email?: string;
  phone?: string;
  address?: string;
  addressState?: string;
  bankAccountHolder?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  bankBranch?: string;
  gpayNumber?: string;
  upiId?: string;
  invoicePrefix: string;
  customerPrefix?: string;
  workerPrefix?: string;
  gstEnabled?: boolean;
  defaultGstRate: number;
  logoPath?: string;
  standardGstRatePercent?: number;
  defaultPaymentTermsDays?: number;
  reminderLeadDays: number;
  overdueEscalationDays: number;
  dueDateReminderDaysBefore?: number;
  popupAlarmEnabled?: boolean;
  soundAlarmEnabled?: boolean;
  otpTimeoutMinutes: number;
  confidentialScreenOtpTimeoutMinutes?: number;
  enableAuditLogging?: boolean;
}

// ==========================================
// PHASE 6: WEBSITE CONTENT MANAGEMENT TYPES
// ==========================================

export type WebsiteContentStatus = "DRAFT" | "PUBLISHED" | "HIDDEN" | "ARCHIVED";

export interface WebsiteReviewEntity {
  id: string;
  customerName: string;
  companyName?: string;
  reviewText: string;
  rating: number; // 1-5
  source: "GOOGLE" | "DIRECT" | "OTHER";
  originalReviewUrl?: string;
  avatarUrl?: string;
  displayOrder: number;
  status: WebsiteContentStatus;
  verifiedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoTestimonialEntity {
  id: string;
  customerName: string;
  companyName?: string;
  videoTitle: string;
  description?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  videoDurationSeconds?: number;
  displayOrder: number;
  status: WebsiteContentStatus;
  createdAt: string;
  updatedAt: string;
}

export type ReelPlacement = "HOMEPAGE" | "DIGITAL_MARKETING";

export interface InstagramReelPlacementEntity {
  id: string;
  reelId: string;
  placement: ReelPlacement;
  displayOrder: number;
}

export interface InstagramReelEntity {
  id: string;
  reelUrl: string;
  shortcode: string;
  title?: string;
  thumbnailUrl?: string;
  videoUrl?: string;
  displayOrder: number;
  enabled: boolean;
  status: WebsiteContentStatus;
  placements?: InstagramReelPlacementEntity[];
  createdAt: string;
  updatedAt: string;
}

export interface WebsitePublicSettingsEntity {
  id: string;
  whatsappNumber: string; // e.g. "9994981576"
  whatsappCountryCode: string; // e.g. "+91"
  officialContactEmail: string; // e.g. "contact@cenexasystems.com"
  officialPhone: string; // e.g. "+91 9994981576"
  socialLinks: {
    linkedin?: string;
    instagram?: string;
    facebook?: string;
    youtube?: string;
    twitter?: string;
  };
  careersJobFormUrl: string; // Google Form URL for job applicants
  careersInternshipFormUrl: string; // Google Form URL for internship applicants
  consultationBookingUrl: string; // Booking link
  reviewsSectionVisible: boolean;
    reviewImageUrl?: string;
    reviewImagePath?: string;
    reviewImageAlt?: string;
    reviewImageWidth?: number;
    reviewImageHeight?: number;
    googleReviewWriteUrl?: string;
    googleReviewsViewUrl?: string;
  testimonialsSectionVisible: boolean;
  instagramReelsSectionVisible?: boolean;
  instagramVisible?: boolean;
  companyDescription?: string;
  mainOfficeAddress?: string;
  secondaryOfficeAddress?: string;
  establishedYear?: string;
  createdAt: string;
  updatedAt: string;
}


