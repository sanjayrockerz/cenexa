"use server";

import type { CalendarEventEntity } from "@/types/admin";
import { requireAdminSession } from "@/lib/auth/require-admin";
import { recordAudit } from "./audit";

export async function getCalendarEvents(customerId?: string): Promise<CalendarEventEntity[]> {
  const { supabase } = await requireAdminSession();

  let query = supabase
    .from("calendar_events")
    .select("*")
    .order("event_date", { ascending: true });
  if (customerId) query = query.eq("customer_id", customerId);
  const { data, error } = await query;

  if (error) throw new Error(`Failed to fetch calendar events: ${error.message}`);

  return ((data || []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    title: String(r.title),
    eventType: String(r.event_type) as CalendarEventEntity["eventType"],
    customerId: r.customer_id ? String(r.customer_id) : undefined,
    customerName: String(r.customer_name || r.related_entity_name || "General"),
    assignedWorkerId: r.assigned_worker_id ? String(r.assigned_worker_id) : undefined,
    assignedWorkerName: r.assigned_worker_name ? String(r.assigned_worker_name) : undefined,
    eventDate: String(r.event_date),
    eventTime: r.event_time ? String(r.event_time) : undefined,
    durationMinutes: r.duration_minutes ? Number(r.duration_minutes) : undefined,
    status: String(r.status || "PLANNED") as CalendarEventEntity["status"],
    locationOrLink: r.location_or_link ? String(r.location_or_link) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
    createdAt: String(r.created_at),
  }));
}

export async function createCalendarEvent(
  input: Omit<CalendarEventEntity, "id" | "createdAt"> & { status?: CalendarEventEntity["status"] }
): Promise<CalendarEventEntity> {
  const { supabase } = await requireAdminSession();

  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      title: input.title,
      event_type: input.eventType,
      customer_id: input.customerId || null,
      customer_name: input.customerName,
      assigned_worker_id: input.assignedWorkerId || null,
      assigned_worker_name: input.assignedWorkerName || null,
      event_date: input.eventDate,
      event_time: input.eventTime || null,
      duration_minutes: input.durationMinutes ?? null,
      status: input.status || "PLANNED",
      location_or_link: input.locationOrLink || null,
      notes: input.notes || null,
    } as never)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to create event.");

  const id = String((data as { id: string }).id);
  await recordAudit({ action: "CREATE_CALENDAR_EVENT", entityType: "EVENT", entityId: id });
  const events = await getCalendarEvents();
  return events.find((e) => e.id === id)!;
}

export async function updateCalendarEventStatus(
  id: string,
  status: CalendarEventEntity["status"]
): Promise<CalendarEventEntity | null> {
  const { supabase } = await requireAdminSession();
  const { error } = await supabase
    .from("calendar_events")
    .update({ status } as never)
    .eq("id", id);

  if (error) throw new Error(error.message);
  await recordAudit({ action: "UPDATE_CALENDAR_EVENT", entityType: "EVENT", entityId: id, metadata: { status } });
  const events = await getCalendarEvents();
  return events.find((e) => e.id === id) || null;
}

export async function rescheduleCalendarEvent(
  id: string,
  eventDate: string,
  eventTime?: string,
  notes?: string
): Promise<CalendarEventEntity | null> {
  const { supabase } = await requireAdminSession();
  const patch: Record<string, unknown> = {
    event_date: eventDate,
    status: "RESCHEDULED",
  };
  if (eventTime !== undefined) patch.event_time = eventTime || null;
  if (notes !== undefined) patch.notes = notes || null;

  const { error } = await supabase.from("calendar_events").update(patch as never).eq("id", id);
  if (error) throw new Error(error.message);
  await recordAudit({
    action: "RESCHEDULE_CALENDAR_EVENT",
    entityType: "EVENT",
    entityId: id,
    metadata: { eventDate, eventTime },
  });
  const events = await getCalendarEvents();
  return events.find((e) => e.id === id) || null;
}
