import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Monitor, Box, FileText, Cpu, ChartNoAxesColumnIncreasing, ShoppingCart, Utensils, CirclePlus, GraduationCap, Building2, Hotel, Factory, Dumbbell, Handshake } from "lucide-react";
import { markets, services } from "@/data/site";
import { HeroCharacterScene } from "./hero-scene";
import { ConsultationLink, WhatsAppIcon } from "./shared";

export function HeroSection() {
  return <section className="cx-hero cx-hero--cinematic" data-reference-section="01" aria-labelledby="hero-heading">
    <div className="cx-container cx-hero__inner">
      <div className="cx-hero__copy">
        <p className="cx-eyebrow">● TECHNOLOGY <span>·</span> MARKETING <span>· GLOBAL GROWTH</span></p>
        <h1 id="hero-heading">We build the<br />technology and<br />marketing that<br /><span>grow your business.</span></h1>
        <p className="cx-hero__description">Websites, custom software, billing systems, AI automation, WhatsApp chatbots and Meta advertising. One team, serving businesses across 11 markets worldwide.</p>
        <div className="cx-hero__actions"><ConsultationLink /><Link className="cx-button cx-button--outline" href="/services">View Our Services <ArrowRight size={14} aria-hidden="true" /></Link></div>
      </div>
      <HeroCharacterScene />
    </div>
  </section>;
}

const countryCodes = ["sg", "my", "th", "lk", "us", "ca", null, "ae", "kw", "qa", "au"];

export function GlobalMarketsStrip() {
  return <section className="cx-markets" data-reference-section="02" aria-labelledby="markets-heading"><div className="cx-container">
    <h2 id="markets-heading">Trusted by businesses across 11 markets</h2>
    <div className="cx-market-list">{markets.map((market, index) => <Link key={market} className="cx-market-pill" href={`/global-presence?market=${encodeURIComponent(market)}`}>
      {countryCodes[index] ? <Image className="cx-flag" src={`/images/flags/${countryCodes[index]}.png`} alt="" width={20} height={20} /> : <span className="cx-africa" aria-hidden="true">🌍</span>}{market}
    </Link>)}</div>
  </div></section>;
}

const serviceIcons = [Monitor, Box, FileText, Cpu, WhatsAppIcon, ChartNoAxesColumnIncreasing];

export function ServicesGrid() {
  return <section id="services" className="cx-services cx-container" data-reference-section="03" aria-label="Our six services"><div className="cx-services-grid">
    {services.map((service, index) => { const Icon = serviceIcons[index]; return <Link key={service.slug} className="cx-service-card" href={`/services/${service.slug}`}>
      <span className={`cx-service-icon ${index === 4 ? "cx-service-icon--whatsapp" : ""}`}><Icon /></span>
      <div><h2>{service.title.replace(" for Industry", "")}</h2><p>{service.shortDescription}</p></div>
      <span className="cx-round-arrow" aria-hidden="true"><ArrowRight size={15} /></span>
    </Link>; })}
  </div></section>;
}

const industryItems = [
  ["Retail & Wholesale", ShoppingCart], ["Restaurants & Cafés", Utensils], ["Healthcare & Clinics", CirclePlus], ["Education & Schools", GraduationCap], ["Real Estate", Building2], ["Hospitality", Hotel], ["Manufacturing", Factory], ["Beauty & Fitness", Dumbbell], ["Services", Handshake],
] as const;

export function IndustriesStrip() {
  return <section className="cx-industries cx-container" data-reference-section="04" aria-labelledby="industries-heading"><h2 id="industries-heading">Industries we serve</h2><div className="cx-industry-list">{industryItems.map(([label, Icon]) => <Link key={label} href={`/industries?industry=${encodeURIComponent(label)}`}><Icon size={19} aria-hidden="true" /><span>{label}</span></Link>)}</div></section>;
}
