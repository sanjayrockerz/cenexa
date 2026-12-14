"use server";

import type { CalendarEventEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";
import { z } from "zod";
import { toBusinessTimestampBounds } from "@/lib/admin-controls/date-range";

const calendarListSchema = z.object({
  query: z.string().max(200).optional(), status: z.enum(["ALL", "PLANNED", "DONE", "RESCHEDULED", "CANCELLED"]).optional(),
  eventType: z.enum(["ALL", "MEETING", "SHOOT", "REVIEW", "DELIVERY", "RENEWAL"]).optional(),
  dateFrom: z.string().optional(), dateTo: z.string().optional(),
  page: z.number().int().min(1).max(100000).optional(), limit: z.number().int().min(1).max(200).optional(),
});
export type CalendarListOptions = z.infer<typeof calendarListSchema>;

function isValidEventTime(value: string): boolean {
  return /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(value) || /^(?:0?[1-9]|1[0-2]):[0-5]\d\s*(?:AM|PM)$/i.test(value);
}

function mapCalendarEvent(r: Record<string, unknown>, workerName?: string): CalendarEventEntity {
  return { id: String(r.id), title: String(r.title), eventType: String(r.event_type) as CalendarEventEntity["eventType"], customerId: r.customer_id ? String(r.customer_id) : undefined, customerName: String(r.customer_name || r.related_entity_name || "General"), assignedWorkerId: r.assigned_worker_id ? String(r.assigned_worker_id) : undefined, assignedWorkerName: workerName || (r.assigned_worker_name ? String(r.assigned_worker_name) : undefined), eventDate: String(r.event_date), eventTime: r.event_time ? String(r.event_time) : undefined, durationMinutes: r.duration_minutes ? Number(r.duration_minutes) : undefined, status: String(r.status || "PLANNED") as CalendarEventEntity["status"], locationOrLink: r.location_or_link ? String(r.location_or_link) : undefined, notes: r.notes ? String(r.notes) : undefined, createdAt: String(r.created_at) };
}

export async function getCalendarPage(input: CalendarListOptions = {}): Promise<{ events: CalendarEventEntity[]; total: number; totalPages: number }> {
  const options = calendarListSchema.parse(input);
  const { supabase } = await requireAdminSession();
  toBusinessTimestampBounds({ from: options.dateFrom, to: options.dateTo });
  const page = options.page || 1, limit = options.limit || 20;
  const raw = (options.query || "").trim();
  const search = raw.replace(/[,*()\\"%_]/g, " ").replace(/\s+/g, " ").trim();
  if (raw && !search) return { events: [], total: 0, totalPages: 1 };
  let workerIds: string[] = [], customerIds: string[] = [];
  if (search) {
    const pattern = `%${search}%`;
    const [workers, customers] = await Promise.all([
      supabase.from("workers").select("id").or(`full_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
      supabase.from("customers").select("id").or(`company_name.ilike.${pattern},code.ilike.${pattern}`).limit(201),
    ]);
    if (workers.error || customers.error) throw new Error("Unable to search calendar workers or customers.");
    if ((workers.data?.length || 0) > 200 || (customers.data?.length || 0) > 200) throw new Error("Search matches too many related records. Enter a more specific term.");
    workerIds = (workers.data || []).map((row) => String(row.id));
    customerIds = (customers.data || []).map((row) => String(row.id));
  }
  let query = supabase.from("calendar_events").select("*", { count: "exact" }).order("event_date", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true });
  if (options.status && options.status !== "ALL") query = query.eq("status", options.status);
  if (options.eventType && options.eventType !== "ALL") query = query.eq("event_type", options.eventType);
  if (options.dateFrom) query = query.gte("event_date", options.dateFrom);
  if (options.dateTo) query = query.lte("event_date", options.dateTo);
  if (search) {
    const clauses = [`title.ilike.%${search}%`, `customer_name.ilike.%${search}%`, `location_or_link.ilike.%${search}%`, `notes.ilike.%${search}%`];
    if (workerIds.length) clauses.push(`assigned_worker_id.in.(${workerIds.join(",")})`);
    if (customerIds.length) clauses.push(`customer_id.in.(${customerIds.join(",")})`);
    query = query.or(clauses.join(","));
  }
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw new Error(`Failed to fetch calendar events: ${error.message}`);
  const rows = (data || []) as Record<string, unknown>[];
  const assignedIds = [...new Set(rows.flatMap((row) => row.assigned_worker_id ? [String(row.assigned_worker_id)] : []))];
  const assigned = assignedIds.length ? await supabase.from("workers").select("id, full_name").in("id", assignedIds) : { data: [], error: null };
  if (assigned.error) throw new Error("Unable to load assigned calendar workers.");
  const workerMap = new Map((assigned.data || []).map((row) => [String(row.id), String(row.full_name)]));
  const events = rows.map((r): CalendarEventEntity => ({
    id: String(r.id), title: String(r.title), eventType: String(r.event_type) as CalendarEventEntity["eventType"], customerId: r.customer_id ? String(r.customer_id) : undefined,
    customerName: String(r.customer_name || "General"), assignedWorkerId: r.assigned_worker_id ? String(r.assigned_worker_id) : undefined,
    assignedWorkerName: r.assigned_worker_id ? workerMap.get(String(r.assigned_worker_id)) : undefined,
    eventDate: String(r.event_date), eventTime: r.event_time ? String(r.event_time) : undefined, durationMinutes: r.duration_minutes ? Number(r.duration_minutes) : undefined,
    status: String(r.status || "PLANNED") as CalendarEventEntity["status"], locationOrLink: r.location_or_link ? String(r.location_or_link) : undefined,
    notes: r.notes ? String(r.notes) : undefined, createdAt: String(r.created_at),
  }));
  const total = count ?? 0;
  return { events, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getCalendarForExport(input: CalendarListOptions = {}): Promise<CalendarEventEntity[]> {
  const first = await getCalendarPage({ ...input, page: 1, limit: 200 });
  const result = [...first.events];
  for (let page = 2; page <= first.totalPages; page += 1) result.push(...(await getCalendarPage({ ...input, page, limit: 200 })).events);
  return result;
}

export async function getCalendarEvents(customerId?: string): Promise<CalendarEventEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("calendar_events")
    .select("*")
    .order("event_date", { ascending: true });
  if (customerId) query = query.eq("customer_id", customerId);
  const { data, error } = await query;

  if (error) throw new Error(`Failed to fetch calendar events: ${error.message}`);

  return ((data || []) as Record<string, unknown>[]).map((row) => mapCalendarEvent(row));
}

export async function createCalendarEvent(
  input: Omit<CalendarEventEntity, "id" | "createdAt"> & { status?: CalendarEventEntity["status"] }
): Promise<CalendarEventEntity> {
  const { supabase } = await requireAdminSession();
  const eventTime = input.eventTime?.trim();
  if (!eventTime) throw new Error("Event time is required.");
  if (!isValidEventTime(eventTime)) throw new Error("Enter a valid time, such as 11:00 AM or 14:30.");
  if (!Number.isInteger(input.durationMinutes) || !input.durationMinutes || input.durationMinutes <= 0) throw new Error("Event duration must be a positive number of minutes.");

  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      title: input.title,
      event_type: input.eventType,
      customer_id: input.customerId || null,
      customer_name: input.customerName,
      assigned_worker_id: input.assignedWorkerId || null,
      event_date: input.eventDate,
      event_time: eventTime,
      duration_minutes: input.durationMinutes,
      status: input.status || "PLANNED",
      location_or_link: input.locationOrLink || null,
      notes: input.notes || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to create event.");

  const id = String((data as { id: string }).id);
  await recordAudit({ action: "CREATE_CALENDAR_EVENT", entityType: "EVENT", entityId: id });
  return mapCalendarEvent(data as Record<string, unknown>, input.assignedWorkerName);
}

export async function updateCalendarEventStatus(
  id: string,
  status: CalendarEventEntity["status"]
): Promise<CalendarEventEntity | null> {
  const { supabase } = await requireAdminSession();
  const safeStatus = z.enum(["PLANNED", "DONE", "RESCHEDULED", "CANCELLED"]).parse(status);
  const { data, error } = await supabase
    .from("calendar_events")
    .update({ status: safeStatus } as never)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Event not found or not accessible.");
  await recordAudit({ action: "UPDATE_CALENDAR_EVENT", entityType: "EVENT", entityId: id, metadata: { status: safeStatus } });
  return mapCalendarEvent(data as Record<string, unknown>);
}

export async function rescheduleCalendarEvent(
  id: string,
  eventDate: string,
  eventTime?: string,
  notes?: string
): Promise<CalendarEventEntity | null> {
  const { supabase } = await requireAdminSession();
  if (!eventDate) throw new Error("Event date is required.");
  toBusinessTimestampBounds({ from: eventDate });
  const patch: Record<string, unknown> = {
    event_date: eventDate,
    status: "RESCHEDULED",
  };
  if (eventTime?.trim()) {
    if (!isValidEventTime(eventTime.trim())) throw new Error("Enter a valid time, such as 11:00 AM or 14:30.");
    patch.event_time = eventTime.trim();
  }
  if (notes !== undefined) patch.notes = notes || null;

  const { data, error } = await supabase.from("calendar_events").update(patch as never).eq("id", id).select("*").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Event not found or not accessible.");
  await recordAudit({
    action: "RESCHEDULE_CALENDAR_EVENT",
    entityType: "EVENT",
    entityId: id,
    metadata: { eventDate, eventTime },
  });
  return mapCalendarEvent(data as Record<string, unknown>);
}
