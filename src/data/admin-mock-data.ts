import {
  AdvanceOrder,
  CalendarEvent,
  Customer,
  Expense,
  Invoice,
  Lead,
  Project,
  Transaction,
  WebsiteInquiry,
  WorkerSummary,
} from "@/types/admin";

export const MOCK_CUSTOMERS: Customer[] = [
  {
    id: "cus-1",
    code: "CUS-001",
    companyName: "ABC Technologies",
    contactName: "Arun Kumar",
    email: "arun@abctech.in",
    phone: "+91 98450 12345",
    address: "Tech Park, Whitefield, Bangalore",
    gstin: "29AAAAA0000A1Z5",
    businessLine: "WEB_DEV",
    totalBilled: 145000,
    totalPaid: 120000,
    outstanding: 25000,
    status: "ACTIVE",
    joinedDate: "2025-08-15",
  },
  {
    id: "cus-2",
    code: "CUS-002",
    companyName: "Studio Creative",
    contactName: "Priya Sharma",
    email: "priya@studiocreative.com",
    phone: "+91 98860 54321",
    address: "Indiranagar, Bangalore",
    gstin: "29BBBBB1111B1Z2",
    businessLine: "DIGITAL_MKT",
    totalBilled: 95000,
    totalPaid: 77000,
    outstanding: 18000,
    status: "ACTIVE",
    joinedDate: "2025-09-10",
  },
  {
    id: "cus-3",
    code: "CUS-003",
    companyName: "Metro Retail",
    contactName: "Rajesh Gupta",
    email: "accounts@metroretail.co",
    phone: "+91 97410 99887",
    address: "Commercial Street, Bangalore",
    gstin: "29CCCCC2222C1Z9",
    businessLine: "BOTH",
    totalBilled: 165000,
    totalPaid: 120000,
    outstanding: 45000,
    status: "ACTIVE",
    joinedDate: "2025-07-01",
  },
  {
    id: "cus-4",
    code: "CUS-004",
    companyName: "Apex Dental Clinic",
    contactName: "Dr. Sandeep Rao",
    email: "dr.sandeep@apexdental.org",
    phone: "+91 94480 33221",
    address: "Jayanagar 4th Block, Bangalore",
    gstin: "29DDDDD3333D1Z4",
    businessLine: "WEB_DEV",
    totalBilled: 60000,
    totalPaid: 45000,
    outstanding: 15000,
    status: "ACTIVE",
    joinedDate: "2025-10-05",
  },
  {
    id: "cus-5",
    code: "CUS-005",
    companyName: "Zenith Logistics",
    contactName: "Farhan Ali",
    email: "ops@zenithlog.com",
    phone: "+91 99001 77665",
    address: "Electronic City, Bangalore",
    businessLine: "DIGITAL_MKT",
    totalBilled: 80000,
    totalPaid: 60000,
    outstanding: 20000,
    status: "ACTIVE",
    joinedDate: "2025-10-18",
  },
];

