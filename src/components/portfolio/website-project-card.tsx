import type { ShowcaseProject } from "@/data/portfolio-projects";
import { ProjectShowcaseCard } from "./project-showcase-card";

interface WebsiteProjectCardProps {
  project: ShowcaseProject;
  sizes?: string;
}

/** Compatibility wrapper for existing website-project references. */
export function WebsiteProjectCard({ project, sizes }: WebsiteProjectCardProps) {
  return <ProjectShowcaseCard project={project} sizes={sizes} />;
}
