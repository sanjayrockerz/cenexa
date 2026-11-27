import Link from "next/link";
import { ArrowRight, Search, FileText, ClipboardList, Rocket, ChartNoAxesColumnIncreasing } from "lucide-react";
import { BrowserPreview } from "./shared";

const projects = [
  {
    title: "Restaurant Digital Platform",
    category: "Web Development & Online Ordering",
    type: "restaurant",
    description: "High-speed digital menu, table reservation engine, and localized WhatsApp ordering.",
    tag: "F&B / Hospitality",
  },
  {
    title: "Apex Clinic Management",
    category: "Custom Healthcare Software",
    type: "software",
    description: "Automated patient appointments, digital medical records, and WhatsApp visit reminders.",
    tag: "Healthcare / Clinics",
  },
  {
    title: "Retail Flow POS & Inventory",
    category: "Billing & Invoicing System",
    type: "billing",
    description: "Multi-counter GST invoicing, barcode scanning, stock tracking, and supplier reconciliations.",
    tag: "Retail & Wholesale",
  },
  {
    title: "Skyline Real Estate Portal",
    category: "Web Development & Lead Capture",
    type: "estate",
    description: "Interactive property catalog, virtual tour integration, and instant inquiry routing.",
    tag: "Real Estate & Properties",
  },
  {
    title: "OmniChannel Growth Engine",
    category: "Digital Marketing & Meta Ads",
    type: "marketing",
    description: "Creative shoot scripting, high-converting Meta ad creatives, and lead generation funnels.",
    tag: "E-Commerce & Brands",
  },
  {
    title: "Global Logistics Fleet Portal",
    category: "Custom Operations Platform",
    type: "software",
    description: "Cross-border consignment tracking, warehouse milestone updates, and client portal.",
    tag: "Logistics & Transport",
  },
] as const;

const steps = [
  {
    number: "01",
    title: "Discover",
    description: "We immerse in your business, understand core bottlenecks, and identify high-impact technical opportunities.",
    icon: Search,
  },
  {
    number: "02",
    title: "Plan",
    description: "Scope definition, technical architecture, wireframes, milestone roadmap, and transparent fixed-cost budgets.",
    icon: FileText,
  },
  {
    number: "03",
    title: "Design & Build",
    description: "Modern UI/UX craftsmanship, robust full-stack engineering, and strict automated quality checks.",
    icon: ClipboardList,
  },
  {
    number: "04",
    title: "Launch",
    description: "Production deployment, domain setup, security hardening, performance tuning, and staff onboarding.",
    icon: Rocket,
  },
  {
    number: "05",
    title: "Grow & Support",
    description: "Continuous monitoring, feature iterations, analytics reviews, and dedicated post-launch support.",
    icon: ChartNoAxesColumnIncreasing,
  },
] as const;