export const MOCK_INVOICES: Invoice[] = [
  {
    id: "inv-101",
    invoiceNumber: "INV-2026-0101",
    customerId: "cus-1",
    customerName: "ABC Technologies",
    businessLine: "WEB_DEV",
    invoiceType: "TAX_INVOICE",
    issueDate: "2026-11-02",
    dueDate: "2026-11-16",
    items: [
      { id: "item-1", description: "Corporate Web App Modernization", timeline: "ONE_TIME", quantity: 1, unitPrice: 85000, totalPrice: 85000 },
      { id: "item-2", description: "AWS Cloud Hosting & SSL Annual", timeline: "YEARLY", quantity: 1, unitPrice: 15000, totalPrice: 15000 },
    ],
    subtotal: 100000,
    discountAmount: 5000,
    isGstApplicable: true,
    gstAmount: 17100,
    totalAmount: 112100,
    paidAmount: 112100,
    balanceAmount: 0,
    status: "PAID",
    paymentMethod: "UPI",
  },
  {
    id: "inv-102",
    invoiceNumber: "INV-2026-0102",
    customerId: "cus-2",
    customerName: "Studio Creative",
    businessLine: "DIGITAL_MKT",
    invoiceType: "TAX_INVOICE",
    issueDate: "2026-11-05",
    dueDate: "2026-11-20",
    items: [
      { id: "item-3", description: "Meta Ads & Content Production Retainer", timeline: "MONTHLY", quantity: 1, unitPrice: 45000, totalPrice: 45000 },
      { id: "item-4", description: "Product Photography Studio Shoot", timeline: "ONE_TIME", quantity: 1, unitPrice: 15000, totalPrice: 15000 },
    ],
    subtotal: 60000,
    discountAmount: 0,
    isGstApplicable: true,
    gstAmount: 10800,
    totalAmount: 70800,
    paidAmount: 52800,
    balanceAmount: 18000,
    status: "PENDING",
    paymentMethod: "BANK_TRANSFER",
  },
  {
    id: "inv-103",
    invoiceNumber: "INV-2026-0103",
    customerId: "cus-3",
    customerName: "Metro Retail",
    businessLine: "WEB_DEV",
    invoiceType: "CREDIT_INVOICE",
    issueDate: "2026-10-15",
    dueDate: "2026-10-31",
    items: [
      { id: "item-5", description: "Multi-Store Billing & Inventory Suite", timeline: "ONE_TIME", quantity: 1, unitPrice: 95000, totalPrice: 95000 },
    ],
    subtotal: 95000,
    discountAmount: 5000,
    isGstApplicable: true,
    gstAmount: 16200,
    totalAmount: 106200,
    paidAmount: 61200,
    balanceAmount: 45000,
    status: "OVERDUE",
    paymentMethod: "CHEQUE",
  },
  {
    id: "inv-104",
    invoiceNumber: "INV-2026-0104",
    customerId: "cus-4",
    customerName: "Apex Dental Clinic",
    businessLine: "WEB_DEV",
    invoiceType: "ADVANCE_INVOICE",
    issueDate: "2026-11-10",
    dueDate: "2026-11-25",
    items: [
      { id: "item-6", description: "Patient Booking Portal Advance", timeline: "ONE_TIME", quantity: 1, unitPrice: 40000, totalPrice: 40000 },
    ],
    subtotal: 40000,
    discountAmount: 0,
    isGstApplicable: false,
    gstAmount: 0,
    totalAmount: 40000,
    paidAmount: 25000,
    balanceAmount: 15000,
    status: "PENDING",
    paymentMethod: "UPI",
  },
  {
    id: "inv-105",
    invoiceNumber: "INV-2026-0105",
    customerId: "cus-5",
    customerName: "Zenith Logistics",
    businessLine: "DIGITAL_MKT",
    invoiceType: "EMI_INVOICE",
    issueDate: "2026-11-01",
    dueDate: "2026-11-15",
    items: [
      { id: "item-7", description: "Lead Generation Retainer (Instalment 2/4)", timeline: "MONTHLY", quantity: 1, unitPrice: 20000, totalPrice: 20000 },
    ],
    subtotal: 20000,
    discountAmount: 0,
    isGstApplicable: true,
    gstAmount: 3600,
    totalAmount: 23600,
    paidAmount: 3600,
    balanceAmount: 20000,
    status: "OVERDUE",
    paymentMethod: "BANK_TRANSFER",
  },
];

