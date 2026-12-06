"use client";

import { useState, useEffect } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { CalendarEventEntity, CustomerEntity } from "@/types/admin";
import {
  getCalendarEvents,
  createCalendarEvent,
  updateCalendarEventStatus,
  rescheduleCalendarEvent,
} from "@/lib/data/calendar";
import { getCustomers } from "@/lib/data/customers";
import { NumericInput } from "@/components/ui/numeric-input";
import {
  Clock,
  Video,
  Camera,
  FileCheck,
  Calendar as CalendarIcon,
  CalendarClock,
  Plus,
  X,
  MapPin,
} from "lucide-react";

export default function CalendarPage() {
  const [events, setEvents] = useState<CalendarEventEntity[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState<CalendarEventEntity["eventType"]>("MEETING");
  const [formCustomerId, setFormCustomerId] = useState("");
  const [formCustomerName, setFormCustomerName] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formTime, setFormTime] = useState("11:00 AM");
  const [formDuration, setFormDuration] = useState(60);
  const [formWorker, setFormWorker] = useState("Kiran S.");
  const [formLocation, setFormLocation] = useState("");
  const [formNotes, setFormNotes] = useState("");

  // Reschedule Modal State
  const [rescheduleEvent, setRescheduleEvent] = useState<CalendarEventEntity | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleNotes, setRescheduleNotes] = useState("");
  const [rescheduling, setRescheduling] = useState(false);

  const openRescheduleModal = (ev: CalendarEventEntity) => {
    setRescheduleEvent(ev);
    setRescheduleDate(ev.eventDate);
    setRescheduleTime(ev.eventTime || "");
    setRescheduleNotes(ev.notes || "");
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleEvent || !rescheduleDate || rescheduling) return;
    setRescheduling(true);
    try {
      await rescheduleCalendarEvent(
        rescheduleEvent.id,
        rescheduleDate,
        rescheduleTime || undefined,
        rescheduleNotes || undefined
      );
      setRescheduleEvent(null);
      await loadData();
    } finally {
      setRescheduling(false);
    }
  };

  const loadData = async () => {
    const [evs, custs] = await Promise.all([getCalendarEvents(), getCustomers()]);
    setEvents(evs);
    setCustomers(custs.customers);
    const qCus =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("customerId")
        : null;
    if (qCus) {
      const found = custs.customers.find((c) => c.id === qCus);
      setFormCustomerId(qCus);
      if (found) setFormCustomerName(found.companyName);
      setIsModalOpen(true);
    } else if (custs.customers.length > 0 && !formCustomerId) {
      setFormCustomerId(custs.customers[0].id);
      setFormCustomerName(custs.customers[0].companyName);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle || !formDate) return;

    await createCalendarEvent({
      title: formTitle,
      eventType: formType,
      customerId: formCustomerId || undefined,
      customerName: formCustomerName || "Client Project",
      assignedWorkerName: formWorker,
      eventDate: formDate,
      eventTime: formTime,
      durationMinutes: formDuration,
      status: "PLANNED",
      locationOrLink: formLocation,
      notes: formNotes,
    });

    setIsModalOpen(false);
    setFormTitle("");
    setFormLocation("");
    setFormNotes("");
    loadData();
  };

  const handleStatusChange = async (id: string, status: CalendarEventEntity["status"]) => {
    await updateCalendarEventStatus(id, status);
    loadData();
  };

  // Helper for 2-days before indicator
  const isUpcomingSoon = (eventDate: string) => {
    const today = new Date().toISOString().split("T")[0];
    const diffDays = Math.ceil((new Date(eventDate).getTime() - new Date(today).getTime()) / 86400000);
    return diffDays >= 0 && diffDays <= 2;
  };

  const filteredEvents = events.filter((ev) => {
    const matchesType = typeFilter === "ALL" || ev.eventType === typeFilter;
    const matchesStatus = statusFilter === "ALL" || ev.status === statusFilter;
    return matchesType && matchesStatus;
  });

  const shootsCount = events.filter((e) => e.eventType === "SHOOT").length;
  const meetingsCount = events.filter((e) => e.eventType === "MEETING").length;
  const upcomingCount = events.filter((e) => isUpcomingSoon(e.eventDate) && e.status === "PLANNED").length;

  return (
    <AdminModulePage
      title="Client calendar &amp; shoots"
      description="Schedule client kickoff meetings, creative photography shoots, and project deliveries."
      badge="WORKSPACE / CALENDAR"
      stats={[
        { label: "Upcoming (≤ 2 Days)", value: String(upcomingCount), change: "Urgent alarms active" },
        { label: "Total Scheduled", value: String(events.length) },
        { label: "Creative Shoots", value: String(shootsCount) },
        { label: "Client Meetings", value: String(meetingsCount) },
      ]}
    >
      <div className="space-y-4">
        {/* Filter and Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 rounded-lg border border-slate-200 font-medium"
            >
              <option value="ALL">All Event Types</option>
              <option value="MEETING">Meetings</option>
              <option value="SHOOT">Shoots &amp; Photography</option>
              <option value="DELIVERY">Project Delivery</option>
              <option value="RENEWAL">Renewals</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 rounded-lg border border-slate-200 font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="PLANNED">Planned / Upcoming</option>
              <option value="DONE">Completed</option>
              <option value="RESCHEDULED">Rescheduled</option>
            </select>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors"
          >
            <Plus size={14} /> Schedule Event / Shoot
          </button>
        </div>

        {/* Events Schedule List */}
        <div className="space-y-3">
          {filteredEvents.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-200 space-y-3">
              <p className="text-slate-500 text-xs">No calendar events found matching filter criteria.</p>
              <div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#124BFF] hover:bg-blue-600 text-white font-bold text-xs shadow-sm"
                >
                  + Schedule First Meeting
                </button>
              </div>
            </div>
          ) : (
            filteredEvents.map((ev) => {
              const isUrgent = isUpcomingSoon(ev.eventDate) && ev.status === "PLANNED";

              return (
                <div
                  key={ev.id}
                  className={`p-4 rounded-xl border bg-white transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
                    isUrgent ? "border-amber-300 ring-1 ring-amber-200 bg-amber-50/20" : "border-slate-200/80 hover:border-[#124BFF]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        ev.eventType === "SHOOT"
                          ? "bg-purple-100 text-purple-700"
                          : ev.eventType === "MEETING"
                          ? "bg-blue-100 text-[#124BFF]"
                          : ev.eventType === "DELIVERY"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {ev.eventType === "MEETING" && <Video size={18} />}
                      {ev.eventType === "SHOOT" && <Camera size={18} />}
                      {ev.eventType === "DELIVERY" && <FileCheck size={18} />}
                      {ev.eventType === "RENEWAL" && <Clock size={18} />}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-xs text-[#0B1F40]">{ev.title}</h4>
                        {isUrgent && (
                          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                            Due in ≤ 2 Days
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500">
                        Client: <strong className="text-slate-800">{ev.customerName}</strong>
                        {ev.assignedWorkerName && (
                          <span className="ml-2 text-slate-400">
                            • Assigned: <span className="font-semibold text-slate-600">{ev.assignedWorkerName}</span>
                          </span>
                        )}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span className="font-semibold text-slate-700 flex items-center gap-1">
                          <CalendarIcon size={12} /> {ev.eventDate}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1 text-slate-600 font-mono">
                          <Clock size={12} /> {ev.eventTime} ({ev.durationMinutes}m)
                        </span>
                        {ev.locationOrLink && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1 text-blue-600 truncate max-w-xs">
                              <MapPin size={12} /> {ev.locationOrLink}
                            </span>
                          </>
                        )}
                      </div>

                      {ev.notes && (
                        <p className="text-[11px] text-slate-500 italic mt-1 bg-slate-50 p-1.5 rounded border border-slate-100">
                          &ldquo;{ev.notes}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        ev.status === "DONE"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : ev.status === "RESCHEDULED"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-blue-50 text-[#124BFF] border-blue-200"
                      }`}
                    >
                      {ev.status}
                    </span>

                    {ev.status !== "DONE" && (
                      <button
                        type="button"
                        onClick={() => openRescheduleModal(ev)}
                        className="px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <CalendarClock size={12} /> Reschedule
                      </button>
                    )}

                    {ev.status !== "DONE" ? (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ev.id, "DONE")}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs"
                      >
                        Mark Done
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ev.id, "PLANNED")}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-medium hover:bg-slate-50"
                      >
                        Re-open
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Schedule Event Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-[#0B1F40]">Schedule Client Event / Shoot</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Event Title *</label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Creative Shoot: Studio Creative Reels"
                  className="w-full h-9 rounded-lg border border-slate-200 px-3"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Event Type</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as CalendarEventEntity["eventType"])}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="MEETING">Client Meeting</option>
                    <option value="SHOOT">Photoshoot / Reels Shoot</option>
                    <option value="DELIVERY">Milestone Delivery</option>
                    <option value="RENEWAL">Domain / Hosting Renewal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Associated Client</label>
                  <select
                    value={formCustomerId}
                    onChange={(e) => {
                      setFormCustomerId(e.target.value);
                      const c = customers.find((cust) => cust.id === e.target.value);
                      if (c) setFormCustomerName(c.companyName);
                    }}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.code || c.customerCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Time</label>
                  <input
                    type="text"
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    placeholder="11:00 AM"
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Duration (mins)</label>
                  <NumericInput
                    min={15}
                    step={15}
                    value={formDuration}
                    integerOnly
                    onValueChange={setFormDuration}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-right"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Assigned Staff</label>
                  <select
                    value={formWorker}
                    onChange={(e) => setFormWorker(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5 bg-white"
                  >
                    <option value="Kiran S.">Kiran S. (Web Lead)</option>
                    <option value="Maya R.">Maya R. (Performance &amp; Media)</option>
                    <option value="Dev V.">Dev V. (Frontend Dev)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Location or Link</label>
                  <input
                    type="text"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="Meet URL or Studio Address"
                    className="w-full h-9 rounded-lg border border-slate-200 px-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Agenda &amp; Instructions</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Notes on shoot props, deliverable checklists, or client questions"
                  className="w-full rounded-lg border border-slate-200 p-2.5"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold shadow-2xs"
                >
                  Schedule Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Event Modal */}
      {rescheduleEvent && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-[#0B1F40]">Reschedule Event</h3>
              <button
                type="button"
                onClick={() => setRescheduleEvent(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRescheduleSubmit} className="space-y-3.5 text-xs">
              <p className="text-slate-600 font-semibold">{rescheduleEvent.title}</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">New Date *</label>
                  <input
                    type="date"
                    required
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 px-3 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">New Time</label>
                  <input
                    type="text"
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    placeholder="e.g. 03:30 PM"
                    className="w-full h-9 rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Reschedule Reason / Notes</label>
                <textarea
                  rows={2}
                  value={rescheduleNotes}
                  onChange={(e) => setRescheduleNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 p-2.5"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRescheduleEvent(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rescheduling}
                  className="px-5 py-2 rounded-lg bg-[#124BFF] hover:bg-blue-700 text-white font-bold shadow-2xs disabled:opacity-50"
                >
                  {rescheduling ? "Rescheduling..." : "Confirm Reschedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminModulePage>
  );
}
