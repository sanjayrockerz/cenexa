import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CenexaIcon } from "./cenexa-icon";
import type { services } from "@/data/site";

type Service = (typeof services)[number];

export function ServiceCard({ service }: { service: Service }) {
  return (
    <article className="service-card group flex min-h-[300px] flex-col justify-between border-t border-cenexa-border py-6 sm:min-h-[330px] sm:p-7 lg:min-h-[360px]">
      <div>
        <div className="flex items-start justify-between gap-5">
          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-cenexa-border bg-cenexa-blue-soft text-cenexa-blue">
            <CenexaIcon name={service.icon} className="h-6 w-6" />
          </span>
          <span className="font-mono text-[10px] tracking-[0.18em] text-cenexa-muted">{service.number}</span>
        </div>
        <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.18em] text-cenexa-blue-dark">{service.eyebrow}</p>
        <h3 className="mt-3 max-w-[18rem] text-2xl font-extrabold leading-[1.05] tracking-[-0.04em] text-cenexa-ink">{service.title}</h3>
        <p className="mt-4 max-w-sm text-sm leading-6 text-cenexa-muted">{service.description}</p>
      </div>
      <Link href={`/services/${service.slug}`} className="mt-8 inline-flex w-fit items-center gap-2 text-sm font-bold text-cenexa-ink transition group-hover:text-cenexa-blue focus-visible:outline-cenexa-blue">
        Learn more <ArrowUpRight aria-hidden="true" className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </Link>
    </article>
  );
}

