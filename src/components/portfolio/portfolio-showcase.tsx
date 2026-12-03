"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import {
  WEBSITE_PORTFOLIO_PROJECTS,
  SOLUTION_PORTFOLIO_PROJECTS,
  type PortfolioCategory,
} from "@/data/portfolio-projects";
import { WebsiteProjectCard } from "./website-project-card";

type FilterOption = "All Work" | PortfolioCategory;

const FILTER_OPTIONS: { label: string; value: FilterOption }[] = [
  { label: "All Work", value: "All Work" },
  { label: "Websites", value: "Websites" },
  { label: "Software", value: "Software" },
  { label: "Marketing", value: "Marketing" },
];

export function PortfolioShowcase() {
  const [activeFilter, setActiveFilter] = useState<FilterOption>("All Work");

  const showWebsites = activeFilter === "All Work" || activeFilter === "Websites";
  const filteredSolutions = SOLUTION_PORTFOLIO_PROJECTS.filter(
    (item) => activeFilter === "All Work" || item.filterCategory === activeFilter
  );

  return (
    <div>
      {/* Interactive Category Filter Bar */}
      <div className="cx-filter-bar" role="group" aria-label="Portfolio categories">
        {FILTER_OPTIONS.map((option) => {
          const isActive = activeFilter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setActiveFilter(option.value)}
              aria-pressed={isActive}
              className={isActive ? "is-active" : ""}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {/* Real Website Development Projects */}
      {showWebsites && (
        <div className="mt-6">
          {activeFilter === "All Work" && (
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-4">
              Website Development Projects
            </h3>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {WEBSITE_PORTFOLIO_PROJECTS.map((project) => (
              <WebsiteProjectCard key={project.id} project={project} />
            ))}
          </div>
        </div>
      )}

      {/* Approved Software & Digital Marketing Projects */}
      {filteredSolutions.length > 0 && (
        <div className={showWebsites ? "mt-12" : "mt-6"}>
          {activeFilter === "All Work" && (
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-4">
              Software, Billing &amp; Digital Marketing
            </h3>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredSolutions.map((project, index) => (
              <article
                key={project.id}
                className="flex flex-col p-4 bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md hover:border-[#175cff]/40 transition-all duration-200 min-w-0"
              >
                <div className={`cx-portfolio-art relative overflow-hidden ${project.artClass}`}>
                  <Image
                    src={project.imageSrc}
                    alt={project.imageAlt}
                    fill
                    sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 hover:scale-[1.03]"
                  />
                </div>
                <p className="cx-eyebrow">
                  {project.industry} / 0{index + 1}
                </p>
                <h2 className="text-lg font-extrabold text-[#0d2240] mt-2">
                  {project.businessName}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed mt-2 flex-1">
                  {project.description}
                </p>
                <div className="flex flex-wrap gap-1.5 my-4">
                  {project.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                <Link href="/contact" className="cx-arrow-link mt-auto pt-3 border-t border-slate-100">
                  Inquire about this capability <ArrowRight size={14} />
                </Link>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
