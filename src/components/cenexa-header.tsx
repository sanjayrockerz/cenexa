"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BriefcaseBusiness, Building2, ChevronDown, House, Info, Layers, Menu, X } from "lucide-react";
import { services } from "@/data/site";
import { Logo } from "./ui";
import { WhatsAppIcon } from "./landing/shared";
import { useWhatsAppNumber } from "./use-whatsapp-number";
import { buildWhatsAppUrl, GENERAL_PUBLIC_WHATSAPP_MESSAGE } from "@/lib/whatsapp";

const mainLinks = [["Home", "/"], ["Industries", "/industries"], ["About Us", "/about"], ["Internships", "/careers"]] as const;

export function CenexaHeader() {
  const whatsappNumber = useWhatsAppNumber();
  const [open, setOpen] = useState<"services" | "navigation" | null>(null);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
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
  const close = () => {
    setOpen(null);
    setMobileServicesOpen(false);
  };
  const isServicesActive = pathname === "/services" || pathname.startsWith("/services/");
  const navLink = ([label, href]: readonly [string, string]) => <Link key={href} href={href} onClick={close} aria-current={pathname === href ? "page" : undefined}>{label}</Link>;
  return <header ref={root} className="corporate-header" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) close(); }}>
    <nav className="corporate-header__bar" aria-label="Primary navigation">
      <button className="corporate-menu-toggle" ref={menuButton} aria-label={open === "navigation" ? "Close menu" : "Open menu"} aria-expanded={open === "navigation"} aria-controls="expanded-navigation" onClick={() => setOpen(open === "navigation" ? null : "navigation")}>{open === "navigation" ? <X size={19} /> : <Menu size={19} />}</button>
      <Link className="corporate-brand" href="/" aria-label="Cenexa Systems home" onClick={close}><Logo /></Link>
      <div className="corporate-header__links">
        {navLink(mainLinks[0])}
        <div className="corporate-header__services">
          <button ref={servicesButton} aria-expanded={open === "services"} aria-controls="service-navigation" data-active={isServicesActive ? "true" : undefined} onClick={() => setOpen(open === "services" ? null : "services")}>Services <ChevronDown size={11} /></button>
          {open === "services" && <div id="service-navigation" className="corporate-dropdown">
            {services.map(service => {
              const href = `/services/${service.slug}`;
              return <Link key={service.slug} href={href} onClick={close} aria-current={pathname === href ? "page" : undefined}>{service.title}</Link>;
            })}
          </div>}
        </div>
        {mainLinks.slice(1).map(navLink)}
      </div>
      <div className="corporate-header__actions">
        <Link className="cx-button cx-button--primary header-consultation" href="/contact">Get a Free Consultation</Link>
        <a className="corporate-whatsapp" href={buildWhatsAppUrl(GENERAL_PUBLIC_WHATSAPP_MESSAGE, whatsappNumber)} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp with Cenexa Systems"><WhatsAppIcon /></a>
      </div>
    </nav>
    {open === "navigation" && <nav id="expanded-navigation" className="corporate-expanded-menu" aria-label="Expanded navigation">
      <div className="corporate-expanded-menu__list">
        <Link href="/" onClick={close} aria-current={pathname === "/" ? "page" : undefined}><House size={18} aria-hidden="true" />Home</Link>
        <div className="corporate-expanded-services">
          <button
            type="button"
            className="corporate-expanded-services__toggle"
            aria-expanded={mobileServicesOpen}
            aria-controls="mobile-services-submenu"
            data-active={isServicesActive ? "true" : undefined}
            onClick={() => setMobileServicesOpen((prev) => !prev)}
          >
            <span className="corporate-expanded-services__label"><Layers size={18} aria-hidden="true" />Services</span>
            <ChevronDown size={16} aria-hidden="true" className={mobileServicesOpen ? "rotate-180 transition-transform" : "transition-transform"} />
          </button>
          {mobileServicesOpen && (
            <div id="mobile-services-submenu" className="corporate-expanded-services__sublinks">
              {services.map((service) => {
                const href = `/services/${service.slug}`;
                return (
                  <Link key={service.slug} href={href} onClick={close} aria-current={pathname === href ? "page" : undefined}>
                    {service.title}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
        <Link href="/industries" onClick={close} aria-current={pathname === "/industries" ? "page" : undefined}><Building2 size={18} aria-hidden="true" />Industries</Link>
        <Link href="/about" onClick={close} aria-current={pathname === "/about" ? "page" : undefined}><Info size={18} aria-hidden="true" />About Us</Link>
        <Link href="/careers" onClick={close} aria-current={pathname === "/careers" ? "page" : undefined}><BriefcaseBusiness size={18} aria-hidden="true" />Internships</Link>
      </div>
      <Link href="/contact" onClick={close} className="cx-button cx-button--primary" aria-current={pathname === "/contact" ? "page" : undefined}><ArrowRight size={16} aria-hidden="true" />Get a Free Consultation</Link>
    </nav>}
  </header>;
}
