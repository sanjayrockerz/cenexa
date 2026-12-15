"use client";

import { useRef, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Code2, FileText, LoaderCircle, Megaphone, UploadCloud, Workflow } from "lucide-react";
import { SubmissionSuccessDialog } from "@/components/public/submission-success-dialog";
import { buildInternshipWhatsAppMessage, buildWhatsAppUrl, formatSubmissionTimeIST } from "@/lib/whatsapp";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";

const TRACKS = [
  { name: "Full Stack Web Development", short: "Build user-facing websites and useful business software with modern web technologies.", icon: Code2, color: "blue" },
  { name: "Meta Ads Management", short: "Learn campaign planning, audience targeting, creative testing and lead generation.", icon: Megaphone, color: "green" },
  { name: "AI Automation", short: "Explore practical AI tools and workflow automation for everyday business processes.", icon: Workflow, color: "violet" },
] as const;

type SavedApplication = { applicationCode: string; roleApplied: string; fullName: string; createdAt: string };

export function InternshipApplicationForm({ whatsappNumber }: { whatsappNumber: string }) {
  const [selectedTrack, setSelectedTrack] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<SavedApplication | null>(null);
  const submissionId = useRef<string>("");
  const submittingRef = useRef(false);

  const fieldError = (form: HTMLFormElement, name: string): string | null => {
    const field = form.elements.namedItem(name);
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) return null;
    if (name === "resume" && !resumeFile) return "Please attach your resume as a PDF.";
    if (!field.value.trim()) return "This field is required.";
    if (!field.validity.valid) return field.validationMessage || "Check this value.";
    if (name === "phone" && !/^\+?[\d\s().-]{7,24}$/.test(field.value.trim())) return "Enter a valid phone number.";
    if (name === "email" && !field.validity.valid) return "Enter a valid email address.";
    if (name === "college" && field.value.trim().length < 2) return "Enter your college or institution.";
    return null;
  };

  const markTouched = (event: React.FocusEvent<HTMLFormElement>) => {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      const message = fieldError(event.currentTarget, target.name);
      setFieldErrors((previous) => ({ ...previous, [target.name]: message || "" }));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const required = ["fullName", "email", "phone", "college", "roleApplied"];
    const errors = required.map((name) => [name, fieldError(form, name)] as const).filter(([, message]) => message);
    const file = resumeFile;
    if (errors.length || !file || !selectedTrack || !(form.elements.namedItem("consent") as HTMLInputElement | null)?.checked) {
      setFieldErrors(Object.fromEntries(errors.map(([name, message]) => [name, message || ""])));
      setError(errors[0]?.[1] || (!file ? "Choose a PDF resume to continue." : !selectedTrack ? "Choose an internship track to continue." : "Please consent to the review of your application."));
      return;
    }
    if (file.type !== "application/pdf" || file.size > 10 * 1024 * 1024 || file.size === 0) {
      setError("Upload a non-empty PDF resume up to 10 MB.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    if (!submissionId.current) submissionId.current = crypto.randomUUID();
    data.set("roleApplied", selectedTrack);
    data.set("submissionId", submissionId.current);
    data.set("consent", "true");
    data.set("resume", file);

    try {
      const response = await fetch("/api/public/internships", { method: "POST", body: data });
      const result = await response.json() as { success?: boolean; applicationCode?: string; roleApplied?: string; fullName?: string; createdAt?: string; error?: string };
      if (!response.ok || !result.success || !result.applicationCode || !result.createdAt) {
        throw new Error(result.error || "We could not save your application. Please try again.");
      }
      setSaved({ applicationCode: result.applicationCode, roleApplied: result.roleApplied || selectedTrack, fullName: result.fullName || String(data.get("fullName")), createdAt: result.createdAt });
      submissionId.current = crypto.randomUUID();
      setResumeFile(null);
      form.reset();
      setSelectedTrack("");
      setFieldErrors({});
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit your application. Please try again.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const whatsappUrl = saved ? buildWhatsAppUrl(buildInternshipWhatsAppMessage({
    name: saved.fullName,
    track: saved.roleApplied,
    reference: saved.applicationCode,
    submittedAt: formatSubmissionTimeIST(saved.createdAt),
  }), whatsappNumber) : undefined;

  return (
    <>
      <section id="internship-opportunities" className="scroll-mt-24 bg-[#f7f9fd] px-5 py-12 sm:px-8 lg:px-12 lg:py-16" aria-labelledby="tracks-title">
        <div className="mx-auto max-w-6xl">
          <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Learn by building</p><h2 id="tracks-title" className="mt-2 text-2xl font-bold tracking-tight text-[#0B1F40] sm:text-3xl">Find your internship track</h2></div>
            <p className="max-w-md text-sm leading-6 text-slate-600">Choose a path that matches what you want to learn. Each application is reviewed by our team.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {TRACKS.map(({ name, short, icon: Icon, color }) => <article key={name} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className={`grid h-11 w-11 place-items-center rounded-xl ${color === "blue" ? "bg-blue-50 text-blue-700" : color === "green" ? "bg-emerald-50 text-emerald-700" : "bg-violet-50 text-violet-700"}`}><Icon size={21} aria-hidden="true" /></div>
              <h3 className="mt-4 font-bold text-[#0B1F40]">{name}</h3><p className="mt-2 min-h-[3rem] text-sm leading-6 text-slate-600">{short}</p>
              <button type="button" onClick={() => { setSelectedTrack(name); document.getElementById("application-details")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900 focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">Apply for this track <ArrowRight size={16} aria-hidden="true" /></button>
            </article>)}
          </div>
        </div>
      </section>

      <section className="scroll-mt-24 px-5 py-12 sm:px-8 lg:px-12 lg:py-16" aria-labelledby="application-details">
        <div className="mx-auto max-w-5xl rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 lg:p-10">
          <div className="mb-6"><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Your next step</p><h2 id="application-details" className="mt-2 text-2xl font-bold tracking-tight text-[#0B1F40] sm:text-3xl">Application details</h2><p className="mt-2 text-sm text-slate-600">Share a few details and attach your resume. Required fields are marked with an asterisk.</p></div>
          {error && <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle size={17} className="mt-0.5 shrink-0" />{error}</div>}
          <form onSubmit={handleSubmit} onBlur={markTouched} className="space-y-5" noValidate>
            <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <Field label="Full name" name="fullName" required error={fieldErrors.fullName}><input name="fullName" autoComplete="name" required minLength={2} maxLength={120} placeholder="Your full name" className={inputClass} /></Field>
              <Field label="Email address" name="email" required error={fieldErrors.email}><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" className={inputClass} /></Field>
              <Field label="Phone number" name="phone" required error={fieldErrors.phone}><input name="phone" type="tel" autoComplete="tel" required pattern="[+]?[0-9\s]{7,24}" placeholder="+91 98765 43210" className={inputClass} /></Field>
              <Field label="College or institution" name="college" required error={fieldErrors.college}><input name="college" autoComplete="organization" required minLength={2} maxLength={160} placeholder="College or institution" className={inputClass} /></Field>
              <Field label="Preferred internship track" name="roleApplied" required error={fieldErrors.roleApplied} className="sm:col-span-2">
                <select name="roleApplied" required value={selectedTrack} onChange={(event) => setSelectedTrack(event.target.value)} className={inputClass}>
                  <option value="">Select a track</option>{TRACKS.map((track) => <option key={track.name} value={track.name}>{track.name}</option>)}
                </select>
              </Field>
              <label className="sm:col-span-2"><span className="mb-1.5 block text-sm font-semibold text-slate-700">Portfolio or GitHub link <span className="font-normal text-slate-500">(optional)</span></span><input name="portfolioUrl" maxLength={500} type="url" placeholder="https://github.com/your-profile" className={inputClass} /></label>
            </div>
            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-700">Resume <span className="text-rose-600">*</span></span>
              <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-blue-200 bg-blue-50/60 px-4 py-5 text-center transition hover:border-blue-400 hover:bg-blue-50 focus-within:ring-2 focus-within:ring-blue-600/30">
                <UploadCloud size={24} className="text-blue-700" aria-hidden="true" /><span className="mt-2 text-sm font-semibold text-slate-800">{resumeFile?.name || "Choose your PDF resume"}</span><span className="mt-1 text-xs text-slate-500">PDF only, up to 10 MB</span>
                <input type="file" name="resume" accept="application/pdf,.pdf" required className="sr-only" onChange={(event) => { setResumeFile(event.target.files?.[0] || null); setError(null); }} />
              </label>
              {resumeFile && <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600"><FileText size={14} />{(resumeFile.size / 1024 / 1024).toFixed(2)} MB</p>}
            </div>
            <label className="flex items-start gap-3 text-sm leading-6 text-slate-600"><input type="checkbox" name="consent" required className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600" /><span>I consent to Cenexa Systems reviewing my application and resume for internship recruitment. See our <a href="/privacy" className="font-semibold text-blue-700 underline-offset-4 hover:underline">Privacy Policy</a>.</span></label>
            <button type="submit" disabled={submitting} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#175cff] px-5 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">{submitting ? <><LoaderCircle size={18} className="animate-spin" />Submitting application…</> : <><CheckCircle2 size={18} />Submit application</>}</button>
          </form>
          <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-500">Career enquiries can be sent to <a className="font-semibold text-blue-700 hover:underline" href={`mailto:${COMPANY_PUBLIC_EMAIL}`}>{COMPANY_PUBLIC_EMAIL}</a>.</p>
        </div>
      </section>

      <SubmissionSuccessDialog open={Boolean(saved)} title="Application submitted successfully!" description="Thank you for your interest in joining Cenexa Systems. Our team has received your application and will review your profile and resume." reference={saved?.applicationCode || ""} detail={saved?.roleApplied} whatsappUrl={whatsappUrl} onClose={() => setSaved(null)} />
    </>
  );
}

const inputClass = "h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15";

function Field({ label, name, required, error, className = "", children }: { label: string; name: string; required?: boolean; error?: string; className?: string; children: React.ReactNode }) {
  return <label className={className}><span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}{required && <span className="text-rose-600"> *</span>}</span>{children}{error && <span id={`${name}-error`} className="mt-1 block text-xs text-rose-700" aria-live="polite">{error}</span>}</label>;
}
