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
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-slate-200">
          <div>
            <span className="cx-section-pill">SELECTED WORK</span>
            <h2 id="work-heading" className="text-3xl md:text-4xl font-extrabold text-[#0d2240] tracking-tight mt-3">
              Proven results across industries.
            </h2>
            <p className="text-slate-600 text-base max-w-2xl mt-2 leading-relaxed">
              A selection of digital products, custom platforms, and growth systems engineered for ambitious businesses.
            </p>
          </div>
          <Link
            href="/portfolio"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#175cff] hover:underline shrink-0"
          >
            View Full Portfolio <ArrowRight size={16} />
          </Link>
        </div>

        {/* 3 columns on desktop, 2 on tablet, 1 on mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
      </div>
    </section>
  );
}

export function ProcessSection() {
  return (
    <section id="process" className="cx-process-section py-16 md:py-20 bg-[#f8fbff] border-y border-slate-200/80" aria-labelledby="process-heading">
      <div className="cx-container">
        <div className="max-w-2xl mb-12">
          <span className="cx-section-pill">OUR PROCESS</span>
          <h2 id="process-heading" className="text-3xl md:text-4xl font-extrabold text-[#0d2240] tracking-tight mt-3">
            Built with care, delivered with momentum.
          </h2>
          <p className="text-slate-600 text-base mt-2 leading-relaxed">
            A structured five-step methodology ensuring complete transparency, predictable timelines, and zero surprises.
          </p>
        </div>

        {/* 5 equally sized timeline items across desktop, vertical timeline on mobile */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 relative">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="relative flex flex-col p-6 bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-[#175cff]/30 transition-all"
              >
                {/* Step Header: Icon & Number Badge */}
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#175cff] flex items-center justify-center font-bold">
                    <Icon size={22} />
                  </div>
                  <span className="text-xs font-mono font-extrabold text-slate-400 px-2 py-0.5 rounded-md bg-slate-100">
                    STEP {step.number}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-[#0d2240] mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {step.description}
                </p>

                {/* Arrow indicator between steps on desktop */}
                {idx < steps.length - 1 && (
                  <div className="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-white border border-slate-200 text-slate-400 flex items-center justify-center shadow-2xs">
                    <ArrowRight size={12} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-center mt-10">
          <Link
            href="/process"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#175cff] hover:underline"
          >
            Explore our complete delivery workflow &amp; milestones <ArrowRight size={15} />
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
