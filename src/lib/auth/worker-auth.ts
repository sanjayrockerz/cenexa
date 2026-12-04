"use server";

import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { isAllowedAdminEmail } from "@/lib/auth/constants";
import { recordAudit } from "@/lib/data/audit";
import { isSupabaseConfigured } from "@/lib/env";

export interface WorkerPermissions {
  canViewProjects: boolean;
  canViewLeads: boolean;
  canViewMeetings: boolean;
  canUpdateTaskStatus: boolean;
  canViewOwnCompensation: boolean;
}

export interface WorkerAccountEntity {
  id: string;
  workerId: string;
  authUserId?: string;
  workerCode: string;
  email: string;
  status: "ACTIVE" | "INACTIVE";
  permissions: WorkerPermissions;
  lastLoginAt?: string;
  createdAt: string;
}

export interface WorkerSession {
  user: { id: string; email: string };
  account: WorkerAccountEntity;
  workerName: string;
}

function parsePermissions(raw: unknown): WorkerPermissions {
  const p = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    canViewProjects: p.canViewProjects !== false,
    canViewLeads: p.canViewLeads !== false,
    canViewMeetings: p.canViewMeetings !== false,
    canUpdateTaskStatus: p.canUpdateTaskStatus !== false,
    canViewOwnCompensation: p.canViewOwnCompensation === true,
  };
}

async function logWorkerAuthEvent(email: string, eventType: "LOGIN_SUCCESS" | "LOGIN_FAILED" | "LOGOUT" | "PASSWORD_RESET_REQUESTED", workerAccountId?: string) {
  const adminDb = createAdminClient();
  if (!adminDb) return;
  await adminDb.from("worker_login_events").insert({
    worker_account_id: workerAccountId || null,
    email: email.toLowerCase(),
    event_type: eventType,
  } as never);
}

export async function getWorkerSession(): Promise<WorkerSession | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !user.email || isAllowedAdminEmail(user.email)) return null;

  // Query via user's own RLS-enforced client (never service_role!)
  const { data: acc } = await supabase
    .from("worker_accounts")
    .select("*")
    .eq("auth_user_id", user.id)
    .eq("status", "ACTIVE")
    .maybeSingle();

  if (!acc) return null;
  const r = acc as Record<string, unknown>;

  const { data: wrk } = await supabase
    .from("workers")
    .select("full_name, status")
    .eq("id", String(r.worker_id))
    .maybeSingle();

  const w = wrk as { full_name?: string; status?: string } | null;
  if (!w || w.status !== "ACTIVE") return null;

  return {
    user: { id: user.id, email: user.email },
    workerName: w.full_name || String(r.worker_code),
    account: {
      id: String(r.id),
      workerId: String(r.worker_id),
      authUserId: r.auth_user_id ? String(r.auth_user_id) : undefined,
      workerCode: String(r.worker_code),
      email: String(r.email),
      status: String(r.status) as "ACTIVE" | "INACTIVE",
      permissions: parsePermissions(r.permissions),
      lastLoginAt: r.last_login_at ? String(r.last_login_at) : undefined,
      createdAt: String(r.created_at),
    },
  };
}

export async function signInWorker(formData: FormData): Promise<{ success: boolean; error?: string }> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "").trim();
  if (!email || !password) return { success: false, error: "Email and password are required." };
  if (isAllowedAdminEmail(email)) {
    return { success: false, error: "Administrators must sign in via /admin/login." };
  }

  const supabase = await createServerSupabase();
  if (!supabase) return { success: false, error: "Authentication service unavailable." };

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data?.user) {
    await logWorkerAuthEvent(email, "LOGIN_FAILED");
    return { success: false, error: error?.message || "Invalid credentials." };
  }

  const session = await getWorkerSession();
  if (!session) {
    await supabase.auth.signOut();
    await logWorkerAuthEvent(email, "LOGIN_FAILED");
    return { success: false, error: "Worker account is inactive or not provisioned." };
  }

  const adminDb = createAdminClient();
  if (adminDb) {
    await adminDb
      .from("worker_accounts")
      .update({ last_login_at: new Date().toISOString() } as never)
      .eq("id", session.account.id);
  }
  await logWorkerAuthEvent(email, "LOGIN_SUCCESS", session.account.id);
  return { success: true };
}

export async function signOutWorker(): Promise<void> {
  const session = await getWorkerSession();
  const supabase = await createServerSupabase();
  if (supabase) await supabase.auth.signOut();
  if (session) await logWorkerAuthEvent(session.user.email, "LOGOUT", session.account.id);
}

