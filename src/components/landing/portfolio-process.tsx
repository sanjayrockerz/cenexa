import Link from "next/link";
import { ArrowRight, Search, FileText, ClipboardList, Rocket, ChartNoAxesColumnIncreasing } from "lucide-react";
import { BrowserPreview } from "./shared";

const projects = [
  ["Restaurant Website", "Web Development", "restaurant"], ["Clinic Management", "Custom Software", "software"], ["Retail Billing System", "Billing Software", "billing"], ["Real Estate Website", "Web Development", "estate"], ["Marketing Campaign", "Digital Marketing", "marketing"],
] as const;
const steps = [
  ["Discover", "We understand your goals", Search], ["Plan", "Clear strategy and timeline", FileText], ["Design & Build", "We create and develop", ClipboardList], ["Launch", "Test and go live", Rocket], ["Grow & Support", "Ongoing support and improvements", ChartNoAxesColumnIncreasing],
] as const;

export function PortfolioAndProcess() {
  return <div className="cx-work-process cx-container">
    <section className="cx-portfolio" data-reference-section="05" aria-labelledby="work-heading">
      <div className="cx-section-heading"><h2 id="work-heading">Selected work</h2><span>Demonstration projects</span></div>
      <div className="cx-project-grid">{projects.map(([title, category, type]) => <article className="cx-project-card" key={title}>
        <BrowserPreview type={type} /><div className="cx-project-card__caption"><h3>{title}</h3><p>{category}</p><span aria-hidden="true"><ArrowRight size={12} /></span></div>
      </article>)}</div>
    </section>
    <section className="cx-process" data-reference-section="06" aria-labelledby="process-heading"><h2 id="process-heading">Our Process</h2>
      <ol className="cx-process-steps">{steps.map(([title, description, Icon], index) => <li key={title}><div className="cx-process-icon"><Icon size={27} aria-hidden="true" />{index < steps.length - 1 && <ArrowRight className="cx-process-arrow" size={14} aria-hidden="true" />}</div><h3><span>{index + 1}</span> {title}</h3><p>{description}</p></li>)}</ol>
      <Link href="/process" className="cx-process-details">Explore our process <ArrowRight size={10} aria-hidden="true" /></Link>
    </section>
  </div>;
}