export const MOCK_TRANSACTIONS: Transaction[] = [
  {
    id: "txn-1",
    reference: "TXN-2026-081",
    invoiceId: "inv-101",
    invoiceNumber: "INV-2026-0101",
    customerId: "cus-1",
    customerName: "ABC Technologies",
    businessLine: "WEB_DEV",
    date: "2026-11-22",
    amount: 25000,
    method: "UPI",
    status: "PAID",
    transactionNotes: "Milestone payment for frontend signoff",
  },
  {
    id: "txn-2",
    reference: "TXN-2026-082",
    invoiceId: "inv-102",
    invoiceNumber: "INV-2026-0102",
    customerId: "cus-2",
    customerName: "Studio Creative",
    businessLine: "DIGITAL_MKT",
    date: "2026-11-20",
    amount: 18000,
    method: "BANK_TRANSFER",
    status: "PENDING",
    transactionNotes: "Awaiting bank NEFT confirmation",
  },
  {
    id: "txn-3",
    reference: "TXN-2026-083",
    invoiceId: "inv-103",
    invoiceNumber: "INV-2026-0103",
    customerId: "cus-3",
    customerName: "Metro Retail",
    businessLine: "WEB_DEV",
    date: "2026-11-18",
    amount: 45000,
    method: "CHEQUE",
    status: "OVERDUE",
    transactionNotes: "Cheque deposited, pending clearance from clearing house",
  },
  {
    id: "txn-4",
    reference: "TXN-2026-084",
    invoiceId: "inv-104",
    invoiceNumber: "INV-2026-0104",
    customerId: "cus-4",
    customerName: "Apex Dental Clinic",
    businessLine: "WEB_DEV",
    date: "2026-11-15",
    amount: 25000,
    method: "UPI",
    status: "PAID",
    transactionNotes: "Initial 50% advance received via QR code",
  },
  {
    id: "txn-5",
    reference: "TXN-2026-085",
    invoiceId: "inv-105",
    invoiceNumber: "INV-2026-0105",
    customerId: "cus-5",
    customerName: "Zenith Logistics",
    businessLine: "DIGITAL_MKT",
    date: "2026-11-12",
    amount: 3600,
    method: "BANK_TRANSFER",
    status: "PAID",
    transactionNotes: "GST component received upfront",
  },
  {
    id: "txn-6",
    reference: "TXN-2026-086",
    invoiceId: "inv-101",
    invoiceNumber: "INV-2026-0101",
    customerId: "cus-1",
    customerName: "ABC Technologies",
    businessLine: "WEB_DEV",
    date: "2026-11-08",
    amount: 87100,
    method: "BANK_TRANSFER",
    status: "PAID",
    transactionNotes: "RTGS transfer initial tranche",
  },
];

export const MOCK_ADVANCES: AdvanceOrder[] = [
  {
    id: "adv-1",
    code: "ADV-001",
    customerId: "cus-4",
    customerName: "Apex Dental Clinic",
    businessLine: "WEB_DEV",
    totalValue: 50000,
    received: 25000,
    balance: 25000,
    nextDueDate: "2026-12-05",
    status: "PARTLY_PAID",
    milestones: [
      { name: "Design Approval (50%)", amount: 25000, dueDate: "2026-11-15", status: "PAID" },
      { name: "Final Go-Live (50%)", amount: 25000, dueDate: "2026-12-05", status: "PENDING" },
    ],
  },
  {
    id: "adv-2",
    code: "ADV-002",
    customerId: "cus-2",
    customerName: "Studio Creative",
    businessLine: "DIGITAL_MKT",
    totalValue: 60000,
    received: 30000,
    balance: 30000,
    nextDueDate: "2026-11-30",
    status: "PARTLY_PAID",
    milestones: [
      { name: "Shoot Production (50%)", amount: 30000, dueDate: "2026-11-10", status: "PAID" },
      { name: "Ad Campaign Launch (50%)", amount: 30000, dueDate: "2026-11-30", status: "PENDING" },
    ],
  },
];

