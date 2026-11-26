import { CalendarEventEntity } from "@/types/admin";
import { INITIAL_CALENDAR_EVENTS } from "./master-data-fixtures";
import { recordAudit } from "./audit";

const inMemoryEvents: CalendarEventEntity[] = [...INITIAL_CALENDAR_EVENTS];

export async function getCalendarEvents(): Promise<CalendarEventEntity[]> {
  return inMemoryEvents;
}

export async function createCalendarEvent(
  input: Omit<CalendarEventEntity, "id" | "createdAt">
): Promise<CalendarEventEntity> {
  const newEvent: CalendarEventEntity = {
    ...input,
    id: `cal-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };

  inMemoryEvents.push(newEvent);

  await recordAudit({
    action: "EVENT_CREATED",
    entityType: "EVENT",
    entityId: newEvent.id,
    metadata: { title: newEvent.title, eventType: newEvent.eventType, eventDate: newEvent.eventDate },
  });

  return newEvent;
}

export async function updateCalendarEventStatus(
  id: string,
  status: CalendarEventEntity["status"]
): Promise<CalendarEventEntity | null> {
  const ev = inMemoryEvents.find((e) => e.id === id);
  if (!ev) return null;

  ev.status = status;

  await recordAudit({
    action: "EVENT_STATUS_UPDATED",
    entityType: "EVENT",
    entityId: id,
    metadata: { status },
  });

  return ev;
}
