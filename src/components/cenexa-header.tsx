"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BriefcaseBusiness, Building2, ChevronDown, House, Info, Menu, UserRound, X } from "lucide-react";
import { services } from "@/data/site";
import { Logo } from "./ui";
import { WhatsAppIcon } from "./landing/shared";
import { useWhatsAppNumber } from "./use-whatsapp-number";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

const mainLinks = [["Home", "/"], ["Industries", "/industries"], ["About", "/about"], ["Internships", "/careers"]] as const;
const expandedLinks = [
  { label: "Home", href: "/", icon: House },
  { label: "Industries", href: "/industries", icon: Building2 },
  { label: "About", href: "/about", icon: Info },
  { label: "Internships", href: "/careers", icon: BriefcaseBusiness },
  { label: "Worker Login", href: "/worker/login", icon: UserRound },
] as const;

export function CenexaHeader() {
  const whatsappNumber = useWhatsAppNumber();
  const [open, setOpen] = useState<"services" | "navigation" | null>(null);
  const root = useRef<HTMLElement>(null);
  const servicesButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    const pointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(null); };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) {
        (open === "services" ? servicesButton : menuButton).current?.focus();
        setOpen(null);
      }
    };
    document.addEventListener("pointerdown", pointer);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", pointer); document.removeEventListener("keydown", key); };
  }, [open]);
  const close = () => setOpen(null);
  const navLink = ([label, href]: readonly [string, string]) => <Link key={href} href={href} onClick={close} aria-current={pathname === href ? "page" : undefined}>{label}</Link>;
  return <header ref={root} className="corporate-header" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) close(); }}>
    <nav className="corporate-header__bar" aria-label="Primary navigation">
      <button className="corporate-menu-toggle" ref={menuButton} aria-label={open === "navigation" ? "Close menu" : "Open menu"} aria-expanded={open === "navigation"} aria-controls="expanded-navigation" onClick={() => setOpen(open === "navigation" ? null : "navigation")}>{open === "navigation" ? <X size={19} /> : <Menu size={19} />}</button>
      <Link className="corporate-brand" href="/" aria-label="Cenexa Systems home" onClick={close}><Logo /></Link>
      <div className="corporate-header__links">
        {navLink(mainLinks[0])}
        <div className="corporate-header__services">
          <button ref={servicesButton} aria-expanded={open === "services"} aria-controls="service-navigation" onClick={() => setOpen(open === "services" ? null : "services")}>Services <ChevronDown size={11} /></button>
          {open === "services" && <div id="service-navigation" className="corporate-dropdown">
            {services.map(service => <Link key={service.slug} href={`/services/${service.slug}`} onClick={close}>{service.title.replace(" for Industry", "")}</Link>)}
          </div>}
        </div>
        {mainLinks.slice(1).map(navLink)}
      </div>
      <div className="corporate-header__actions">
        <Link className="cx-button cx-button--primary header-consultation" href="/contact">Get a Free Consultation</Link>
        <a className="corporate-whatsapp" href={buildWhatsAppUrl("Hello Cenexa Systems, I would like to discuss your services and request a consultation.", whatsappNumber)} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp with Cenexa Systems"><WhatsAppIcon /></a>
      </div>
    </nav>
    {open === "navigation" && <nav id="expanded-navigation" className="corporate-expanded-menu" aria-label="Expanded navigation">
      <div>
        {expandedLinks.map(({ label, href, icon: Icon }) => <Link key={href} href={href} onClick={close} aria-current={pathname === href ? "page" : undefined}><Icon size={18} aria-hidden="true" />{label}</Link>)}
      </div>
      <Link href="/contact" onClick={close} className="cx-button cx-button--primary"><ArrowRight size={16} aria-hidden="true" />Get Free Consultation</Link>
    </nav>}
  </header>;
}