export const MOCK_EXPENSES: Expense[] = [
  { id: "exp-1", reference: "EXP-2026-110", category: "SOFTWARE", vendor: "Vercel & Supabase", amount: 14500, date: "2026-11-01", businessLine: "WEB_DEV", paymentMethod: "CARD" },
  { id: "exp-2", reference: "EXP-2026-111", category: "MARKETING", vendor: "Meta Ads Platform", amount: 48000, date: "2026-11-05", businessLine: "DIGITAL_MKT", paymentMethod: "BANK_TRANSFER" },
  { id: "exp-3", reference: "EXP-2026-112", category: "RENT", vendor: "Indiqube Workspace", amount: 35000, date: "2026-11-03", businessLine: "SHARED", paymentMethod: "BANK_TRANSFER" },
  { id: "exp-4", reference: "EXP-2026-113", category: "SALARIES", vendor: "Contractors & Team", amount: 45000, date: "2026-11-10", businessLine: "SHARED", paymentMethod: "BANK_TRANSFER" },
  { id: "exp-5", reference: "EXP-2026-114", category: "UTILITIES", vendor: "Airtel Fiber & Cloud", amount: 5500, date: "2026-11-08", businessLine: "SHARED", paymentMethod: "UPI" },
];

export const MOCK_PROJECTS: Project[] = [
  { id: "prj-1", code: "PRJ-01", name: "Corporate Portal Revamp", customerId: "cus-1", customerName: "ABC Technologies", businessLine: "WEB_DEV", serviceType: "Website Development", value: 112100, startDate: "2026-11-01", targetDate: "2026-12-15", progressPercentage: 68, status: "IN_PROGRESS" },
  { id: "prj-2", code: "PRJ-02", name: "Q4 Growth Ad Engine", customerId: "cus-2", customerName: "Studio Creative", businessLine: "DIGITAL_MKT", serviceType: "Digital Marketing", value: 70800, startDate: "2026-11-05", targetDate: "2026-12-05", progressPercentage: 45, status: "IN_PROGRESS" },
  { id: "prj-3", code: "PRJ-03", name: "Retail POS Billing Migration", customerId: "cus-3", customerName: "Metro Retail", businessLine: "WEB_DEV", serviceType: "Billing Software", value: 106200, startDate: "2026-10-15", targetDate: "2026-11-28", progressPercentage: 90, status: "REVIEW" },
  { id: "prj-4", code: "PRJ-04", name: "WhatsApp Support Bot", customerId: "cus-5", customerName: "Zenith Logistics", businessLine: "WEB_DEV", serviceType: "WhatsApp Chatbot", value: 45000, startDate: "2026-11-12", targetDate: "2026-12-10", progressPercentage: 30, status: "IN_PROGRESS" },
];

export const MOCK_LEADS: Lead[] = [
  { id: "lead-1", name: "Vikram Mehta", company: "Mehta Jewellers", phone: "+91 98440 11223", email: "vikram@mehtajewels.com", source: "WHATSAPP", businessLine: "BOTH", estimatedValue: 120000, stage: "PROPOSAL", followUpDate: "2026-11-26", assignedWorker: "Kiran S." },
  { id: "lead-2", name: "Dr. Ananya Sen", company: "Sen Aesthetics", phone: "+91 97420 44556", email: "contact@senaesthetics.in", source: "WEBSITE", businessLine: "DIGITAL_MKT", estimatedValue: 65000, stage: "QUALIFIED", followUpDate: "2026-11-27", assignedWorker: "Maya R." },
  { id: "lead-3", name: "Karthik N.", company: "Nexa Logistics", phone: "+91 99011 88990", email: "karthik@nexalog.co", source: "REFERRAL", businessLine: "WEB_DEV", estimatedValue: 85000, stage: "CONTACTED", followUpDate: "2026-11-28", assignedWorker: "Dev V." },
  { id: "lead-4", name: "Sneha Patel", company: "Organic Bliss", phone: "+91 98800 66778", email: "sneha@organicbliss.in", source: "INSTAGRAM", businessLine: "DIGITAL_MKT", estimatedValue: 40000, stage: "NEW", followUpDate: "2026-11-25", assignedWorker: "Maya R." },
];

