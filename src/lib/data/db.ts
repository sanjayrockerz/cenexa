import {
  CustomerEntity,
  WorkerEntity,
  ServiceEntity,
  ProjectEntity,
  InvoiceEntity,
  PaymentEntity,
  AdvanceOrderEntity,
  EmiPlanEntity,
  RefundEntity,
  CompanyExpenseEntity,
  LeadEntity,
  InquiryEntity,
  AgencySettingsEntity,
} from "@/types/admin";
import {
  INITIAL_CUSTOMERS,
  INITIAL_WORKERS,
  INITIAL_SERVICES,
  INITIAL_PROJECTS,
  INITIAL_INVOICES,
  INITIAL_PAYMENTS,
  INITIAL_ADVANCES,
  INITIAL_EMI_PLANS,
  INITIAL_REFUNDS,
  INITIAL_EXPENSES,
  INITIAL_LEADS,
  INITIAL_INQUIRIES,
  DEFAULT_AGENCY_SETTINGS,
} from "./master-data-fixtures";

export interface AuditRecord {
  id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export interface CenexaDatabase {
  customers: CustomerEntity[];
  workers: WorkerEntity[];
  services: ServiceEntity[];
  projects: ProjectEntity[];
  invoices: InvoiceEntity[];
  payments: PaymentEntity[];
  advances: AdvanceOrderEntity[];
  credit_emis: EmiPlanEntity[];
  refunds: RefundEntity[];
  expenses: CompanyExpenseEntity[];
  leads: LeadEntity[];
  inquiries: InquiryEntity[];
  settings: AgencySettingsEntity;
  audit_logs: AuditRecord[];
  meta: {
    isDemonstrationMode: boolean;
    lastUpdated: string;
    customerSeq: number;
    workerSeq: number;
    serviceSeq: number;
    invoiceSeq: number;
    projectSeq: number;
    paymentSeq: number;
    advanceSeq: number;
    expenseSeq: number;
    emiSeq: number;
  };
}

function getDefaultInitialDatabase(clean: boolean = false): CenexaDatabase {
  return {
    customers: clean ? [] : JSON.parse(JSON.stringify(INITIAL_CUSTOMERS)),
    workers: clean ? [] : JSON.parse(JSON.stringify(INITIAL_WORKERS)),
    services: clean ? [] : JSON.parse(JSON.stringify(INITIAL_SERVICES)),
    projects: clean ? [] : JSON.parse(JSON.stringify(INITIAL_PROJECTS)),
    invoices: clean ? [] : JSON.parse(JSON.stringify(INITIAL_INVOICES)),
    payments: clean ? [] : JSON.parse(JSON.stringify(INITIAL_PAYMENTS)),
    advances: clean ? [] : JSON.parse(JSON.stringify(INITIAL_ADVANCES)),
    credit_emis: clean ? [] : JSON.parse(JSON.stringify(INITIAL_EMI_PLANS)),
    refunds: clean ? [] : JSON.parse(JSON.stringify(INITIAL_REFUNDS)),
    expenses: clean ? [] : JSON.parse(JSON.stringify(INITIAL_EXPENSES)),
    leads: clean ? [] : JSON.parse(JSON.stringify(INITIAL_LEADS)),
    inquiries: clean ? [] : JSON.parse(JSON.stringify(INITIAL_INQUIRIES)),
    settings: {
      ...DEFAULT_AGENCY_SETTINGS,
      companyName: "Cenexa Systems Pvt. Ltd.",
      registeredAddress: "Level 4, Digital Towers, Electronic City, Bangalore, KA 560100",
      gstin: "29ABCDE1234F1Z5",
      bankName: "HDFC Bank Ltd.",
      accountNumber: "50200012345678",
      ifscCode: "HDFC0000123",
      upiId: "cenexa@hdfcbank",
    },
    audit_logs: [],
    meta: {
      isDemonstrationMode: !clean,
      lastUpdated: new Date().toISOString(),
      customerSeq: clean ? 1 : 10,
      workerSeq: clean ? 1 : 10,
      serviceSeq: clean ? 1 : 10,
      invoiceSeq: clean ? 1 : 10,
      projectSeq: clean ? 1 : 10,
      paymentSeq: clean ? 1 : 10,
      advanceSeq: clean ? 1 : 10,
      expenseSeq: clean ? 1 : 10,
      emiSeq: clean ? 1 : 10,
    },
  };
}

let inMemoryCache: CenexaDatabase | null = null;

function getServerFs() {
  if (typeof window === "undefined") {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fs = require("fs");
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const path = require("path");
      const dataDir = path.join(process.cwd(), "data");
      const dbFile = path.join(dataDir, "cenexa-db.json");
      return { fs, path, dataDir, dbFile };
    } catch {
      return null;
    }
  }
  return null;
}

export function getDb(): CenexaDatabase {
  if (inMemoryCache) {
    return inMemoryCache;
  }

  const s = getServerFs();
  if (s) {
    try {
      if (!s.fs.existsSync(s.dataDir)) {
        s.fs.mkdirSync(s.dataDir, { recursive: true });
      }

      if (s.fs.existsSync(s.dbFile)) {
        const raw = s.fs.readFileSync(s.dbFile, "utf-8");
        inMemoryCache = JSON.parse(raw);
        return inMemoryCache!;
      }
    } catch (err) {
      console.warn("Could not read cenexa-db.json from disk, falling back to default:", err);
    }
  }

  inMemoryCache = getDefaultInitialDatabase(false);
  saveDb(inMemoryCache);
  return inMemoryCache;
}

export function saveDb(db: CenexaDatabase): void {
  inMemoryCache = db;
  db.meta.lastUpdated = new Date().toISOString();

  const s = getServerFs();
  if (s) {
    try {
      if (!s.fs.existsSync(s.dataDir)) {
        s.fs.mkdirSync(s.dataDir, { recursive: true });
      }
      const tempFile = s.path.join(s.dataDir, `cenexa-db-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.tmp`);
      s.fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), "utf-8");
      s.fs.renameSync(tempFile, s.dbFile);
    } catch (err) {
      console.error("Failed to persist cenexa-db.json to disk:", err);
    }
  }
}

export function resetDatabase(clean: boolean = false): CenexaDatabase {
  const db = getDefaultInitialDatabase(clean);
  saveDb(db);
  return db;
}