export async function getWorkerWorkspaceData() {
  const session = await getWorkerSession();
  if (!session) throw new Error("Unauthorized: Active worker session required.");
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase unavailable.");

  const { permissions, workerId } = session.account;
  const [projRes, leadRes, mtgRes, compRes] = await Promise.all([
    permissions.canViewProjects
      ? supabase.from("projects").select("id, code, name, business_division, status, expected_completion_date").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    permissions.canViewLeads
      ? supabase.from("leads").select("id, lead_code, name, phone, business_division, stage, next_follow_up_date, remarks").order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    permissions.canViewMeetings
      ? supabase.from("calendar_events").select("id, title, event_type, event_date, event_time, status, notes").order("event_date", { ascending: true })
      : Promise.resolve({ data: [] }),
    permissions.canViewOwnCompensation
      ? supabase.from("worker_compensation").select("monthly_salary_paise, project_compensation_paise, fixed_incentive_paise, percentage_incentive, payout_method").eq("worker_id", workerId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    session,
    projects: (projRes.data || []) as Record<string, unknown>[],
    leads: (leadRes.data || []) as Record<string, unknown>[],
    meetings: (mtgRes.data || []) as Record<string, unknown>[],
    ownCompensation: compRes.data as Record<string, unknown> | null,
  };
}

// ============================================================================
// Admin Worker Account Provisioning & Management
// ============================================================================
export async function getWorkerAccountsAdmin(): Promise<WorkerAccountEntity[]> {
  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase.from("worker_accounts").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    workerId: String(r.worker_id),
    authUserId: r.auth_user_id ? String(r.auth_user_id) : undefined,
    workerCode: String(r.worker_code),
    email: String(r.email),
    status: String(r.status) as "ACTIVE" | "INACTIVE",
    permissions: parsePermissions(r.permissions),
    lastLoginAt: r.last_login_at ? String(r.last_login_at) : undefined,
    createdAt: String(r.created_at),
  }));
}

export async function createWorkerLoginAccount(input: {
  workerId: string;
  email: string;
  temporaryPassword: string;
  permissions?: Partial<WorkerPermissions>;
}): Promise<WorkerAccountEntity> {
  const { supabase } = await requireAdminSession();
  const email = input.email.trim().toLowerCase();
  if (!email || isAllowedAdminEmail(email)) {
    throw new Error("Provide a valid non-admin worker email.");
  }
  if (!input.temporaryPassword || input.temporaryPassword.length < 8) {
    throw new Error("Temporary password must be at least 8 characters.");
  }

  const { data: wrk, error: wErr } = await supabase
    .from("workers")
    .select("id, code, status")
    .eq("id", input.workerId)
    .single();
  if (wErr || !wrk) throw new Error("Worker record not found.");
  const w = wrk as { id: string; code: string; status: string };
  if (w.status !== "ACTIVE") throw new Error("Only ACTIVE workers can be provisioned a login.");

  const { data: authCreated, error: authErr } = await supabase.auth.admin.createUser({
    email,
    password: input.temporaryPassword,
    email_confirm: true,
    user_metadata: { role: "WORKER", worker_code: w.code },
  });
  if (authErr || !authCreated?.user) {
    throw new Error(authErr?.message || "Failed to create Supabase Auth worker identity.");
  }

  const perms = parsePermissions(input.permissions);
  const { data: acc, error: accErr } = await supabase
    .from("worker_accounts")
    .insert({
      worker_id: w.id,
      auth_user_id: authCreated.user.id,
      worker_code: w.code,
      email,
      status: "ACTIVE",
      permissions: perms,
    } as never)
    .select("*")
    .single();

  if (accErr || !acc) {
    await supabase.auth.admin.deleteUser(authCreated.user.id);
    throw new Error(accErr?.message || "Failed to map worker account.");
  }

  await recordAudit({
    action: "PROVISION_WORKER_LOGIN",
    entityType: "WORKER",
    entityId: w.id,
    metadata: { workerCode: w.code, email, permissions: perms },
  });

  const r = acc as Record<string, unknown>;
  return {
    id: String(r.id),
    workerId: String(r.worker_id),
    authUserId: String(r.auth_user_id),
    workerCode: String(r.worker_code),
    email: String(r.email),
    status: "ACTIVE",
    permissions: perms,
    createdAt: String(r.created_at),
  };
}

export async function updateWorkerAccountPermissions(
  accountId: string,
  permissions: WorkerPermissions
): Promise<void> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("worker_accounts")
    .update({ permissions, updated_at: new Date().toISOString() } as never)
    .eq("id", accountId);
  if (error) throw new Error(error.message);
  await recordAudit({
    action: "UPDATE_WORKER_PERMISSIONS",
    entityType: "WORKER",
    entityId: accountId,
    metadata: { permissions },
  });
}

export async function toggleWorkerAccountStatus(
  accountId: string,
  status: "ACTIVE" | "INACTIVE"
): Promise<void> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("worker_accounts")
    .update({ status, updated_at: new Date().toISOString() } as never)
    .eq("id", accountId);
  if (error) throw new Error(error.message);
  await recordAudit({
    action: `WORKER_LOGIN_${status}`,
    entityType: "WORKER",
    entityId: accountId,
  });
}

export async function sendWorkerPasswordReset(email: string): Promise<void> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
  if (error) throw new Error(error.message);
  await logWorkerAuthEvent(email, "PASSWORD_RESET_REQUESTED");
}

export async function getWorkerLoginEventsAdmin(limit = 50) {
  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase
    .from("worker_login_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data || []) as Record<string, unknown>[];
}
