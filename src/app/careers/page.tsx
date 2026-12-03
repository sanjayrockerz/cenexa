import type { Metadata } from "next";
import { ArrowRight, BriefcaseBusiness, GraduationCap, Mail, MessageCircle } from "lucide-react";
import { CorporatePage } from "@/components/corporate-page";
import { ConsultationCta, PageHero } from "@/components/site-primitives";
import { getWebsitePublicSettings } from "@/lib/data/website-content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Careers & Internships | Cenexa Systems",
  description: "Job openings and internship applications at Cenexa Systems.",
};

export default async function CareersPage() {
  const settings = await getWebsitePublicSettings();
  const jobFormUrl = settings.careersJobFormUrl;
  const internshipFormUrl = settings.careersInternshipFormUrl;
  const whatsappUrl =
    "https://wa.me/919994981576?text=" +
    encodeURIComponent("Hi Cenexa Systems, I am interested in exploring career/internship opportunities.");

  return (
    <CorporatePage>
      <PageHero
        eyebrow="Careers and internships"
        title="Bring curiosity, care and craft to the work."
        description="Cenexa is building a connected global team across web development, software engineering, digital marketing and business operations."
      />

      <section className="cx-content-section cx-container">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-8">
          {/* Full-time Careers Card */}
          <div className="cx-careers-panel">
            <BriefcaseBusiness size={28} />
            <h2>Full-Time Positions</h2>
            <p>
              Join our engineering or growth marketing divisions. Applicants must submit their details, portfolio, and
              attach their resume via our dedicated application form.
            </p>
            {jobFormUrl ? (
              <a
                href={jobFormUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cx-button cx-button--primary"
              >
                Open Job Application Form <ArrowRight size={15} />
              </a>
            ) : (
              <div className="space-y-3">
                <a
                  href="mailto:contact@cenexasystems.com?subject=Job%20Application%20-%20Cenexa%20Systems"
                  className="cx-button cx-button--primary"
                >
                  <Mail size={15} />
                  Email Resume to contact@cenexasystems.com
                </a>
                <p className="text-[11px] text-slate-500">
                  Google Form intake can be connected directly via Admin Website Settings.
                </p>
              </div>
            )}
          </div>

          {/* Student & Graduate Internship Card */}
          <div className="cx-careers-panel">
            <GraduationCap size={28} />
            <h2>Internship Program</h2>
            <p>
              Gain hands-on client project experience across Full Stack Web Development, Meta Ads Management, or AI
              Automation. Fill out your details and attach your resume.
            </p>
            {internshipFormUrl ? (
              <a
                href={internshipFormUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cx-button cx-button--outline"
              >
                Open Internship Application Form <ArrowRight size={15} />
              </a>
            ) : (
              <div className="space-y-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cx-button cx-button--outline"
                >
                  <MessageCircle size={15} />
                  Inquire via WhatsApp (+91 9994981576)
                </a>
                <p className="text-[11px] text-slate-500">
                  Internship Google Form endpoint can be updated in real-time in Admin Settings.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="cx-container">
        <ConsultationCta title="Interested in partnering or working with Cenexa?" />
      </div>
    </CorporatePage>
  );
}
