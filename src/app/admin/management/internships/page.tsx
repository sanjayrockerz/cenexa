"use client";

import { useEffect, useState } from "react";
import { AdminModulePage } from "@/components/admin/admin-module-page";
import {
  getInternshipApplications,
  createInternshipApplication,
  updateInternshipApplicationStatus,
  updateInternshipResume,
  type InternshipApplicationEntity,
  type InternshipStatus,
} from "@/lib/data/internships";
import { CheckCircle2, UserCheck, X, FileText, Star, Loader2, AlertCircle, Upload, Download } from "lucide-react";

export default function InternshipsPage() {
  const [applicants, setApplicants] = useState<InternshipApplicationEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<string>("ALL");
  const [selectedApplicant, setSelectedApplicant] = useState<InternshipApplicationEntity | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Add Applicant Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [roleApplied, setRoleApplied] = useState("");
  const [college, setCollege] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);

  const uploadResumeFile = async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/internships/resume", {
      method: "POST",
      body: fd,
    });
    const json = (await res.json()) as { path?: string; error?: string };
    if (!res.ok || !json.path) {
      throw new Error(json.error || "Failed to upload resume PDF.");
    }
    return json.path;
  };

  const handleDownloadResume = async (resumePath: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/internships/resume?path=${encodeURIComponent(resumePath)}`);
      const json = (await res.json()) as { signedUrl?: string; error?: string };
      if (!res.ok || !json.signedUrl) {
        throw new Error(json.error || "Failed to fetch signed resume URL.");
      }
      window.open(json.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open resume.");
    }
  };

  const handleReplaceDrawerResume = async (applicantId: string, file: File) => {
    setUploadingResume(true);
    setError(null);
    try {
      const path = await uploadResumeFile(file);
      const updated = await updateInternshipResume(applicantId, path);
      if (updated) {
        setApplicants((prev) => prev.map((a) => (a.id === applicantId ? updated : a)));
        setSelectedApplicant(updated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to attach resume.");
    } finally {
      setUploadingResume(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getInternshipApplications();
      setApplicants(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load internship applications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStatusChange = async (id: string, newStatus: InternshipStatus) => {
    setSavingId(id);
    setError(null);
    try {
      const updated = await updateInternshipApplicationStatus(id, newStatus);
      if (updated) {
        setApplicants((prev) => prev.map((a) => (a.id === id ? updated : a)));
        if (selectedApplicant?.id === id) {
          setSelectedApplicant(updated);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update applicant status.");
    } finally {
      setSavingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      let resumePath: string | undefined;
      if (resumeFile) {
        resumePath = await uploadResumeFile(resumeFile);
      }
      await createInternshipApplication({
        fullName,
        roleApplied,
        college,
        phone,
        email,
        portfolioUrl,
        resumePath,
        notes,
      });
      setIsAddOpen(false);
      setFullName("");
      setRoleApplied("");
      setCollege("");
      setPhone("");
      setEmail("");
      setPortfolioUrl("");
      setResumeFile(null);
      setNotes("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add applicant.");
    } finally {
      setSubmitting(false);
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
      title="Internship &amp; job applications"
      description="Screen student &amp; graduate applications, schedule technical interviews, and manage selection stages."
      badge="MANAGEMENT / RECRUITMENT"
      primaryActionLabel="Add Applicant"
      onPrimaryAction={() => setIsAddOpen(true)}
      stats={[
        { label: "Total Applicants", value: String(applicants.length), change: "Supabase Live" },
        { label: "Shortlisted", value: String(shortlistedCount), change: "Ready for call" },
        { label: "In Interview", value: String(interviewCount), change: "Active technical screening" },
        { label: "Selected", value: String(selectedCount), change: "Onboarded or Offered" },
      ]}
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Stage Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {["ALL", "NEW", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter(st)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                stageFilter === st
                  ? "bg-[#124BFF] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Applicants Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-2xs">
          {loading ? (
            <div className="p-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <Loader2 size={16} className="animate-spin text-[#124BFF]" />
              <span>Loading applicants from Supabase...</span>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase">
                  <th className="py-3 px-4">Candidate</th>
                  <th className="py-3 px-4">Role &amp; College</th>
                  <th className="py-3 px-4">Applied Date</th>
                  <th className="py-3 px-4">Portfolio</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredApplicants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No internship or job applicants recorded in this stage yet.
                    </td>
                  </tr>
                ) : (
                  filteredApplicants.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#0B1F40]">{a.fullName}</p>
                        <p className="text-[11px] text-slate-400">{a.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-800">{a.roleApplied}</p>
                        <p className="text-[11px] text-slate-500">{a.college || "Direct Applicant"}</p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 font-mono">{a.appliedDate}</td>
                      <td className="py-3.5 px-4 text-slate-600">{a.portfolioUrl || "—"}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                            a.status === "SELECTED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : a.status === "INTERVIEW"
                              ? "bg-blue-50 text-[#124BFF] border border-blue-200"
                              : a.status === "SHORTLISTED"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : a.status === "REJECTED"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setSelectedApplicant(a)}
                          className="text-slate-600 font-bold hover:text-[#124BFF] cursor-pointer"
                        >
                          Details
                        </button>
                        {a.status !== "SELECTED" && (
                          <button
                            type="button"
                            disabled={savingId === a.id}
                            onClick={() => handleStatusChange(a.id, "SELECTED")}
                            className="text-emerald-600 font-bold hover:underline cursor-pointer disabled:opacity-50"
                          >
                            Select
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add Applicant Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#0B1F40]">Add Applicant</h3>
              <button type="button" onClick={() => setIsAddOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                required
                placeholder="Role Applied * (e.g. Full Stack Intern)"
                value={roleApplied}
                onChange={(e) => setRoleApplied(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                placeholder="College / University"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Phone *"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
                <input
                  type="email"
                  required
                  placeholder="Email *"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200"
                />
              </div>
              <input
                type="text"
                placeholder="Portfolio / GitHub URL"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200"
              />
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Resume PDF (Private Storage, max 10 MB)
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                  className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-semibold file:text-slate-700"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Evaluation notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#124BFF] text-white font-bold disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Applicant"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Applicant Details Drawer */}
      {selectedApplicant && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setSelectedApplicant(null)} />
          <div className="relative w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 z-50 flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div>
                <h3 className="text-base font-bold text-[#0B1F40]">{selectedApplicant.fullName}</h3>
                <p className="text-xs text-slate-500">
                  {selectedApplicant.roleApplied} • {selectedApplicant.college || "Direct"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApplicant(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-5 flex-1 overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <span className="text-slate-400 block text-[11px]">Phone</span>
                  <span className="font-semibold text-slate-800">{selectedApplicant.phone}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Email</span>
                  <span className="font-semibold text-slate-800">{selectedApplicant.email}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Portfolio</span>
                  <span className="font-semibold text-[#124BFF]">{selectedApplicant.portfolioUrl || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Score Rating</span>
                  <span className="font-bold text-amber-600 flex items-center gap-1">
                    <Star size={12} className="fill-amber-400 text-amber-400" /> {selectedApplicant.rating} / 5.0
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-700 flex items-center gap-1.5">
                  <FileText size={14} className="text-[#124BFF]" /> Private Resume (PDF)
                </h4>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                  {selectedApplicant.resumePath ? (
                    <button
                      type="button"
                      onClick={() => handleDownloadResume(selectedApplicant.resumePath!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#124BFF] text-white font-semibold text-xs hover:bg-blue-700"
                    >
                      <Download size={13} /> View / Download Resume
                    </button>
                  ) : (
                    <span className="text-slate-400 italic">No resume uploaded yet.</span>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer">
                    <Upload size={13} />
                    {uploadingResume ? "Uploading..." : selectedApplicant.resumePath ? "Replace PDF" : "Upload PDF"}
                    <input
                      type="file"
                      accept="application/pdf"
                      disabled={uploadingResume}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleReplaceDrawerResume(selectedApplicant.id, f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-700 flex items-center gap-1.5">
                  <FileText size={14} className="text-[#124BFF]" /> Administrative Evaluation Notes
                </h4>
                <p className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-slate-600 leading-relaxed">
                  {selectedApplicant.notes || "No screening notes added yet."}
                </p>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-100">
                <h4 className="font-bold text-slate-700">Pipeline Stage Actions</h4>
                <div className="grid grid-cols-2 gap-2">
                  {(["SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"] as InternshipStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={savingId === selectedApplicant.id}
                      onClick={() => handleStatusChange(selectedApplicant.id, st)}
                      className={`py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer disabled:opacity-50 ${
                        selectedApplicant.status === st
                          ? "bg-[#124BFF] text-white border-[#124BFF]"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {st === "SELECTED" && <CheckCircle2 size={13} />}
                      {st === "INTERVIEW" && <UserCheck size={13} />}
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