export const MOCK_INQUIRIES: WebsiteInquiry[] = [
  { id: "inq-1", name: "Rohan Varma", businessName: "Varma Supermarkets", email: "rohan@varmaretail.com", phone: "+91 98111 22334", country: "India", budgetRange: "Growth project", services: ["Website Development", "Billing Software"], message: "Need multi-branch cloud billing integrated with an e-commerce catalog.", createdAt: "2026-11-25 14:20", status: "NEW" },
  { id: "inq-2", name: "Liam Chen", businessName: "Apex Fitness SG", email: "liam@apexfitness.sg", phone: "+65 8123 4567", country: "Singapore", budgetRange: "Ongoing partnership", services: ["Digital Marketing"], message: "Interested in monthly Meta advertising and lead funnel optimization.", createdAt: "2026-11-25 11:45", status: "NEW" },
  { id: "inq-3", name: "Fatima Al-Mansoor", businessName: "Gulf Gourmet", email: "fatima@gulfgourmet.ae", phone: "+971 50 123 4567", country: "UAE", budgetRange: "To be discussed", services: ["WhatsApp Chatbot"], message: "Looking for customer reservation and delivery automation on WhatsApp.", createdAt: "2026-11-24 18:30", status: "CONTACTED" },
];

export const MOCK_WORKERS: WorkerSummary[] = [
  { id: "wrk-1", code: "WRK-001", name: "Kiran S.", role: "Senior Full Stack Dev", businessLine: "WEB_DEV", monthlySalary: 65000, pendingPayout: 0, completedTasks: 28 },
  { id: "wrk-2", code: "WRK-002", name: "Maya R.", role: "Growth & Performance Lead", businessLine: "DIGITAL_MKT", monthlySalary: 55000, pendingPayout: 12000, completedTasks: 34 },
  { id: "wrk-3", code: "WRK-003", name: "Dev V.", role: "UI/UX & Frontend Engineer", businessLine: "WEB_DEV", monthlySalary: 50000, pendingPayout: 0, completedTasks: 22 },
];

export const MOCK_CALENDAR_EVENTS: CalendarEvent[] = [
  { id: "ev-1", title: "Kickoff: ABC Tech Mobile Module", type: "MEETING", date: "2026-11-25", time: "11:00 AM", clientName: "ABC Technologies", status: "SCHEDULED" },
  { id: "ev-2", title: "Creative Shoot: Studio Creative Reels", type: "SHOOT", date: "2026-11-25", time: "03:30 PM", clientName: "Studio Creative", status: "SCHEDULED" },
  { id: "ev-3", title: "Delivery Review: Metro Retail Billing", type: "DELIVERY", date: "2026-11-27", time: "02:00 PM", clientName: "Metro Retail", status: "SCHEDULED" },
  { id: "ev-4", title: "Hosting & SSL Renewal: Dr. Sandeep", type: "RENEWAL", date: "2026-11-29", time: "10:00 AM", clientName: "Apex Dental Clinic", status: "SCHEDULED" },
];

