"use server";

import { z } from "zod";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { generateNextCode } from "./code-seq";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

export type InternshipStatus = "NEW" | "SHORTLISTED" | "INTERVIEW" | "SELECTED" | "REJECTED";

export interface InternshipApplicationEntity {
  id: string;
  applicationCode: string;
  fullName: string;
  roleApplied: string;
  college: string;
  phone: string;
  email: string;
  appliedDate: string;
  status: InternshipStatus;
  rating: string;
  portfolioUrl?: string;
  resumePath?: string;
  notes?: string;
  createdAt: string;
}

const createApplicantSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  roleApplied: z.string().min(2, "Role is required"),
  college: z.string().optional(),
  phone: z.string().min(6, "Phone number is required"),
  email: z.string().email("Valid email is required"),
  appliedDate: z.string().optional(),
  rating: z.string().optional(),
  portfolioUrl: z.string().optional(),
  resumePath: z.string().optional(),
  notes: z.string().optional(),
});

export type CreateInternshipApplicationInput = z.infer<typeof createApplicantSchema>;

const internshipListSchema = z.object({
  query: z.string().max(200).optional(), status: z.enum(["ALL", "NEW", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"]).optional(),
  track: z.string().max(100).optional(),
  dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(200).optional(),
});
export type InternshipListOptions = z.infer<typeof internshipListSchema>;

function mapInternship(r: Record<string, unknown>): InternshipApplicationEntity {
  return { id: String(r.id), applicationCode: String(r.application_code), fullName: String(r.full_name), roleApplied: String(r.role_applied), college: r.college ? String(r.college) : "", phone: String(r.phone), email: String(r.email), appliedDate: String(r.applied_date), status: String(r.status) as InternshipStatus, rating: r.rating ? String(r.rating) : "0.0", portfolioUrl: r.portfolio_url ? String(r.portfolio_url) : undefined, resumePath: r.resume_path ? String(r.resume_path) : undefined, notes: r.notes ? String(r.notes) : undefined, createdAt: String(r.created_at) };
}

export async function getInternshipPage(input: InternshipListOptions = {}): Promise<{ applicants: InternshipApplicationEntity[]; total: number; totalPages: number }> {
  const options = internshipListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1, limit = options.limit || 20;
  const raw = (options.query || "").trim();
  const search = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !search) return { applicants: [], total: 0, totalPages: 1 };
  let query = supabase.from("internship_applications").select("*", { count: "exact" }).order("applied_date", { ascending: false }).order("created_at", { ascending: false }).order("id", { ascending: false });
  if (options.status && options.status !== "ALL") query = query.eq("status", options.status);
  if (options.track) query = query.eq("role_applied", options.track);
  if (options.dateFrom) query = query.gte("applied_date", options.dateFrom);
  if (options.dateTo) query = query.lte("applied_date", options.dateTo);
  if (search) {
    const pattern = `%${search}%`;
    query = query.or(`application_code.ilike.${pattern},full_name.ilike.${pattern},role_applied.ilike.${pattern},college.ilike.${pattern},phone.ilike.${pattern},email.ilike.${pattern}`);
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch internship applications: ${error.message}`);
  const total = count ?? 0;
  return { applicants: ((data || []) as Record<string, unknown>[]).map(mapInternship), total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

type InternshipExportRow = Pick<InternshipApplicationEntity, "applicationCode" | "fullName" | "roleApplied" | "college" | "phone" | "email" | "appliedDate" | "status">;
export async function getInternshipsForExport(input: InternshipListOptions = {}): Promise<InternshipExportRow[]> {
  const first = await getInternshipPage({ ...input, page: 1, limit: 200 });
  const result = [...first.applicants];
  for (let page = 2; page <= first.totalPages; page += 1) result.push(...(await getInternshipPage({ ...input, page, limit: 200 })).applicants);
  return result.map(({ applicationCode, fullName, roleApplied, college, phone, email, appliedDate, status }) => ({ applicationCode, fullName, roleApplied, college, phone, email, appliedDate, status }));
}

export async function getInternshipApplications(): Promise<InternshipApplicationEntity[]> {
  const { supabase } = await requireAdminSession();
  const { data, error } = await supabase
    .from("internship_applications")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Failed to fetch internship applications: ${error.message}`);
  return ((data || []) as Record<string, unknown>[]).map(mapInternship);
}

async function getInternshipById(supabase: Awaited<ReturnType<typeof requireAdminSession>>["supabase"], id: string): Promise<InternshipApplicationEntity | null> {
  const { data, error } = await supabase.from("internship_applications").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to reload internship application: ${error.message}`);
  return data ? mapInternship(data as Record<string, unknown>) : null;
}

export async function createInternshipApplication(
  input: CreateInternshipApplicationInput
): Promise<InternshipApplicationEntity> {
  const parsed = createApplicantSchema.parse(input);
  const { supabase } = await requireAdminSession();
  const code = await generateNextCode(supabase, "internship_applications", "application_code", "APP-");

  const { data, error } = await supabase
    .from("internship_applications")
    .insert({
      application_code: code,
      full_name: parsed.fullName.trim(),
      role_applied: parsed.roleApplied.trim(),
      college: parsed.college?.trim() || null,
      phone: parsed.phone.trim(),
      email: parsed.email.trim().toLowerCase(),
      applied_date: parsed.appliedDate || new Date().toISOString().split("T")[0],
      status: "NEW",
      rating: parsed.rating?.trim() || "0.0",
      portfolio_url: parsed.portfolioUrl?.trim() || null,
      resume_path: parsed.resumePath?.trim() || null,
      notes: parsed.notes?.trim() || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create internship application.");
  }

  const id = String((data as { id: string }).id);
  await recordAudit({
    action: "CREATE_INTERNSHIP_APPLICATION",
    entityType: "RECRUITMENT",
    entityId: id,
    metadata: { applicationCode: code, fullName: parsed.fullName },
  });

  const applicant = await getInternshipById(supabase, id);
  if (!applicant) throw new Error("Application was saved but could not be reloaded.");
  return applicant;
}

export async function updateInternshipApplicationStatus(
  id: string,
  status: InternshipStatus,
  notes?: string
): Promise<InternshipApplicationEntity | null> {
  const { supabase } = await requireAdminSession();
  const patch: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (notes !== undefined) {
    patch.notes = notes.trim() || null;
  }

  const { error } = await supabase
    .from("internship_applications")
    .update(patch as never)
    .eq("id", id);

  if (error) {
    throw new Error(`Failed to update applicant status: ${error.message}`);
  }

  await recordAudit({
    action: "UPDATE_INTERNSHIP_STATUS",
    entityType: "RECRUITMENT",
    entityId: id,
    metadata: { status },
  });

  return getInternshipById(supabase, id);
}

export async function updateInternshipResume(
  id: string,
  resumePath: string
): Promise<InternshipApplicationEntity | null> {
  if (!resumePath.trim()) {
    throw new Error("Resume storage path is required.");
  }
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("internship_applications")
    .update({
      resume_path: resumePath.trim(),
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", id);

  if (error) {
    throw new Error(`Failed to save resume path: ${error.message}`);
  }

  await recordAudit({
    action: "UPDATE_INTERNSHIP_RESUME",
    entityType: "RECRUITMENT",
    entityId: id,
    metadata: { resumePath: resumePath.trim() },
  });

  return getInternshipById(supabase, id);
}
