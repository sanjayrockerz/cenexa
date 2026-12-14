import { ALL_PORTFOLIO_PROJECTS } from "@/data/portfolio-projects";
import { ProjectShowcaseCard } from "./project-showcase-card";

/** Shared real-project catalogue view. The public /portfolio route remains retired. */
export function PortfolioShowcase() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
      {ALL_PORTFOLIO_PROJECTS.map((project) => (
        <ProjectShowcaseCard key={project.id} project={project} />
      ))}
    </div>
  );
}