// Helper calculations to drive the dashboard numbers dynamically from state
export function getFilteredMetrics(businessLine: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT", datePreset: string = "THIS_MONTH") {
  // Preset multipliers to simulate realistic period shifts while guaranteeing 100% mathematical reconciliation
  // Combined === Web Dev + Digital Mkt for EVERY preset
  const presetScale =
    datePreset === "THIS_WEEK" ? 0.25 :
    datePreset === "LAST_MONTH" ? 0.92 :
    datePreset === "QUARTER" ? 2.85 :
    datePreset === "YEAR" ? 11.4 :
    datePreset === "CUSTOM" ? 1.5 :
    1.0; // THIS_MONTH base matching wireframe

  // Base monthly figures:
  // Web Dev: Revenue 2,75,000 | Collections 2,10,000 | Outstanding 65,000 | Expenses 1,47,000 | Net Profit 1,28,000 | Overdue 5
  // Digital Mkt: Revenue 2,10,000 | Collections 1,52,000 | Outstanding 58,000 | Expenses 1,24,000 | Net Profit 86,000 | Overdue 3
  // Combined: Revenue 4,85,000 | Collections 3,62,000 | Outstanding 1,23,000 | Expenses 2,71,000 | Net Profit 2,14,000 | Overdue 8

  const webDevBase = {
    revenue: Math.round(275000 * presetScale),
    collections: Math.round(210000 * presetScale),
    outstanding: Math.round(65000 * presetScale),
    expenses: Math.round(147000 * presetScale),
    advanceReceived: Math.round(25000 * presetScale),
    creditOutstanding: Math.round(45000 * presetScale),
    emiOutstanding: 0,
    refundsTotal: Math.round(10000 * presetScale),
    overdueCount: 5,
  };

  const digitalMktBase = {
    revenue: Math.round(210000 * presetScale),
    collections: Math.round(152000 * presetScale),
    outstanding: Math.round(58000 * presetScale),
    expenses: Math.round(124000 * presetScale),
    advanceReceived: Math.round(30000 * presetScale),
    creditOutstanding: Math.round(18000 * presetScale),
    emiOutstanding: Math.round(20000 * presetScale),
    refundsTotal: Math.round(5000 * presetScale),
    overdueCount: 3,
  };

  // Reconciled Combined figures = exact sum of Web Dev + Digital Mkt
  const combinedBase = {
    revenue: webDevBase.revenue + digitalMktBase.revenue,
    collections: webDevBase.collections + digitalMktBase.collections,
    outstanding: webDevBase.outstanding + digitalMktBase.outstanding,
    expenses: webDevBase.expenses + digitalMktBase.expenses,
    advanceReceived: webDevBase.advanceReceived + digitalMktBase.advanceReceived,
    creditOutstanding: webDevBase.creditOutstanding + digitalMktBase.creditOutstanding,
    emiOutstanding: webDevBase.emiOutstanding + digitalMktBase.emiOutstanding,
    refundsTotal: webDevBase.refundsTotal + digitalMktBase.refundsTotal,
    overdueCount: webDevBase.overdueCount + digitalMktBase.overdueCount,
  };

  const selected =
    businessLine === "WEB_DEV" ? webDevBase :
    businessLine === "DIGITAL_MKT" ? digitalMktBase :
    combinedBase;

  const totalRevenue = selected.revenue;
  const collections = selected.collections;
  const outstanding = selected.outstanding;
  const overdueCount = selected.overdueCount;
  const totalExpenses = selected.expenses;
  const netProfit = totalRevenue - totalExpenses;
  const advanceReceived = selected.advanceReceived;
  const creditOutstanding = selected.creditOutstanding;
  const emiOutstanding = selected.emiOutstanding;
  const refundsTotal = selected.refundsTotal;

  // Monthly Rolling Series (strictly reconciled: Combined = Web Dev + Digital Mkt)
  const monthlyDataRaw = [
    { month: "Jun", webDevRev: 130000, webDevCol: 105000, digRev: 90000, digCol: 75000, webDevExp: 75000, digExp: 55000 },
    { month: "Jul", webDevRev: 180000, webDevCol: 140000, digRev: 130000, digCol: 100000, webDevExp: 98000, digExp: 75000 },
    { month: "Aug", webDevRev: 150000, webDevCol: 125000, digRev: 110000, digCol: 85000, webDevExp: 88000, digExp: 65000 },
    { month: "Sep", webDevRev: 240000, webDevCol: 190000, digRev: 170000, digCol: 130000, webDevExp: 125000, digExp: 98000 },
    { month: "Oct", webDevRev: 220000, webDevCol: 175000, digRev: 160000, digCol: 125000, webDevExp: 118000, digExp: 92000 },
    { month: "Nov", webDevRev: 275000, webDevCol: 210000, digRev: 210000, digCol: 152000, webDevExp: 147000, digExp: 124000 },
  ];

  const revenueChartData = monthlyDataRaw.map((m) => {
    if (businessLine === "WEB_DEV") {
      return {
        month: m.month,
        revenue: Math.round(m.webDevRev * (datePreset === "THIS_MONTH" ? 1.0 : presetScale)),
        collections: Math.round(m.webDevCol * (datePreset === "THIS_MONTH" ? 1.0 : presetScale)),
      };
    }
    if (businessLine === "DIGITAL_MKT") {
      return {
        month: m.month,
        revenue: Math.round(m.digRev * (datePreset === "THIS_MONTH" ? 1.0 : presetScale)),
        collections: Math.round(m.digCol * (datePreset === "THIS_MONTH" ? 1.0 : presetScale)),
      };
    }
    // Combined
    const cRev = m.webDevRev + m.digRev;
    const cCol = m.webDevCol + m.digCol;
    return {
      month: m.month,
      revenue: Math.round(cRev * (datePreset === "THIS_MONTH" ? 1.0 : presetScale)),
      collections: Math.round(cCol * (datePreset === "THIS_MONTH" ? 1.0 : presetScale)),
    };
  });

  // Payment Methods distribution %
  const paymentMethods = [
    { name: "UPI", percentage: 48, color: "#124BFF" },
    { name: "Bank Transfer", percentage: 32, color: "#60A5FA" },
    { name: "Cash", percentage: 15, color: "#93C5FD" },
    { name: "Cheque / Other", percentage: 5, color: "#CBD5E1" },
  ];

  // Needs Attention items
  const attentionItems = [
    { label: "Overdue payments", count: overdueCount, tone: "danger" },
    { label: "Upcoming renewals", count: businessLine === "COMBINED" ? 5 : businessLine === "WEB_DEV" ? 3 : 2, tone: "warning" },
    { label: "New inquiries", count: businessLine === "COMBINED" ? 3 : businessLine === "WEB_DEV" ? 2 : 1, tone: "info" },
    { label: "Meetings today", count: businessLine === "COMBINED" ? 2 : 1, tone: "success" },
  ];

  return {
    totalRevenue,
    collections,
    outstanding,
    overdueCount,
    netProfit,
    advanceReceived,
    creditOutstanding,
    emiOutstanding,
    refundsTotal,
    totalExpenses,
    revenueChartData,
    paymentMethods,
    attentionItems,
  };
}

