"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

export function FaqAccordion({ items }: { items: { question: string; answer: string }[] }) {
  const [open, setOpen] = useState(0);
  return <div className="cx-faq-list">{items.map((item, index) => <div className="cx-faq-item" key={item.question}><button type="button" aria-expanded={open === index} onClick={() => setOpen(open === index ? -1 : index)}><span>{item.question}</span><ChevronDown size={17} aria-hidden="true" /></button>{open === index && <div className="cx-faq-answer"><p>{item.answer}</p></div>}</div>)}</div>;
}

export function ContactForm() {
  const [state, setState] = useState<"idle" | "loading" | "ready">("idle");
  const [whatsappLink, setWhatsappLink] = useState<string>("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("loading");
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") || "").trim();
    const business = String(formData.get("business") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const country = String(formData.get("country") || "").trim();
    const budget = String(formData.get("budget") || "").trim();
    const services = formData.getAll("services").map(String);
    const message = String(formData.get("message") || "").trim();

    const formattedMessage = [
      "Hello Cenexa Systems, I would like to inquire about your services:",
      "",
      `*Full Name:* ${name}`,
      `*Business Name:* ${business || "Not provided"}`,
      `*Email:* ${email}`,
      `*Phone / WhatsApp:* ${phone}`,
      `*Country:* ${country}`,
      `*Budget Range:* ${budget || "To be discussed"}`,
      `*Interested Services:* ${services.length > 0 ? services.join(", ") : "General Consultation"}`,
      "",
      `*Message / Requirements:*`,
      message,
    ].join("\n");

    const url = `https://wa.me/919994981576?text=${encodeURIComponent(formattedMessage)}`;
    setWhatsappLink(url);

    // Open WhatsApp in a new tab
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
    setState("ready");
  }

  if (state === "ready") {
    return (
      <div className="cx-form-success">
        <Check size={24} className="text-[#12b86a]" />
        <h2 className="text-xl font-bold text-[#102a43]">Inquiry Prepared for WhatsApp</h2>
        <p className="text-sm text-slate-600 mt-2">
          Your inquiry details have been captured and formatted into a direct WhatsApp message for Cenexa Systems. WhatsApp should have opened automatically in a new window.
        </p>
        <div className="flex flex-wrap items-center gap-3 mt-5">
          <a
            href={whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="cx-button cx-button--primary inline-flex items-center gap-2"
          >
            Open WhatsApp Chat (+91 9994981576)
          </a>
          <button
            type="button"
            className="cx-button cx-button--outline"
            onClick={() => setState("idle")}
          >
            Edit &amp; Resubmit Inquiry
          </button>
        </div>
        <p className="cx-form-footnote text-xs text-slate-500 mt-4">
          Cenexa never claims automatic message delivery when opening WhatsApp. You retain full control over sending the message directly from your device.
        </p>
      </div>
    );
  }

  return (
    <form className="cx-contact-form" onSubmit={submit}>
      <div className="cx-form-grid">
        <label>
          Full name *
          <input required name="name" autoComplete="name" placeholder="Your name" />
        </label>
        <label>
          Business name
          <input name="business" autoComplete="organization" placeholder="Company or brand" />
        </label>
        <label>
          Email *
          <input required type="email" name="email" autoComplete="email" placeholder="name@company.com" />
        </label>
        <label>
          Phone / WhatsApp *
          <input required name="phone" inputMode="tel" autoComplete="tel" placeholder="Include country code (e.g. +91)" />
        </label>
        <label>
          Country *
          <select required name="country" defaultValue="">
            <option value="" disabled>Select a country</option>
            <option>Singapore</option>
            <option>Malaysia</option>
            <option>Thailand</option>
            <option>Sri Lanka</option>
            <option>USA</option>
            <option>Canada</option>
            <option>Africa</option>
            <option>UAE</option>
            <option>Kuwait</option>
            <option>Qatar</option>
            <option>Australia</option>
          </select>
        </label>
        <label>
          Budget range
          <select name="budget" defaultValue="">
            <option value="">Choose if useful</option>
            <option>To be discussed</option>
            <option>Small project</option>
            <option>Growth project</option>
            <option>Ongoing partnership</option>
          </select>
        </label>
      </div>
      <fieldset>
        <legend>What can we help with? *</legend>
        <div className="cx-checkbox-grid">
          {["Website Development", "Custom Software", "Billing Software", "AI Automation", "WhatsApp Chatbot", "Digital Marketing"].map((item) => (
            <label key={item}>
              <input type="checkbox" name="services" value={item} />
              {item}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Message *
        <textarea required name="message" rows={6} placeholder="Tell us about your goals, challenges and timing." />
      </label>
      <label className="cx-consent">
        <input type="checkbox" required name="consent" />
        I agree that Cenexa Systems may use these details to respond to my inquiry via WhatsApp or email.
      </label>
      <button className="cx-button cx-button--primary" type="submit" disabled={state === "loading"}>
        {state === "loading" ? "Preparing Inquiry…" : "Submit & Chat on WhatsApp"}
      </button>
      <p className="cx-form-footnote">
        Submitting securely formats your details and opens a direct WhatsApp conversation with Cenexa Systems (+91 9994981576).
      </p>
    </form>
  );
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
