"use client";

import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import { SubmissionSuccessDialog } from "@/components/public/submission-success-dialog";
import { buildInternshipWhatsAppMessage, buildWhatsAppUrl, formatSubmissionTimeIST } from "@/lib/whatsapp";
import { COMPANY_PUBLIC_EMAIL } from "@/lib/company-contact";

const APPROVED_TRACKS = [
  "Full Stack Web Development",
  "Meta Ads Management",
  "AI Automation",
] as const;

type SavedApplication = { applicationCode: string; roleApplied: string; fullName: string; createdAt: string };

export function InternshipApplicationForm({
  whatsappNumber,
  selectedTrack: selectedTrackProp,
  onSelectedTrackChange,
}: {
  whatsappNumber: string;
  selectedTrack?: string;
  onSelectedTrackChange?: (track: string) => void;
}) {
  const [internalSelectedTrack, setInternalSelectedTrack] = useState("");
  const selectedTrack = selectedTrackProp ?? internalSelectedTrack;
  const updateSelectedTrack = (track: string) => {
    setInternalSelectedTrack(track);
    onSelectedTrackChange?.(track);
  };
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<SavedApplication | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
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
    const required = ["fullName", "roleApplied", "phone", "email", "college"];
    const errors = required.map((name) => [name, fieldError(form, name)] as const).filter(([, message]) => message);
    const file = resumeFile;
    if (errors.length || !file || !selectedTrack || !(form.elements.namedItem("consent") as HTMLInputElement | null)?.checked) {
      setFieldErrors(Object.fromEntries(errors.map(([name, message]) => [name, message || ""])));
      setError(
        errors[0]?.[1] ||
          (!file
            ? "Please attach your resume as a PDF file."
            : !selectedTrack
              ? "Choose an internship track to continue."
              : "Please consent to application data processing.")
      );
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
      const result = (await response.json()) as {
        success?: boolean;
        applicationCode?: string;
        roleApplied?: string;
        fullName?: string;
        createdAt?: string;
        error?: string;
      };
      if (!response.ok || !result.success || !result.applicationCode || !result.createdAt) {
        throw new Error(result.error || "Application submission failed.");
      }
      setSaved({
        applicationCode: result.applicationCode,
        roleApplied: result.roleApplied || selectedTrack,
        fullName: result.fullName || String(data.get("fullName")),
        createdAt: result.createdAt,
      });
      setDialogOpen(true);
      submissionId.current = crypto.randomUUID();
      setResumeFile(null);
      form.reset();
      updateSelectedTrack("");
      setFieldErrors({});
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit application.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const whatsappUrl = saved
    ? buildWhatsAppUrl(
        buildInternshipWhatsAppMessage({
          name: saved.fullName,
          track: saved.roleApplied,
          reference: saved.applicationCode,
          submittedAt: formatSubmissionTimeIST(saved.createdAt),
        }),
        whatsappNumber
      )
    : undefined;

  return (
    <>
      {saved ? (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm">
            <CheckCircle2 size={16} className="text-emerald-600" />
            Application Received
          </div>
          <p>
            Your internship application and PDF resume have been securely uploaded and saved for review. Questions can be sent to{" "}
            <a className="font-semibold underline" href={`mailto:${COMPANY_PUBLIC_EMAIL}`}>
              {COMPANY_PUBLIC_EMAIL}
            </a>.
          </p>
          <button
            type="button"
            onClick={() => {
              setSaved(null);
              setDialogOpen(false);
            }}
            className="text-emerald-700 font-semibold underline"
          >
            Submit another application
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} onBlur={markTouched} className="career-application-form public-form" noValidate>
          {error && (
            <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Full name" name="fullName" required error={fieldErrors.fullName}>
              <input
                type="text"
                name="fullName"
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
                placeholder="Full Name *"
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined}
                className={inputClass}
              />
            </Field>
            <Field label="Preferred internship track" name="roleApplied" required error={fieldErrors.roleApplied}>
              <select
                name="roleApplied"
                required
                value={selectedTrack}
                onChange={(event) => {
                  updateSelectedTrack(event.target.value);
                  setFieldErrors((previous) => ({ ...previous, roleApplied: "" }));
                }}
                aria-invalid={Boolean(fieldErrors.roleApplied)}
                aria-describedby={fieldErrors.roleApplied ? "roleApplied-error" : undefined}
                className={inputClass}
              >
                <option value="">Select a track *</option>
                {APPROVED_TRACKS.map((track) => (
                  <option key={track} value={track}>
                    {track}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Phone number" name="phone" required error={fieldErrors.phone}>
              <input
                type="tel"
                name="phone"
                autoComplete="tel"
                required
                pattern="[+]?[0-9\s]{7,24}"
                placeholder="Phone *"
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
                className={inputClass}
              />
            </Field>
            <Field label="Email address" name="email" required error={fieldErrors.email}>
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="Email *"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "email-error" : undefined}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="College or institution" name="college" required error={fieldErrors.college}>
              <input
                type="text"
                name="college"
                autoComplete="organization"
                required
                minLength={2}
                maxLength={160}
                placeholder="College / University *"
                aria-invalid={Boolean(fieldErrors.college)}
                aria-describedby={fieldErrors.college ? "college-error" : undefined}
                className={inputClass}
              />
            </Field>
            <Field label="Portfolio or GitHub link" name="portfolioUrl">
              <input
                type="url"
                name="portfolioUrl"
                maxLength={500}
                placeholder="Portfolio / GitHub URL"
                className={inputClass}
              />
            </Field>
          </div>
          <div>
            <label htmlFor="internship-resume-input" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Resume (PDF only, max 10 MB) <span className="text-rose-600">*</span>
            </label>
            <input
              id="internship-resume-input"
              type="file"
              name="resume"
              required
              accept="application/pdf,.pdf"
              onChange={(event) => {
                setResumeFile(event.target.files?.[0] || null);
                setError(null);
              }}
              className="career-resume-input"
            />
            {resumeFile && (
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600">
                <FileText size={12} aria-hidden="true" />
                <span className="truncate">{resumeFile.name}</span>
                <span className="shrink-0 text-slate-500">({(resumeFile.size / 1024 / 1024).toFixed(2)} MB)</span>
              </p>
            )}
          </div>
          <label className="flex items-start gap-2 text-[11px] text-slate-600">
            <input type="checkbox" name="consent" required className="mt-0.5 shrink-0" />
            <span>
              I consent to Cenexa Systems processing my application details and resume for internship recruitment. See our{" "}
              <a href="/privacy" className="font-semibold text-blue-700 underline-offset-2 hover:underline">
                Privacy Policy
              </a>.
            </span>
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="career-submit-button disabled:opacity-50"
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            {submitting ? "Uploading & Submitting..." : "Submit application"}
          </button>
        </form>
      )}

      <SubmissionSuccessDialog
        open={Boolean(saved) && dialogOpen}
        title="Application submitted successfully!"
        description="Thank you for your interest in joining Cenexa Systems. Our team has received your application and will review your profile and resume."
        reference={saved?.applicationCode || ""}
        detail={saved?.roleApplied}
        whatsappUrl={whatsappUrl}
        onClose={() => setDialogOpen(false)}
      />
    </>
  );
}

const inputClass =
  "h-11 w-full min-w-0 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#175cff] focus:ring-2 focus:ring-[#175cff]/15";

function Field({
  label,
  name,
  required,
  error,
  children,
}: {
  label: string;
  name: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-slate-700">
        {label}
        {required && <span className="text-rose-600"> *</span>}
      </span>
      {children}
      {error && (
        <span id={`${name}-error`} className="mt-0.5 block text-[10px] font-medium text-rose-600" aria-live="polite">
          {error}
        </span>
      )}
    </label>
  );
}