// Income vs Expenses Series
export function getIncomeVsExpensesData(businessLine: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT") {
  const months = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
  const webDev = [
    { month: "Jun", income: 130000, expenses: 75000 },
    { month: "Jul", income: 180000, expenses: 98000 },
    { month: "Aug", income: 150000, expenses: 88000 },
    { month: "Sep", income: 240000, expenses: 125000 },
    { month: "Oct", income: 220000, expenses: 118000 },
    { month: "Nov", income: 275000, expenses: 147000 },
  ];
  const digMkt = [
    { month: "Jun", income: 90000, expenses: 55000 },
    { month: "Jul", income: 130000, expenses: 75000 },
    { month: "Aug", income: 110000, expenses: 65000 },
    { month: "Sep", income: 170000, expenses: 98000 },
    { month: "Oct", income: 160000, expenses: 92000 },
    { month: "Nov", income: 210000, expenses: 124000 },
  ];

  if (businessLine === "WEB_DEV") return webDev;
  if (businessLine === "DIGITAL_MKT") return digMkt;

  return months.map((m, idx) => ({
    month: m,
    income: webDev[idx].income + digMkt[idx].income,
    expenses: webDev[idx].expenses + digMkt[idx].expenses,
  }));
}

// Monthly Profit & Loss Trend
export function getProfitLossTrend(businessLine: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT") {
  const incExp = getIncomeVsExpensesData(businessLine);
  return incExp.map((item) => ({
    month: item.month,
    grossRevenue: item.income,
    expenses: item.expenses,
    netProfit: item.income - item.expenses,
  }));
}

