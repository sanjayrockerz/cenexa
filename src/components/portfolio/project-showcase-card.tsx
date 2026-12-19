import Image from "next/image";
import type { ShowcaseProject } from "@/data/portfolio-projects";
import { ProjectImagePreview } from "./project-image-preview";

type ProjectShowcaseCardProps = {
  project: ShowcaseProject;
  sizes?: string;
};

export function ProjectShowcaseCard({
  project,
  sizes = "(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 33vw",
}: ProjectShowcaseCardProps) {
  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#175cff]/35 hover:shadow-md">
      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-slate-100 bg-slate-50">
        <Image
          src={project.imageSrc}
          alt={project.imageAlt}
          fill
          sizes={sizes}
          className={`${project.imageFit === "contain" ? "object-contain" : "object-cover"} p-1.5 transition-transform duration-300 group-hover:scale-[1.015]`}
        />
        <span className="absolute right-3 top-3 max-w-[75%] truncate rounded-md bg-slate-950/90 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm sm:text-[11px]">
          {project.industry}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-[#175cff] sm:text-[11px]">
          {project.serviceCategory}
        </p>
        <h3 className="mt-2 text-lg font-extrabold leading-snug text-[#0d2240] transition-colors group-hover:text-[#175cff] sm:text-xl">
          {project.businessName}
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{project.description}</p>
        <div className="mt-4 border-t border-slate-100 pt-2">
          <ProjectImagePreview
            title={project.businessName}
            imageSrc={project.imageSrc}
            imageAlt={project.imageAlt}
            imageWidth={project.imageWidth}
            imageHeight={project.imageHeight}
            websiteUrl={project.websiteUrl}
          />
        </div>
      </div>
    </article>
  );
}
