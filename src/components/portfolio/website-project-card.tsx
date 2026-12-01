import Image from "next/image";
import { ExternalLink } from "lucide-react";
import type { WebsitePortfolioProject } from "@/data/portfolio-projects";

interface WebsiteProjectCardProps {
  project: WebsitePortfolioProject;
  /** Responsive `sizes` attribute tailored to the grid columns where this card is rendered */
  sizes?: string;
}

export function WebsiteProjectCard({
  project,
  sizes = "(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 25vw",
}: WebsiteProjectCardProps) {
  return (
    <article className="cx-work-card group flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-md hover:border-[#175cff]/40 transition-all duration-200 min-w-0">
      {/* Consistent 16:10 thumbnail with clean top-aligned website framing */}
      <a
        href={project.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Visit ${project.businessName} website`}
        className="relative block aspect-[16/10] w-full bg-slate-100 overflow-hidden border-b border-slate-100 shrink-0"
      >
        <Image
          src={project.imageSrc}
          alt={project.imageAlt}
          fill
          sizes={sizes}
          className="object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </a>

      {/* Card body */}
      <div className="flex flex-col flex-1 p-5 md:p-6 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-2.5">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase bg-[#eaf2ff] text-[#175cff]">
            {project.serviceCategory}
          </span>
        </div>

        <h3 className="text-lg font-extrabold text-[#0d2240] group-hover:text-[#175cff] transition-colors leading-snug">
          {project.businessName}
        </h3>

        <p className="text-xs font-semibold text-slate-500 mt-1">
          {project.industry}
        </p>

        <div className="pt-4 mt-auto">
          <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <a
              href={project.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#175cff] hover:text-[#073fd4] transition-colors"
            >
              <span>Visit Website</span>
              <ExternalLink size={14} className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