export function SelectedWorkSection() {
  return (
    <section id="work" className="cx-work-section py-16 md:py-20 bg-white" aria-labelledby="work-heading">
      <div className="cx-container">
        {/* Header with strict vertical hierarchy & spacing */}
        <div className="max-w-2xl">
          <span className="cx-section-pill cx-work-eyebrow">SELECTED WORK</span>
          {/* Eyebrow to heading: 12px */}
          <h2 id="work-heading" className="cx-work-heading text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#0d2240] tracking-tight mt-3">
            Proven results across industries.
          </h2>
          {/* Heading to description: 14px */}
          <p className="cx-work-description text-slate-600 text-base md:text-lg mt-3.5 leading-relaxed">
            A selection of digital products, custom platforms, and growth systems engineered for ambitious businesses.
          </p>
        </div>

        {/* Description to project grid: 36px (32-40px range) */}
        <div className="cx-work-grid mt-9 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((p) => (
            <article
              key={p.title}
              className="cx-work-card group flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-md hover:border-[#175cff]/40 transition-all duration-200"
            >
              {/* 16:10 aspect ratio thumbnail */}
              <div className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden border-b border-slate-100">
                <BrowserPreview type={p.type} />
                <span className="absolute top-3 right-3 px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-slate-900/80 text-white backdrop-blur-xs z-10">
                  {p.tag}
                </span>
              </div>

              {/* Card Content with 20-24px padding */}
              <div className="flex flex-col flex-1 p-5 md:p-6">
                <span className="text-xs font-bold text-[#175cff] tracking-wide uppercase mb-1">
                  {p.category}
                </span>
                <h3 className="text-lg md:text-xl font-extrabold text-[#0d2240] group-hover:text-[#175cff] transition-colors">
                  {p.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-2 flex-1">
                  {p.description}
                </p>
                <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100 text-xs">
                  <span className="text-slate-400 font-mono text-[11px]">
                    Demonstration prototype
                  </span>
                  <Link
                    href={`/portfolio`}
                    className="inline-flex items-center gap-1 font-bold text-[#175cff] group-hover:translate-x-0.5 transition-transform"
                  >
                    View details <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Project grid to View Portfolio action: 28px (24-32px range) */}
        <div className="cx-work-action-wrap mt-8 flex justify-center md:justify-end">
          <Link
            id="work-view-all"
            href="/portfolio"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#175cff] hover:underline"
          >
            View Full Portfolio <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}

const clientSteps = [
  {
    number: "01",
    title: "Discover",
    description: "Understand your goals and challenges.",
  },
  {
    number: "02",
    title: "Plan",
    description: "Define the scope, timeline and price.",
  },
  {
    number: "03",
    title: "Design & Build",
    description: "Create and develop your solution.",
  },
  {
    number: "04",
    title: "Launch",
    description: "Test, deploy and train your team.",
  },
  {
    number: "05",
    title: "Grow & Support",
    description: "Monitor, improve and support.",
  },
] as const;

export function ProcessSection() {
  return (
    <section id="process" className="cx-process-section py-16 md:py-24 bg-[#f8fbff] border-y border-blue-100" aria-labelledby="process-heading">
      <div className="cx-container">
        {/* Centered Heading */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="cx-section-pill">HOW WE WORK</span>
          <h2 id="process-heading" className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#0d2240] tracking-tight mt-3">
            A simple 5-step way of working
          </h2>
          <p className="text-slate-500 text-base md:text-lg mt-2 leading-relaxed">
            From your first consultation to long-term growth.
          </p>
        </div>

        {/* 5 circular timeline steps */}
        <div className="relative">
          {/* Continuous dashed connector line running across centers on desktop */}
          <div
            className="absolute top-8 left-[10%] right-[10%] h-[2px] border-t-2 border-dashed border-blue-200 pointer-events-none hidden md:block"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 md:grid-cols-5 gap-8 md:gap-4 relative z-10">
            {clientSteps.map((step) => (
              <div key={step.number} className="flex flex-col items-center text-center">
                {/* Step Circle with strictly identical dimensions */}
                <div className="w-16 h-16 rounded-full bg-blue-100/80 text-[#124BFF] font-extrabold text-xl flex items-center justify-center shadow-xs border-4 border-[#f8fbff] mb-4 shrink-0">
                  {step.number}
                </div>

                {/* Step Title starting at consistent horizontal baseline */}
                <h3 className="text-lg md:text-xl font-extrabold text-[#0d2240] mb-1.5 min-h-[28px] flex items-center justify-center">
                  {step.title}
                </h3>

                {/* Step Description */}
                <p className="text-xs md:text-sm text-slate-500 leading-relaxed max-w-[200px]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Action link with 40px spacing */}
        <div className="flex justify-center mt-10">
          <Link
            href="/process"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#124BFF] hover:underline"
          >
            Explore our process <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}

// Backward compatibility export
export function PortfolioAndProcess() {
  return (
    <>
      <SelectedWorkSection />
      <ProcessSection />
    </>
  );
}
