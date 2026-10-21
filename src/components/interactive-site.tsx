"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

export function FaqAccordion({ items }: { items: { question: string; answer: string }[] }) {
  const [open, setOpen] = useState(0);
  return <div className="cx-faq-list">{items.map((item, index) => <div className="cx-faq-item" key={item.question}><button type="button" aria-expanded={open === index} onClick={() => setOpen(open === index ? -1 : index)}><span>{item.question}</span><ChevronDown size={17} aria-hidden="true" /></button>{open === index && <div className="cx-faq-answer"><p>{item.answer}</p></div>}</div>)}</div>;
}

export function ContactForm() {
  const [state, setState] = useState<"idle" | "loading" | "ready">("idle");
  function submit(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setState("loading"); window.setTimeout(() => setState("ready"), 500); }
  if (state === "ready") return <div className="cx-form-success"><Check size={23} /><h2>Your enquiry is ready to send.</h2><p>Thank you! We have captured your details. A direct delivery endpoint has not been connected yet, so no message has been marked as delivered.</p><button type="button" className="cx-button cx-button--outline" onClick={() => setState("idle")}>Send another enquiry</button></div>;
  return <form className="cx-contact-form" onSubmit={submit}><div className="cx-form-grid"><label>Full name *<input required name="name" autoComplete="name" /></label><label>Business name<input name="business" autoComplete="organization" /></label><label>Email *<input required type="email" name="email" autoComplete="email" /></label><label>Phone / WhatsApp *<input required name="phone" inputMode="tel" autoComplete="tel" placeholder="Include country code" /></label><label>Country *<select required name="country" defaultValue=""><option value="" disabled>Select a country</option><option>Singapore</option><option>Malaysia</option><option>Thailand</option><option>Sri Lanka</option><option>USA</option><option>Canada</option><option>Africa</option><option>UAE</option><option>Kuwait</option><option>Qatar</option><option>Australia</option></select></label><label>Budget range<select name="budget" defaultValue=""><option value="">Choose if useful</option><option>To be discussed</option><option>Small project</option><option>Growth project</option><option>Ongoing partnership</option></select></label></div><fieldset><legend>What can we help with? *</legend><div className="cx-checkbox-grid">{["Website Development", "Custom Software", "Billing Software", "AI Automation", "WhatsApp Chatbot", "Digital Marketing"].map((item) => <label key={item}><input type="checkbox" name="services" value={item} />{item}</label>)}</div></fieldset><label>Message *<textarea required name="message" rows={6} placeholder="Tell us about your goals, challenges and timing." /></label><label className="cx-consent"><input type="checkbox" required name="consent" />I agree that Cenexa Systems may use these details to respond to my enquiry.</label><button className="cx-button cx-button--primary" type="submit" disabled={state === "loading"}>{state === "loading" ? "Preparing…" : "Submit enquiry"}</button><p className="cx-form-footnote">No fake delivery confirmation: this frontend is ready for the approved WhatsApp or CRM endpoint.</p></form>;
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
