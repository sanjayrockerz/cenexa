"use client";

import { useRef, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Code2, FileText, LoaderCircle, Megaphone, Upload, Workflow } from "lucide-react";
import { SubmissionSuccessDialog } from "@/components/public/submission-success-dialog";
import { buildInternshipWhatsAppMessage, buildWhatsAppUrl, formatSubmissionTimeIST } from "@/lib/whatsapp";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";

const TRACKS = [
  { name: "Full Stack Web Development", short: "Build user-facing websites and useful business software with modern web technologies.", icon: Code2 },
  { name: "Meta Ads Management", short: "Learn campaign planning, audience targeting, creative testing and lead generation.", icon: Megaphone },
  { name: "AI Automation", short: "Explore practical AI tools and workflow automation for everyday business processes.", icon: Workflow },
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
    if (name === "phone" && !/^\+?[\d\s().-]{7,24}$/.test(field.value.trim())) return "Enter a valid phone number.";
    if (name === "email" && !field.validity.valid) return "Enter a valid email address.";
    if (name === "college" && field.value.trim().length < 2) return "Enter your college or institution.";
    if (!field.validity.valid) return field.validationMessage || "Check this value.";
    return null;
  };

  const markTouched = (event: React.FocusEvent<HTMLFormElement>) => {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      if (!target.name || target.name === "portfolioUrl" || target.name === "consent" || target.name === "resume") return;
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
      <section id="internship-opportunities" className="scroll-mt-24 bg-[#f7f9fd] px-5 py-9 sm:px-8 lg:px-12 lg:py-11" aria-labelledby="tracks-title">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#175cff]">Learn by building</p>
              <h2 id="tracks-title" className="mt-1.5 text-2xl font-bold tracking-tight text-[#0B1F40] sm:text-3xl">Find your internship track</h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-slate-600">Choose a path that matches what you want to learn. Each application is reviewed by our team.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {TRACKS.map(({ name, short, icon: Icon }) => {
              const isSelected = selectedTrack === name;
              return (
                <article
                  key={name}
                  className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition ${
                    isSelected ? "border-[#175cff] ring-1 ring-[#175cff]/25" : "border-slate-200 hover:border-blue-300"
                  }`}
                >
                  <div>
                    <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#edf4ff] text-[#175cff]">
                      <Icon size={20} aria-hidden="true" />
                    </div>
                    <h3 className="mt-3.5 text-base font-bold text-[#0B1F40]">{name}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-slate-600">{short}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTrack(name);
                      setFieldErrors((previous) => ({ ...previous, roleApplied: "" }));
                      document.getElementById("application-details")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#175cff] hover:text-[#0B1F40] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#175cff]"
                  >
                    Apply for this track <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="scroll-mt-24 px-5 py-9 sm:px-8 lg:px-12 lg:py-11" aria-labelledby="application-details">
        <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
          <div className="mb-5 border-b border-slate-100 pb-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#175cff]">Direct Internship Application</p>
            <h2 id="application-details" className="mt-1.5 text-xl font-bold tracking-tight text-[#0B1F40] sm:text-2xl">Application details</h2>
            <p className="mt-1 text-sm text-slate-600">Share your details and attach your PDF resume. Required fields are marked with an asterisk.</p>
          </div>

          {error && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} onBlur={markTouched} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2">
              <Field label="Full name" name="fullName" required error={fieldErrors.fullName}>
                <input name="fullName" autoComplete="name" required minLength={2} maxLength={120} placeholder="Your full name" aria-invalid={Boolean(fieldErrors.fullName)} aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined} className={inputClass} />
              </Field>
              <Field label="Email address" name="email" required error={fieldErrors.email}>
                <input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "email-error" : undefined} className={inputClass} />
              </Field>
              <Field label="Phone number" name="phone" required error={fieldErrors.phone}>
                <input name="phone" type="tel" autoComplete="tel" required pattern="[+]?[0-9\s]{7,24}" placeholder="+91 98765 43210" aria-invalid={Boolean(fieldErrors.phone)} aria-describedby={fieldErrors.phone ? "phone-error" : undefined} className={inputClass} />
              </Field>
              <Field label="College or institution" name="college" required error={fieldErrors.college}>
                <input name="college" autoComplete="organization" required minLength={2} maxLength={160} placeholder="College or institution" aria-invalid={Boolean(fieldErrors.college)} aria-describedby={fieldErrors.college ? "college-error" : undefined} className={inputClass} />
              </Field>
              <Field label="Preferred internship track" name="roleApplied" required error={fieldErrors.roleApplied}>
                <select
                  name="roleApplied"
                  required
                  value={selectedTrack}
                  onChange={(event) => {
                    setSelectedTrack(event.target.value);
                    setFieldErrors((previous) => ({ ...previous, roleApplied: "" }));
                  }}
                  aria-invalid={Boolean(fieldErrors.roleApplied)}
                  aria-describedby={fieldErrors.roleApplied ? "roleApplied-error" : undefined}
                  className={inputClass}
                >
                  <option value="">Select a track</option>
                  {TRACKS.map((track) => (
                    <option key={track.name} value={track.name}>{track.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Portfolio or GitHub link" name="portfolioUrl" optional>
                <input name="portfolioUrl" maxLength={500} type="url" placeholder="https://github.com/your-profile" className={inputClass} />
              </Field>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#0B1F40]">
                Resume (PDF only, max 10 MB) <span className="text-rose-600">*</span>
              </span>
              <label className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-300 bg-slate-50/70 px-3 py-2.5 transition hover:border-[#175cff] hover:bg-[#f7f9fd] focus-within:border-[#175cff] focus-within:ring-2 focus-within:ring-[#175cff]/15">
                <span className="flex min-w-0 items-center gap-2.5 text-sm text-slate-700">
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0B1F40]">
                    <Upload size={13} className="text-[#175cff]" aria-hidden="true" />
                    Choose PDF
                  </span>
                  <span className="truncate text-xs text-slate-600">
                    {resumeFile ? resumeFile.name : "No file selected"}
                  </span>
                </span>
                {resumeFile && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-500">
                    <FileText size={13} aria-hidden="true" />
                    {(resumeFile.size / 1024 / 1024).toFixed(2)} MB
                  </span>
                )}
                <input
                  type="file"
                  name="resume"
                  accept="application/pdf,.pdf"
                  required
                  className="sr-only"
                  onChange={(event) => {
                    setResumeFile(event.target.files?.[0] || null);
                    setError(null);
                  }}
                />
              </label>
            </div>

            <label className="flex items-start gap-2.5 text-xs leading-5 text-slate-600">
              <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#175cff] focus:ring-[#175cff]" />
              <span>
                I consent to Cenexa Systems reviewing my application and resume for internship recruitment. See our{" "}
                <a href="/privacy" className="font-semibold text-[#175cff] underline-offset-4 hover:underline">Privacy Policy</a>.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#175cff] px-5 text-sm font-semibold text-white transition hover:bg-[#1047d6] disabled:cursor-wait disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#175cff]"
            >
              {submitting ? <><LoaderCircle size={17} className="animate-spin" />Submitting application…</> : <><CheckCircle2 size={17} />Submit application</>}
            </button>
          </form>

          <p className="mt-4 border-t border-slate-100 pt-3.5 text-xs text-slate-500">
            Career enquiries can be sent to{" "}
            <a className="font-semibold text-[#175cff] hover:underline" href={`mailto:${COMPANY_PUBLIC_EMAIL}`}>
              {COMPANY_PUBLIC_EMAIL}
            </a>.
          </p>
        </div>
      </section>

      <SubmissionSuccessDialog
        open={Boolean(saved)}
        title="Application submitted successfully!"
        description="Thank you for your interest in joining Cenexa Systems. Our team has received your application and will review your profile and resume."
        reference={saved?.applicationCode || ""}
        detail={saved?.roleApplied}
        whatsappUrl={whatsappUrl}
        onClose={() => setSaved(null)}
      />
    </>
  );
}

const inputClass = "h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#175cff] focus:ring-2 focus:ring-[#175cff]/15";

function Field({
  label,
  name,
  required,
  optional,
  error,
  className = "",
  children,
}: {
  label: string;
  name: string;
  required?: boolean;
  optional?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={className}>
      <span className="mb-1.5 block text-xs font-semibold text-[#0B1F40]">
        {label}
        {required && <span className="text-rose-600"> *</span>}
        {optional && <span className="font-normal text-slate-500"> (optional)</span>}
      </span>
      {children}
      {error && (
        <span id={`${name}-error`} className="mt-1 block text-[11px] font-medium text-rose-600" aria-live="polite">
          {error}
        </span>
      )}
    </label>
  );
}
