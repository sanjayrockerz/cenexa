import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "cenexa-db.json");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initial seed database matching Cenexa Systems specifications
const initialDb = {
  customers: [
    {
      id: "cus-001",
      code: "CUS-0001",
      companyName: "ABC Retail Pvt. Ltd.",
      contactPerson: "Rajesh Kumar",
      phone: "+91 98765 43210",
      email: "billing@abcretail.com",
      billingAddress: "42 MG Road, Indiranagar, Bangalore, KA 560038",
      gstin: "29AABCA1234A1Z5",
      businessDivisions: ["WEB_DEV"],
      status: "ACTIVE",
      createdAt: "2025-01-15T10:00:00Z",
      updatedAt: "2025-01-15T10:00:00Z"
    },
    {
      id: "cus-002",
      code: "CUS-0002",
      companyName: "Global Logistics Ltd.",
      contactPerson: "Anita Sharma",
      phone: "+91 98111 22334",
      email: "finance@globallogistics.com",
      billingAddress: "77 Ring Road, Cyber City, Gurgaon, HR 122002",
      gstin: "07AABCG5678B1Z2",
      businessDivisions: ["WEB_DEV", "DIGITAL_MKT"],
      status: "ACTIVE",
      createdAt: "2025-02-01T11:00:00Z",
      updatedAt: "2025-02-01T11:00:00Z"
    }
  ],
  workers: [
    {
      id: "wrk-001",
      code: "WRK-0001",
      fullName: "Arun Prakash",
      phone: "+91 99887 76655",
      email: "arun@cenexa.com",
      designation: "Lead Systems Architect",
      businessDivisions: ["WEB_DEV"],
      engagementType: "FULL_TIME",
      status: "ACTIVE",
      joiningDate: "2024-06-01",
      compensation: {
        workerId: "wrk-001",
        monthlySalaryPaise: 12000000,
        projectRatePaise: 0,
        incentivePercentage: 5,
        payoutMethod: "BANK_TRANSFER"
      },
      createdAt: "2024-06-01T09:00:00Z",
      updatedAt: "2024-06-01T09:00:00Z"
    },
    {
      id: "wrk-002",
      code: "WRK-0002",
      fullName: "Deepa Narayanan",
      phone: "+91 98777 66554",
      email: "deepa@cenexa.com",
      designation: "Senior UI/UX Designer",
      businessDivisions: ["WEB_DEV"],
      engagementType: "FULL_TIME",
      status: "ACTIVE",
      joiningDate: "2024-08-15",
      compensation: {
        workerId: "wrk-002",
        monthlySalaryPaise: 8500000,
        projectRatePaise: 0,
        incentivePercentage: 3,
        payoutMethod: "UPI"
      },
      createdAt: "2024-08-15T09:00:00Z",
      updatedAt: "2024-08-15T09:00:00Z"
    }
  ],
  services: [
    {
      id: "srv-001",
      code: "SRV-0001",
      name: "Website development",
      description: "Custom enterprise web application and headless storefront.",
      businessDivision: "WEB_DEV",
      defaultPricePaise: 5000000,
      defaultTimeline: "ONE_TIME",
      status: "ACTIVE",
      createdAt: "2025-01-10T09:00:00Z",
      updatedAt: "2025-01-10T09:00:00Z"
    },
    {
      id: "srv-002",
      code: "SRV-0002",
      name: "Hosting and domain",
      description: "Cloud hosting, SSL, DNS management and annual domain renewal.",
      businessDivision: "WEB_DEV",
      defaultPricePaise: 500000,
      defaultTimeline: "YEARLY",
      status: "ACTIVE",
      createdAt: "2025-01-10T09:00:00Z",
      updatedAt: "2025-01-10T09:00:00Z"
    },
    {
      id: "srv-003",
      code: "SRV-0003",
      name: "UI/UX design",
      description: "User research, design system, interactive prototypes and responsive layouts.",
      businessDivision: "WEB_DEV",
      defaultPricePaise: 500000,
      defaultTimeline: "ONE_TIME",
      status: "ACTIVE",
      createdAt: "2025-01-10T09:00:00Z",
      updatedAt: "2025-01-10T09:00:00Z"
    }
  ],
  projects: [
    {
      id: "prj-001",
      code: "PRJ-0001",
      name: "ABC Retail E-commerce Website",
      customerId: "cus-001",
      customerName: "ABC Retail Pvt. Ltd.",
      businessDivision: "WEB_DEV",
      description: "Custom e-commerce store with high performance catalog and checkout.",
      services: [
        {
          id: "psrv-1",
          serviceId: "srv-001",
          serviceName: "Website development",
          agreedRatePaise: 5000000,
          quantity: 1,
          billingTimeline: "ONE_TIME",
          subtotalPaise: 5000000
        },
        {
          id: "psrv-2",
          serviceId: "srv-002",
          serviceName: "Hosting and domain",
          agreedRatePaise: 500000,
          quantity: 1,
          billingTimeline: "YEARLY",
          subtotalPaise: 500000
        },
        {
          id: "psrv-3",
          serviceId: "srv-003",
          serviceName: "UI/UX design",
          agreedRatePaise: 500000,
          quantity: 1,
          billingTimeline: "ONE_TIME",
          subtotalPaise: 500000
        }
      ],
      assignedWorkers: [
        { workerId: "wrk-001", workerName: "Arun Prakash", role: "LEAD", assignedAt: "2025-01-16T09:00:00Z" }
      ],
      startDate: "2025-01-20",
      expectedCompletionDate: "2025-03-31",
      status: "IN_PROGRESS",
      agreedValuePaise: 6000000,
      milestones: [
        { id: "mls-1", title: "Design approval", targetDate: "2025-02-10", status: "COMPLETED" },
        { id: "mls-2", title: "Core development", targetDate: "2025-03-10", status: "IN_PROGRESS" },
        { id: "mls-3", title: "Deployment & launch", targetDate: "2025-03-31", status: "PENDING" }
      ],
      createdAt: "2025-01-16T09:00:00Z",
      updatedAt: "2025-01-16T09:00:00Z"
    }
  ],
  invoices: [
    {
      id: "inv-001",
      invoiceNumber: "INV-2026-0001",
      customerId: "cus-001",
      customerName: "ABC Retail Pvt. Ltd.",
      customerGstin: "29AABCA1234A1Z5",
      businessDivision: "WEB_DEV",
      invoiceType: "TAX_INVOICE",
      status: "PART_PAID",
      subtotalPaise: 6000000,
      discountType: "FLAT_RUPEE",
      discountValue: 0,
      discountPaise: 0,
      gstEnabled: false,
      gstRatePercent: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
      totalPaise: 6000000,
      paidPaise: 2000000,
      balancePaise: 4000000,
      issueDate: "2026-11-27",
      dueDate: "2026-12-27",
      paymentMode: "SPLIT",
      splitDetails: [
        { mode: "BANK_TRANSFER", amountPaise: 2000000, reference: "Advance payment" }
      ],
      items: [
        {
          id: "itm-1",
          description: "Website development",
          ratePaise: 5000000,
          quantity: 1,
          billingTimeline: "ONE_TIME",
          amountPaise: 5000000
        },
        {
          id: "itm-2",
          description: "Hosting and domain",
          ratePaise: 500000,
          quantity: 1,
          billingTimeline: "YEARLY",
          amountPaise: 500000
        },
        {
          id: "itm-3",
          description: "UI/UX design",
          ratePaise: 500000,
          quantity: 1,
          billingTimeline: "ONE_TIME",
          amountPaise: 500000
        }
      ],
      notes: "Payment due within 30 days. Thank you for choosing Cenexa Systems.",
      createdAt: "2026-11-27T10:00:00Z",
      updatedAt: "2026-11-27T10:00:00Z"
    }
  ],
  payments: [
    {
      id: "pay-001",
      paymentNumber: "PAY-0001",
      invoiceId: "inv-001",
      customerId: "cus-001",
      customerName: "ABC Retail Pvt. Ltd.",
      businessDivision: "WEB_DEV",
      amountPaise: 2000000,
      paymentMode: "BANK_TRANSFER",
      paymentDate: "2026-11-27",
      referenceNote: "Advance payment for Project PRJ-0001",
      allocationType: "ADVANCE_DEPOSIT",
      createdAt: "2026-11-27T10:05:00Z"
    }
  ],
  advances: [
    {
      id: "adv-001",
      advanceNumber: "ADV-0001",
      customerId: "cus-001",
      customerName: "ABC Retail Pvt. Ltd.",
      businessDivision: "WEB_DEV",
      totalOrderValuePaise: 6000000,
      receivedPaise: 2000000,
      balancePaise: 4000000,
      status: "PARTLY_PAID",
      nextDueDate: "2026-12-27",
      instalments: [
        {
          id: "inst-1",
          instalmentNumber: 1,
          amountPaise: 2000000,
          dueDate: "2026-11-27",
          status: "PAID",
          paidDate: "2026-11-27",
          paymentMode: "BANK_TRANSFER"
        },
        {
          id: "inst-2",
          instalmentNumber: 2,
          amountPaise: 4000000,
          dueDate: "2026-12-27",
          status: "PENDING"
        }
      ],
      createdAt: "2026-11-27T09:30:00Z",
      updatedAt: "2026-11-27T10:05:00Z"
    }
  ],
  credit_emis: [],
  refunds: [],
  expenses: [
    {
      id: "exp-001",
      expenseNumber: "EXP-0001",
      category: "SOFTWARE",
      businessDivision: "SHARED",
      vendorName: "Vercel Inc.",
      amountPaise: 160000,
      paymentMode: "CARD",
      expenseDate: "2026-11-01",
      isRecurring: true,
      recurringFrequency: "MONTHLY",
      notes: "Pro cloud hosting platform",
      createdAt: "2026-11-01T08:00:00Z"
    }
  ],
  leads: [],
  inquiries: [],
  settings: {
    companyName: "Cenexa Systems Pvt. Ltd.",
    registeredAddress: "Level 4, Digital Towers, Electronic City, Bangalore, KA 560100",
    gstin: "29ABCDE1234F1Z5",
    invoicePrefix: "INV-2026-",
    defaultGstRate: 18.0,
    reminderLeadDays: 2,
    otpTimeoutMinutes: 15,
    bankName: "HDFC Bank Ltd.",
    accountNumber: "50200012345678",
    ifscCode: "HDFC0000123",
    upiId: "cenexa@hdfcbank"
  },
  audit_logs: [
    {
      id: "aud-init",
      actorEmail: "admin@cenexa.com",
      action: "SYSTEM_INITIALIZED",
      entityType: "SETTINGS",
      metadata: { initialVersion: "2.0-durable" },
      timestamp: new Date().toISOString()
    }
  ],
  meta: {
    isDemonstrationMode: false,
    lastUpdated: new Date().toISOString(),
    customerSeq: 3,
    workerSeq: 3,
    serviceSeq: 4,
    invoiceSeq: 2,
    projectSeq: 2,
    paymentSeq: 2,
    advanceSeq: 2,
    expenseSeq: 2,
    emiSeq: 1
  }
};

fs.writeFileSync(DB_FILE, JSON.stringify(initialDb, null, 2), "utf-8");
console.log(`✅ Initialized database at ${DB_FILE}`);