// Division Comparison Table (Combined === Web Dev + Digital Mkt)
export function getDivisionComparison() {
  return [
    { metric: "Total Invoiced Revenue", webDev: 275000, digitalMkt: 210000, combined: 485000, unit: "INR" },
    { metric: "Collections Received", webDev: 210000, digitalMkt: 152000, combined: 362000, unit: "INR" },
    { metric: "Outstanding Receivables", webDev: 65000, digitalMkt: 58000, combined: 123000, unit: "INR" },
    { metric: "Operating Expenses", webDev: 147000, digitalMkt: 124000, combined: 271000, unit: "INR" },
    { metric: "Net Profit", webDev: 128000, digitalMkt: 86000, combined: 214000, unit: "INR" },
    { metric: "Active Clients", webDev: 14, digitalMkt: 11, combined: 25, unit: "COUNT" },
    { metric: "Overdue Invoices", webDev: 5, digitalMkt: 3, combined: 8, unit: "COUNT" },
  ];
}

// Revenue Breakdown by Service
export const MOCK_SERVICE_BREAKDOWN = [
  { serviceName: "Custom Web Applications", businessLine: "WEB_DEV" as const, amount: 165000, percentage: 34, color: "#124BFF" },
  { serviceName: "Meta & Social Advertising", businessLine: "DIGITAL_MKT" as const, amount: 125000, percentage: 26, color: "#60A5FA" },
  { serviceName: "SaaS & Cloud Billing Systems", businessLine: "WEB_DEV" as const, amount: 110000, percentage: 23, color: "#2563EB" },
  { serviceName: "WhatsApp Automation & Chatbots", businessLine: "DIGITAL_MKT" as const, amount: 55000, percentage: 11, color: "#93C5FD" },
  { serviceName: "SEO & Growth Retainers", businessLine: "DIGITAL_MKT" as const, amount: 30000, percentage: 6, color: "#BAE6FD" },
];

// Receivables Aging Breakdown
export const MOCK_RECEIVABLE_AGING = [
  { bucket: "0_30" as const, label: "0–30 Days (Current)", amount: 65000, count: 6, riskLevel: "LOW" as const },
  { bucket: "31_60" as const, label: "31–60 Days", amount: 35000, count: 3, riskLevel: "MEDIUM" as const },
  { bucket: "61_90" as const, label: "61–90 Days", amount: 15000, count: 2, riskLevel: "HIGH" as const },
  { bucket: "90_PLUS" as const, label: "90+ Days (Critical)", amount: 8000, count: 1, riskLevel: "CRITICAL" as const },
];

// Lead Conversion Funnel Stages
export const MOCK_LEAD_FUNNEL = [
  { stage: "Website Inquiries", count: 48, value: 420000, conversionRate: 100 },
  { stage: "Contacted & Discovery", count: 32, value: 290000, conversionRate: 66.7 },
  { stage: "Qualified Prospect", count: 20, value: 210000, conversionRate: 41.6 },
  { stage: "Proposal & Quotation", count: 12, value: 145000, conversionRate: 25.0 },
  { stage: "Won & Onboarded", count: 7, value: 95000, conversionRate: 14.6 },
];

// Recent Activity Timeline
export const MOCK_ACTIVITIES = [
  { id: "act-1", timestamp: "10 mins ago", type: "PAYMENT" as const, title: "Payment Recorded", description: "₹25,000 received from ABC Technologies via UPI", actor: "Admin" },
  { id: "act-2", timestamp: "45 mins ago", type: "INVOICE" as const, title: "Invoice Generated", description: "INV-2026-0104 created for Dr. Sandeep (₹15,000)", actor: "Admin" },
  { id: "act-3", timestamp: "2 hours ago", type: "INQUIRY" as const, title: "Website Lead Received", description: "Rohan Varma submitted an inquiry for Cloud Billing", actor: "System" },
  { id: "act-4", timestamp: "4 hours ago", type: "MILESTONE" as const, title: "Milestone Completed", description: "Studio Creative finalized Reels Video Deliverable", actor: "Maya R." },
  { id: "act-5", timestamp: "Yesterday", type: "PAYMENT" as const, title: "Advance Payment Settled", description: "₹18,000 settled for Meta Campaign Setup", actor: "Admin" },
];

// Indian currency formatter (₹)
export function formatINR(val: number): string {
  return "₹" + val.toLocaleString("en-IN");
}
