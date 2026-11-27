"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { ConsultationForm } from "./consultation-form";

export function FaqAccordion({ items }: { items: { question: string; answer: string }[] }) {
  const [open, setOpen] = useState(0);
  return <div className="cx-faq-list">{items.map((item, index) => <div className="cx-faq-item" key={item.question}><button type="button" aria-expanded={open === index} onClick={() => setOpen(open === index ? -1 : index)}><span>{item.question}</span><ChevronDown size={17} aria-hidden="true" /></button>{open === index && <div className="cx-faq-answer"><p>{item.answer}</p></div>}</div>)}</div>;
}

export function ContactForm() {
  return <ConsultationForm />;
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  useEffect(() => { setVisible(window.localStorage.getItem("cenexa-cookie-choice") !== "set"); }, []);
  if (!visible) return null;
  function choose() { window.localStorage.setItem("cenexa-cookie-choice", "set"); setVisible(false); }
  return <aside className="cx-cookie" aria-label="Cookie consent"><div><strong>Cookie choices</strong><p>We will only add non-essential analytics after you choose. Read the <a href="/cookies">cookie notice</a>.</p></div><div><button type="button" className="cx-button cx-button--outline" onClick={choose}>Reject</button><button type="button" className="cx-button cx-button--primary" onClick={choose}>Accept</button><button type="button" className="cx-cookie-close" aria-label="Manage cookie choices" onClick={choose}><X size={17} /></button></div></aside>;
}

export function ScrollUtilities() {
  const [show, setShow] = useState(false);
  useEffect(() => { const onScroll = () => setShow(window.scrollY > 500); window.addEventListener("scroll", onScroll, { passive: true }); return () => window.removeEventListener("scroll", onScroll); }, []);
  return <>{show && <a className="cx-back-top" href="#top" aria-label="Back to top">↑</a>}<CookieConsent /></>;
}
