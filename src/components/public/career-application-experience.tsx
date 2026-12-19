"use client";

import { useRef, useState } from "react";
import { ArrowRight, CheckCircle2, GraduationCap, Mail, MessageCircle } from "lucide-react";
import { InternshipApplicationForm } from "@/components/public/internship-application-form";

const tracks = [
  "Full Stack Web Development",
  "Meta Ads Management",
  "AI Automation",
] as const;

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

  const chooseTrack = (track: string) => {
    setSelectedTrack(track);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      formRef.current?.querySelector<HTMLSelectElement>('select[name="roleApplied"]')?.focus({ preventScroll: true });
    }, 350);
  };

  return (
    <>
      <section id="internship-opportunities" className="career-tracks-section" aria-labelledby="career-tracks-title">
        <div className="career-tracks-inner">
          <div className="career-tracks-heading">
            <div className="career-track-icon"><GraduationCap aria-hidden="true" /></div>
            <div>
              <p className="career-eyebrow">Internship opportunities</p>
              <h2 id="career-tracks-title">Find your internship track</h2>
              <p>Choose a track to begin your application.</p>
            </div>
          </div>
          <div className="career-track-grid">
            {tracks.map((track) => (
              <article key={track} className="career-track-card">
                <h3>{track}</h3>
                <button type="button" onClick={() => chooseTrack(track)}>
                  Apply for this track <ArrowRight size={15} aria-hidden="true" />
                </button>
              </article>
            ))}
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

            <div className="career-contact-card">
              <h2>Have a question?</h2>
              <a href={`mailto:${encodeURIComponent(companyEmail)}${!jobFormUrl ? `?subject=${encodeURIComponent("Job Application - Cenexa Systems")}` : ""}`}>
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
            />
          </div>
        </div>
      </section>
    </>
  );
}
