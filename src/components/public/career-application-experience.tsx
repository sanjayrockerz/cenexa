"use client";

import { useRef, useState } from "react";
import { ArrowRight, CheckCircle2, GraduationCap, Mail, MessageCircle } from "lucide-react";
import { InternshipApplicationForm } from "@/components/public/internship-application-form";
import { INTERNSHIP_DOMAINS } from "@/lib/internship-domains";

export function CareerApplicationExperience({
  whatsappNumber,
  whatsappUrl,
  companyEmail,
  jobFormUrl,
}: {
  whatsappNumber: string;
  whatsappUrl: string;
  companyEmail: string;
  jobFormUrl: string | null;
}) {
  const [selectedTrack, setSelectedTrack] = useState("");
  const formRef = useRef<HTMLDivElement>(null);
  const domainSelectRef = useRef<HTMLSelectElement>(null);

  const scrollToForm = () => {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    formRef.current?.scrollIntoView({ behavior, block: "start" });
  };

  const chooseTrack = () => {
    if (!selectedTrack) return;
    scrollToForm();
    window.setTimeout(() => {
      formRef.current?.querySelector<HTMLButtonElement>("button[data-change-internship-domain]")?.focus({ preventScroll: true });
    }, 350);
  };

  const changeTrack = () => {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    document.getElementById("internship-opportunities")?.scrollIntoView({ behavior, block: "start" });
    window.setTimeout(() => domainSelectRef.current?.focus({ preventScroll: true }), 350);
  };

  return (
    <>
      <section id="internship-opportunities" className="career-tracks-section" aria-labelledby="career-tracks-title">
        <div className="career-tracks-inner">
          <div className="career-tracks-heading">
            <div className="career-track-icon"><GraduationCap aria-hidden="true" /></div>
            <div>
              <p className="career-eyebrow">Internship opportunities</p>
              <h2 id="career-tracks-title">Choose your internship domain</h2>
              <p>Select a Cenexa service area to start your application.</p>
            </div>
          </div>
          <div className="career-domain-picker">
            <label htmlFor="internship-domain-select">Internship domain</label>
            <div className="career-domain-picker__controls">
              <select
                ref={domainSelectRef}
                id="internship-domain-select"
                value={selectedTrack}
                onChange={(event) => setSelectedTrack(event.target.value)}
              >
                <option value="">Select a service area</option>
                {INTERNSHIP_DOMAINS.map((domain) => <option key={domain} value={domain}>{domain}</option>)}
              </select>
              <button type="button" onClick={chooseTrack} disabled={!selectedTrack}>
                Continue to application <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="career-application-section" aria-labelledby="career-information-title">
        <div className="career-application-layout">
          <aside className="career-information-column">
            <div className="career-information-card">
              <h2 id="career-information-title">Start your career with us</h2>
              <p className="career-information-intro">Work on real projects and develop practical industry skills.</p>
              <div className="career-information-divider" />
              <ul>
                <li><CheckCircle2 aria-hidden="true" />Hands-on experience</li>
                <li><CheckCircle2 aria-hidden="true" />Mentorship and guidance</li>
                <li><CheckCircle2 aria-hidden="true" />Practical learning</li>
              </ul>
              {jobFormUrl && (
                <a href={jobFormUrl} target="_blank" rel="noopener noreferrer" className="career-information-link">
                  Full-time openings and applications <ArrowRight size={16} aria-hidden="true" />
                </a>
              )}
            </div>

            <div id="career-enquiry" className="career-contact-card" tabIndex={-1}>
              <h2>Have a question?</h2>
              <a href={`mailto:${companyEmail}?subject=${encodeURIComponent("Career enquiry — Cenexa Systems")}`}>
                <Mail aria-hidden="true" /> <span>{companyEmail}</span>
              </a>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden="true" /> <span>Career enquiry</span>
              </a>
            </div>
          </aside>

          <div ref={formRef} id="career-application-form" className="career-form-card">
            <div className="career-form-heading">
              <p className="career-eyebrow">Internship application</p>
              <h2>Application details</h2>
              <p>Complete the form and attach your resume as a PDF to apply.</p>
            </div>
            <InternshipApplicationForm
              whatsappNumber={whatsappNumber}
              selectedTrack={selectedTrack}
              onSelectedTrackChange={setSelectedTrack}
              onChangeDomain={changeTrack}
            />
          </div>
        </div>
      </section>
    </>
  );
}
