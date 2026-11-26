"use client";

import { useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import { CheckCircle2, UserCheck, X, FileText, Star } from "lucide-react";

interface Applicant {
  id: string;
  name: string;
  role: string;
  college: string;
  phone: string;
  email: string;
  date: string;
  status: "NEW" | "SHORTLISTED" | "INTERVIEW" | "SELECTED" | "REJECTED";
  rating: string;
  portfolioUrl?: string;
  notes?: string;
}

const INITIAL_APPLICANTS: Applicant[] = [
  {
    id: "app-1",
    name: "Siddharth Rao",
    role: "Frontend Engineering Intern",
    college: "PES University",
    phone: "+91 98451 22334",
    email: "siddharth.rao@pes.edu",
    date: "2026-11-20",
    status: "INTERVIEW",
    rating: "4.8",
    portfolioUrl: "github.com/siddharth-rao",
    notes: "Strong proficiency in Next.js, TypeScript, and Tailwind CSS. Built full-stack clones.",
  },
  {
    id: "app-2",
    name: "Neha Kulkarni",
    role: "Content & Meta Ads Intern",
    college: "Christ University",
    phone: "+91 97420 55667",
    email: "neha.k@christuniversity.in",
    date: "2026-11-21",
    status: "SHORTLISTED",
    rating: "4.5",
    portfolioUrl: "behance.net/nehakulkarni",
    notes: "Experience running Reels editing workflows and copywriting for D2C brands.",
  },
  {
    id: "app-3",
    name: "Rahul Deshmukh",
    role: "Full Stack Developer Intern",
    college: "RVCE Bangalore",
    phone: "+91 99011 44556",
    email: "rahul.d@rvce.edu.in",
    date: "2026-11-18",
    status: "SELECTED",
    rating: "4.9",
    portfolioUrl: "rahuldeshmukh.dev",
    notes: "Demonstrated production PostgreSQL and Supabase RLS skills. Joining 1st Dec.",
  },
  {
    id: "app-4",
    name: "Aanya Verma",
    role: "UI/UX Design Intern",
    college: "NIFT Bangalore",
    phone: "+91 98112 33445",
    email: "aanya.v@nift.ac.in",
    date: "2026-11-22",
    status: "NEW",
    rating: "4.4",
    portfolioUrl: "figma.com/@aanya",
    notes: "Clean design portfolio focusing on SaaS dashboards and mobile apps.",
  },
];

export default function InternshipsPage() {
  const [applicants, setApplicants] = useState<Applicant[]>(INITIAL_APPLICANTS);
  const [stageFilter, setStageFilter] = useState<string>("ALL");
  const [selectedApplicant, setSelectedApplicant] = useState<Applicant | null>(null);

  const handleStatusChange = (id: string, newStatus: Applicant["status"]) => {
    setApplicants((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: newStatus } : a))
    );
    if (selectedApplicant && selectedApplicant.id === id) {
      setSelectedApplicant((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
  };

  const filteredApplicants = applicants.filter((a) => {
    if (stageFilter === "ALL") return true;
    return a.status === stageFilter;
  });

  const selectedCount = applicants.filter((a) => a.status === "SELECTED").length;
  const interviewCount = applicants.filter((a) => a.status === "INTERVIEW").length;
  const shortlistedCount = applicants.filter((a) => a.status === "SHORTLISTED").length;

  return (
    <AdminModulePage
      title="Internship applications pipeline"
      description="Review candidate applications, resume attachments, and interview scheduling workflows."
      badge="MANAGEMENT / INTERNSHIPS"
      stats={[
        { label: "Total Applications", value: String(applicants.length), change: "+6 this week" },
        { label: "Shortlisted", value: String(shortlistedCount) },
        { label: "Interviews Slated", value: String(interviewCount) },
        { label: "Selected", value: String(selectedCount) },
      ]}
    >
      <div className="space-y-4">
        {/* Filter Bar */}
        <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            {(["ALL", "NEW", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStageFilter(st)}
                className={`text-xs px-2.5 py-1 rounded-md font-semibold transition-all ${
                  stageFilter === st
                    ? "bg-white text-[#124BFF] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {st === "ALL" ? "All Stages" : st}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-400">
            Showing {filteredApplicants.length} applicants
          </span>
        </div>

        {/* Applicants Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Candidate</th>
                  <th className="py-2.5 px-3">Role Applied</th>
                  <th className="py-2.5 px-3">Institution</th>
                  <th className="py-2.5 px-3">Applied Date</th>
                  <th className="py-2.5 px-3">Evaluation</th>
                  <th className="py-2.5 px-3">Stage</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredApplicants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                      No applicants in this stage.
                    </td>
                  </tr>
                ) : (
                  filteredApplicants.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{a.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {a.phone} • {a.email}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700">{a.role}</td>
                      <td className="py-3 px-3 text-slate-500">{a.college}</td>
                      <td className="py-3 px-3 text-slate-400 font-mono">{a.date}</td>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        <span className="text-amber-500">★</span> {a.rating} / 5.0
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={a.status}
                          onChange={(e) =>
                            handleStatusChange(a.id, e.target.value as Applicant["status"])
                          }
                          className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${
                            a.status === "SELECTED"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : a.status === "INTERVIEW"
                              ? "bg-blue-50 text-[#124BFF] border-blue-200"
                              : a.status === "SHORTLISTED"
                              ? "bg-purple-50 text-purple-700 border-purple-200"
                              : a.status === "REJECTED"
                              ? "bg-red-50 text-red-700 border-red-200"
                              : "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          <option value="NEW">NEW</option>
                          <option value="SHORTLISTED">SHORTLISTED</option>
                          <option value="INTERVIEW">INTERVIEW</option>
                          <option value="SELECTED">SELECTED</option>
                          <option value="REJECTED">REJECTED</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedApplicant(a)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[10px] shadow-2xs"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Applicant Details Modal */}
      {selectedApplicant && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-base text-[#0B1F40]">{selectedApplicant.name}</h3>
                <p className="text-xs text-slate-500">{selectedApplicant.role}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApplicant(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl">
                <div>
                  <span className="text-slate-400 block text-[10px]">Institution</span>
                  <span className="font-semibold text-slate-800">{selectedApplicant.college}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Evaluation Rating</span>
                  <span className="font-bold text-slate-900">★ {selectedApplicant.rating} / 5.0</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Phone</span>
                  <span className="font-mono text-slate-800">{selectedApplicant.phone}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Email</span>
                  <span className="text-slate-800">{selectedApplicant.email}</span>
                </div>
              </div>

              {selectedApplicant.portfolioUrl && (
                <div>
                  <span className="text-slate-500 font-semibold block mb-1">Portfolio &amp; Work:</span>
                  <span className="font-mono text-blue-600 bg-blue-50 px-2 py-1 rounded inline-block">
                    {selectedApplicant.portfolioUrl}
                  </span>
                </div>
              )}

              {selectedApplicant.notes && (
                <div>
                  <span className="text-slate-500 font-semibold block mb-1">Interviewer Evaluation Notes:</span>
                  <p className="text-slate-600 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    &ldquo;{selectedApplicant.notes}&rdquo;
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Change Stage:</span>
                <div className="flex gap-1.5">
                  {(["SHORTLISTED", "INTERVIEW", "SELECTED"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusChange(selectedApplicant.id, st)}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                        selectedApplicant.status === st
                          ? "bg-[#124BFF] text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminModulePage>
  );
}
