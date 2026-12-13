"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Upload } from "lucide-react";

export function InternshipApplicationForm() {
  const [fullName, setFullName] = useState("");
  const [roleApplied, setRoleApplied] = useState("");
  const [college, setCollege] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (!resumeFile) {
      setError("Please attach your resume as a PDF file.");
      return;
    }
    if (!college.trim() || !consent) { setError("Enter your college and consent to application data processing."); return; }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("fullName", fullName);
      fd.append("roleApplied", roleApplied);
      fd.append("college", college);
      fd.append("phone", phone);
      fd.append("email", email);
      fd.append("portfolioUrl", portfolioUrl);
      fd.append("resume", resumeFile);
      fd.append("consent", "true");

      const res = await fetch("/api/public/internships", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as { success?: boolean; applicationCode?: string; error?: string };
      if (!res.ok || !json.success || !json.applicationCode) {
        throw new Error(json.error || "Application submission failed.");
      }

      setSubmittedCode(json.applicationCode);
      setFullName("");
      setRoleApplied("");
      setCollege("");
      setPhone("");
      setEmail("");
      setPortfolioUrl("");
      setResumeFile(null);
      setConsent(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit application.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedCode) {
    return (
      <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2 text-xs">
        <div className="flex items-center gap-2 font-bold text-sm">
          <CheckCircle2 size={16} className="text-emerald-600" /> Application Received ({submittedCode})
        </div>
        <p>Your internship application and PDF resume have been securely uploaded and saved for review.</p>
        <button
          type="button"
          onClick={() => setSubmittedCode(null)}
          className="text-emerald-700 font-semibold underline"
        >
          Submit another application
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-xs pt-2 border-t border-slate-200/70">
      <div className="font-semibold text-slate-700 text-xs">Direct Internship Application</div>
      {error && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
          {error}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="text"
          required
          placeholder="Full Name *"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-900"
        />
        <input
          type="text"
          required
          placeholder="Role Applied * (e.g. Full Stack Intern)"
          value={roleApplied}
          onChange={(e) => setRoleApplied(e.target.value)}
          className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-900"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="text"
          required
          placeholder="Phone *"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-900"
        />
        <input
          type="email"
          required
          placeholder="Email *"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-900"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="text"
          placeholder="College / University *"
          required
          value={college}
          onChange={(e) => setCollege(e.target.value)}
          className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-900"
        />
        <input
          type="url"
          placeholder="Portfolio / GitHub URL"
          value={portfolioUrl}
          onChange={(e) => setPortfolioUrl(e.target.value)}
          className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-900"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
          Resume (PDF only, max 10 MB) *
        </label>
        <input
          type="file"
          required
          accept="application/pdf"
          onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
          className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-semibold file:text-slate-700"
        />
      </div>
      <label className="flex items-start gap-2 text-[11px] text-slate-600"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" /> I agree that Cenexa Systems may process my application details and resume for internship recruitment.</label>
      <button
        type="submit"
        disabled={submitting}
        className="cx-button cx-button--primary w-full justify-center disabled:opacity-50"
      >
        {submitting ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
        {submitting ? "Uploading & Submitting..." : "Submit Internship Application"}
      </button>
    </form>
  );
}
